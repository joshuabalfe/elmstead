/**
 * A fingerprint of everything three.js reads to draw a frame, so the renderer can tell that the picture
 * on the canvas is still the one the scene would draw and skip drawing it again.
 *
 * It covers the camera, the scene graph below it (each visible object's visibility, layers, order and
 * local transform; a mesh's, line's, points' or sprite's geometry versions, draw range and instancing,
 * and its materials' versions, opacity, colours, textures and sizes; lights), the scene's background,
 * fog and override material, and the renderer's size, pixel ratio, clipping planes, tone mapping and the
 * counts of geometries and textures it holds on the GPU. The
 * caller adds numbers of its own for what it draws from outside the scene (the style effect, the ground
 * height, Transparency).
 *
 * Local transforms are hashed, not world matrices: a world matrix is stale until three.js draws, so a
 * moved object would not show until the frame it needed. An invisible object's subtree is skipped: it is
 * not drawn, and showing it changes the object's own flag.
 *
 * What it cannot see is state kept in a shader's uniforms or a texture's pixels (those change a
 * `version` only if someone sets `needsUpdate`), and work that finishes later with no scene change; the
 * renderer covers those with the windows `invalidate` opens and requests for a draw (see post.ts).
 *
 * Two 32-bit lanes make a 64-bit hash, so two different frames agree by chance about once in 10^19.
 */
import * as THREE from "three";

/** The material properties that are plain numbers and that change how a surface, line or point is drawn. */
const NUMERIC_MATERIAL_KEYS = [
  "size",
  "linewidth",
  "rotation",
  "dashSize",
  "gapSize",
  "shininess",
  "alphaTest",
] as const;

/** A material with the optional properties the hash reads. */
type MaterialLike = THREE.Material & {
  color?: THREE.Color;
  emissive?: THREE.Color;
  map?: THREE.Texture | null;
  alphaMap?: THREE.Texture | null;
  [key: string]: unknown;
};

type DrawableLike = THREE.Object3D & {
  isMesh?: boolean;
  isLine?: boolean;
  isPoints?: boolean;
  isSprite?: boolean;
  isLight?: boolean;
  isInstancedMesh?: boolean;
  geometry?: THREE.BufferGeometry;
  material?: MaterialLike | MaterialLike[];
  count?: number;
  instanceMatrix?: THREE.BufferAttribute;
  instanceColor?: THREE.BufferAttribute | null;
  intensity?: number;
  color?: THREE.Color;
};

export class FrameSignature {
  private lo = 0;
  private hi = 0;
  /**
   * The running hash after the frame's own state (camera, scene, renderer, the caller's numbers) and after
   * each of the scene's children, so two frames that differ can say where they first differ: see
   * `firstDifference`. `partCount` of them are current.
   */
  readonly parts: number[] = [];
  partCount = 0;
  private readonly float = new Float64Array(1);
  private readonly words = new Uint32Array(this.float.buffer);

  /** The fingerprint of this frame: a short string, equal when two frames would draw the same picture. */
  compute(
    scene: THREE.Scene,
    camera: THREE.Camera,
    renderer: THREE.WebGLRenderer,
    extras: readonly number[] = [],
  ): string {
    this.lo = 0x811c9dc5;
    this.hi = 0x9e3779b9;
    this.camera(camera);
    this.sceneState(scene);
    this.rendererState(renderer);
    for (const x of extras) this.num(x);
    const { children } = scene;
    this.parts[0] = this.lo;
    for (let i = 0; i < children.length; i++) {
      this.object(children[i] as DrawableLike);
      this.parts[i + 1] = this.lo;
    }
    this.partCount = children.length + 1;
    this.num(children.length); // after the parts: a child added or removed is named by the count, not by a child
    return `${(this.hi >>> 0).toString(36)}.${(this.lo >>> 0).toString(36)}`;
  }

  private mix(word: number): void {
    this.lo = Math.imul(this.lo ^ word, 0x01000193);
    this.hi = Math.imul(this.hi + word + ((this.hi << 6) | 0), 0x85ebca6b);
    this.hi ^= this.hi >>> 13;
  }

  /** Mix a number in by its bits, so a change of any size shows. */
  private num(x: number): void {
    this.float[0] = x;
    this.mix(this.words[0]!);
    this.mix(this.words[1]!);
  }

  private flag(on: unknown): void {
    this.mix(on ? 1 : 0);
  }

  private color(c: THREE.Color | undefined | null): void {
    if (!c) return this.mix(0);
    this.num(c.r);
    this.num(c.g);
    this.num(c.b);
  }

  private texture(t: THREE.Texture | undefined | null): void {
    if (!t) return this.mix(0);
    this.num(t.id);
    this.num(t.version);
  }

  private camera(camera: THREE.Camera): void {
    const c = camera as THREE.PerspectiveCamera;
    const { position: p, quaternion: q, scale: s } = camera;
    for (const x of [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, c.zoom, c.near, c.far]) this.num(x);
    for (const x of c.projectionMatrix.elements) this.num(x);
  }

  private sceneState(scene: THREE.Scene): void {
    const bg = scene.background as (THREE.Color & THREE.Texture) | null;
    if (!bg) this.mix(0);
    else if ((bg as unknown as { isColor?: boolean }).isColor) this.color(bg);
    else this.texture(bg);
    const fog = scene.fog as (THREE.Fog & { density?: number }) | null;
    if (!fog) this.mix(0);
    else {
      this.color(fog.color);
      this.num(fog.near);
      this.num(fog.far);
      this.num(fog.density ?? 0);
    }
    this.num(scene.overrideMaterial?.id ?? 0);
  }

  private rendererState(renderer: THREE.WebGLRenderer): void {
    const size = renderer.getSize(SCRATCH);
    this.num(size.x);
    this.num(size.y);
    this.num(renderer.getPixelRatio());
    this.num(renderer.toneMapping);
    this.num(renderer.toneMappingExposure);
    // GPU resources three.js holds: a geometry or texture disposed (a model torn down) frees buffers
    // without changing anything on the objects, but moves these counts at once.
    this.num(renderer.info.memory.geometries);
    this.num(renderer.info.memory.textures);
    this.flag(renderer.localClippingEnabled);
    const planes = renderer.clippingPlanes;
    this.num(planes.length);
    for (const plane of planes) {
      this.num(plane.normal.x);
      this.num(plane.normal.y);
      this.num(plane.normal.z);
      this.num(plane.constant);
    }
  }

  private children(parent: THREE.Object3D): void {
    const { children } = parent;
    this.num(children.length);
    for (let i = 0; i < children.length; i++) this.object(children[i] as DrawableLike);
  }

  private object(o: DrawableLike): void {
    this.num(o.id);
    this.flag(o.visible);
    if (!o.visible) return; // not drawn, and nothing below it either
    this.mix(o.layers.mask);
    this.num(o.renderOrder);
    if (o.matrixAutoUpdate) {
      const { position: p, quaternion: q, scale: s } = o;
      for (const x of [p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z]) this.num(x);
    } else {
      for (const x of o.matrix.elements) this.num(x);
    }
    if (o.isMesh || o.isLine || o.isPoints || o.isSprite) {
      this.geometry(o);
      const m = o.material;
      if (Array.isArray(m)) for (const each of m) this.material(each);
      else this.material(m);
    } else if (o.isLight) {
      this.num(o.intensity ?? 0);
      this.color(o.color);
    }
    if (o.children.length > 0) this.children(o);
  }

  private geometry(o: DrawableLike): void {
    const g = o.geometry;
    if (!g) return this.mix(0);
    this.num(g.id);
    this.num(g.drawRange.start);
    this.num(g.drawRange.count);
    const position = g.attributes.position;
    this.num(versionOf(position));
    this.num(position?.count ?? 0);
    this.num(g.index?.version ?? -1);
    this.num(g.index?.count ?? 0);
    if (o.isInstancedMesh) {
      this.num(o.count ?? 0);
      this.num(o.instanceMatrix?.version ?? -1);
      this.num(o.instanceColor?.version ?? -1);
    }
  }

  private material(m: MaterialLike | undefined): void {
    if (!m) return this.mix(0);
    this.num(m.id);
    this.num(m.version);
    this.num(m.opacity);
    this.flag(m.transparent);
    this.flag(m.visible);
    this.flag(m.depthTest);
    this.flag(m.depthWrite);
    this.mix(m.side);
    this.color(m.color);
    this.color(m.emissive);
    this.texture(m.map);
    this.texture(m.alphaMap);
    for (const key of NUMERIC_MATERIAL_KEYS) {
      const v = m[key];
      if (typeof v === "number") this.num(v);
    }
  }
}

const SCRATCH = new THREE.Vector2();

/** The upload count of an attribute: an interleaved one keeps it on its shared buffer. */
const versionOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined): number =>
  a === undefined ? -1 : "version" in a ? a.version : a.data.version;

/**
 * Where two frames' parts first differ: 0 for the frame's own state (camera, renderer, the caller's
 * numbers), or 1 + the index of the scene child that changed. -1 when they are the same.
 */
export function firstDifference(a: readonly number[], aCount: number, b: readonly number[], bCount: number): number {
  const n = Math.min(aCount, bCount);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return aCount === bCount ? -1 : n;
}
