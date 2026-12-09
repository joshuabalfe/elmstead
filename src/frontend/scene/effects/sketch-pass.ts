/**
 * The sketch style's one pass. It draws the scene a second time with a material that writes each
 * surface's world normal and distance from the camera into a small buffer (solid surfaces in one,
 * and surfaces Transparency or glazing fade in another), then composes the finished picture from
 * the colours the viewer drew, those buffers (each filled in where a one-pixel crack shows through)
 * and the paper in one full-screen shader.
 *
 * The second draw hides what must not leave ink (the ground, which fades to nothing; lines; points;
 * sprites), and puts every flag it touches back. It allocates nothing per frame.
 */
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import {
  FAR_COARSE,
  compositeFragment,
  compositeVertex,
  despeckFragment,
  downFragment,
  geometryFragment,
  geometryVertex,
  morphFragment,
} from "./sketch-shaders.js";
import { GONE_OPACITY, type EffectContext } from "./types.js";

/** The marker `patchMaterial` leaves on the ground's materials: they have no ink of their own. */
export const NO_INK = "elmsteadSketchNoInk";

/** The pen: near black with a trace of blue-brown, linear. */
const INK = new THREE.Color(0x2a2623);
/** The paper: warm cream, as a colour in the sRGB the viewer shows. */
const PAPER = new THREE.Color(0xf6efdc);

/** A material counts as faded, and drawn lighter and behind solid surfaces, below this opacity. */
const GHOST_OPACITY = 0.97;

const materialOf = (o: THREE.Mesh): THREE.Material | undefined => {
  const m = o.material as THREE.Material | THREE.Material[];
  return Array.isArray(m) ? m[0] : m;
};

type Mode = "solid" | "ghost";

export class SketchPass extends Pass {
  private readonly solidTarget: THREE.WebGLRenderTarget;
  private readonly ghostTarget: THREE.WebGLRenderTarget;
  private readonly geometryMaterial: THREE.ShaderMaterial;
  private readonly composite: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  /** The two buffers again, cleaned of specks and cracks for finding ink: see `erodeBuffer`. The scratch ones are half size. */
  private readonly solidEdges: THREE.WebGLRenderTarget;
  private readonly ghostEdges: THREE.WebGLRenderTarget;
  private readonly scratchA: THREE.WebGLRenderTarget;
  private readonly scratchB: THREE.WebGLRenderTarget;
  private readonly morph: THREE.ShaderMaterial;
  private readonly morphQuad: FullScreenQuad;
  private readonly down: THREE.ShaderMaterial;
  private readonly downQuad: FullScreenQuad;
  private readonly despeck: THREE.ShaderMaterial;
  private readonly despeckQuad: FullScreenQuad;
  private readonly clearColor = new THREE.Color(0.5, 0.5, FAR_COARSE);
  private readonly savedClear = new THREE.Color();
  /** What `select` changed, to put back; reused every frame. */
  private readonly hidden: THREE.Object3D[] = [];
  /** How wide a speck may be and still go, in device px: a couple of CSS px. */
  private radius = 2;
  private mode: Mode = "solid";
  private anyGhost = false;
  private sampled = false;
  private savedTarget: THREE.WebGLRenderTarget | null = null;
  private savedAutoClear = true;
  private savedAlpha = 1;
  private savedBackground: THREE.Scene["background"] = null;
  private savedOverride: THREE.Material | null = null;
  private savedFog: THREE.Scene["fog"] = null;

  constructor(private readonly ctx: EffectContext) {
    super();
    const buffer = () =>
      new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
      });
    this.solidTarget = buffer();
    this.ghostTarget = buffer();
    const edges = () =>
      new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
    this.solidEdges = edges();
    this.ghostEdges = edges();
    this.scratchA = edges();
    this.scratchB = edges();
    const flat = {
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    };
    this.morph = new THREE.ShaderMaterial({
      vertexShader: compositeVertex,
      fragmentShader: morphFragment,
      uniforms: {
        tSrc: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uStep: { value: new THREE.Vector2(1, 0) },
        uRadius: { value: 1 },
        uSign: { value: 1 },
      },
      ...flat,
    });
    this.morphQuad = new FullScreenQuad(this.morph);
    this.down = new THREE.ShaderMaterial({
      vertexShader: compositeVertex,
      fragmentShader: downFragment,
      uniforms: { tSrc: { value: null } },
      ...flat,
    });
    this.downQuad = new FullScreenQuad(this.down);
    this.despeck = new THREE.ShaderMaterial({
      vertexShader: compositeVertex,
      fragmentShader: despeckFragment,
      uniforms: {
        tSrc: { value: null },
        tOpen: { value: this.scratchA.texture },
        uRes: { value: new THREE.Vector2(1, 1) },
        uPxScale: { value: 0.001 },
        uPersp: { value: 1 },
        uRadius: { value: 2 },
      },
      ...flat,
    });
    this.despeckQuad = new FullScreenQuad(this.despeck);
    this.geometryMaterial = new THREE.ShaderMaterial({
      vertexShader: geometryVertex,
      fragmentShader: geometryFragment,
      side: THREE.DoubleSide,
      blending: THREE.NoBlending,
      toneMapped: false,
      clipping: true, // the viewer's storey sweep is a global clipping plane; the buffers are cut with the colour
    });
    this.composite = new THREE.ShaderMaterial({
      vertexShader: compositeVertex,
      fragmentShader: compositeFragment,
      uniforms: {
        tDiffuse: { value: null },
        tOpaque: { value: this.solidEdges.texture },
        tGhost: { value: this.ghostEdges.texture },
        uRes: { value: new THREE.Vector2(1, 1) },
        uPR: { value: 1 },
        uPxScale: { value: 0.001 },
        uPersp: { value: 1 },
        uHasGhost: { value: 0 },
        uView: { value: new THREE.Matrix3() },
        uPaper: { value: new THREE.Color().copy(PAPER) },
        uInk: { value: new THREE.Color().copy(INK) },
        uSunActive: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    });
    this.quad = new FullScreenQuad(this.composite);
  }

  override setSize(width: number, height: number): void {
    this.solidTarget.setSize(width, height);
    this.ghostTarget.setSize(width, height);
    this.solidEdges.setSize(width, height);
    this.ghostEdges.setSize(width, height);
    const [half, tall] = [Math.max(1, Math.ceil(width / 2)), Math.max(1, Math.ceil(height / 2))];
    this.scratchA.setSize(half, tall);
    this.scratchB.setSize(half, tall);
    (this.morph.uniforms.uRes!.value as THREE.Vector2).set(half, tall);
    (this.despeck.uniforms.uRes!.value as THREE.Vector2).set(width, height);
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    if (!this.sampled) {
      // Smooth the buffers' silhouettes the way the canvas is smoothed
      const antialias = renderer.getContext().getContextAttributes()?.antialias ?? false;
      this.solidTarget.samples = antialias ? 4 : 0;
      this.ghostTarget.samples = antialias ? 4 : 0;
      this.sampled = true;
    }
    this.drawGeometry(renderer);
    const { camera } = this.ctx;
    const projection = (camera as THREE.PerspectiveCamera).projectionMatrix.elements;
    const perspective = (camera as THREE.PerspectiveCamera).isPerspectiveCamera === true;
    // The world size of a device pixel: 2 / (focal scale * height), times the distance for perspective.
    const pxScale = 2 / (Math.max(projection[5]!, 1e-6) * readBuffer.height);
    this.despeck.uniforms.uPxScale!.value = pxScale;
    this.despeck.uniforms.uPersp!.value = perspective ? 1 : 0;
    this.radius = Math.min(8, Math.max(2, Math.round(2 * this.ctx.pixelRatio)));
    this.despeck.uniforms.uRadius!.value = this.radius;
    this.erodeBuffer(renderer, this.solidTarget, this.solidEdges);
    if (this.anyGhost) this.erodeBuffer(renderer, this.ghostTarget, this.ghostEdges);

    const u = this.composite.uniforms;
    u.tDiffuse!.value = readBuffer.texture;
    (u.uRes!.value as THREE.Vector2).set(readBuffer.width, readBuffer.height);
    u.uPR!.value = this.ctx.pixelRatio;
    u.uPersp!.value = perspective ? 1 : 0;
    u.uPxScale!.value = pxScale;
    u.uHasGhost!.value = this.anyGhost ? 1 : 0;
    u.uSunActive!.value = this.ctx.sunActive ? 1 : 0;
    (u.uView!.value as THREE.Matrix3).setFromMatrix4(camera.matrixWorldInverse);

    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (this.clear) renderer.clear();
    this.quad.render(renderer);
  }

  /**
   * The picture ink is found in: `from` with its specks removed and its hairline cracks filled, into
   * `to`. A one-pixel crack between two polygons, or a speck of geometry a few pixels across poking
   * through a roof, would otherwise be drawn as a dash of ink. The speck is found by opening `from`
   * and closing it at half size (nine passes of a quarter of the pixels each, and a full-size one to
   * decide, where the buffer differs from the result, that it was a speck).
   */
  private erodeBuffer(renderer: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget): void {
    const [a, b] = [this.scratchA, this.scratchB];
    this.down.uniforms.tSrc!.value = from.texture;
    renderer.setRenderTarget(a);
    this.downQuad.render(renderer);
    const half = Math.max(1, Math.round(this.radius / 2)); // the same reach in device px, at half the size
    this.morphPass(renderer, a, b, 1, 0, -1, half); // opening: farthest, then nearest
    this.morphPass(renderer, b, a, 0, 1, -1, half);
    this.morphPass(renderer, a, b, 1, 0, 1, half);
    this.morphPass(renderer, b, a, 0, 1, 1, half);
    this.morphPass(renderer, a, b, 1, 0, 1, half); // closing: nearest, then farthest
    this.morphPass(renderer, b, a, 0, 1, 1, half);
    this.morphPass(renderer, a, b, 1, 0, -1, half);
    this.morphPass(renderer, b, a, 0, 1, -1, half);
    this.despeck.uniforms.tSrc!.value = from.texture;
    renderer.setRenderTarget(to);
    this.despeckQuad.render(renderer);
  }

  private morphPass(
    renderer: THREE.WebGLRenderer,
    from: THREE.WebGLRenderTarget,
    to: THREE.WebGLRenderTarget,
    dx: number,
    dy: number,
    sign: number,
    radius: number,
  ): void {
    const u = this.morph.uniforms;
    u.tSrc!.value = from.texture;
    (u.uStep!.value as THREE.Vector2).set(dx, dy);
    u.uRadius!.value = radius;
    u.uSign!.value = sign;
    renderer.setRenderTarget(to);
    this.morphQuad.render(renderer);
  }

  /** The scene's normals and distances, solid and faded surfaces into a buffer each. */
  private drawGeometry(renderer: THREE.WebGLRenderer): void {
    const { scene } = this.ctx;
    // What this changes, kept in fields so a frame allocates nothing, and put back below.
    this.savedTarget = renderer.getRenderTarget();
    this.savedAutoClear = renderer.autoClear;
    this.savedAlpha = renderer.getClearAlpha();
    this.savedBackground = scene.background;
    this.savedOverride = scene.overrideMaterial;
    this.savedFog = scene.fog;
    renderer.getClearColor(this.savedClear);
    scene.background = null;
    scene.fog = null;
    scene.overrideMaterial = this.geometryMaterial;
    renderer.autoClear = false;
    try {
      this.anyGhost = false;
      this.draw(renderer, "solid", this.solidTarget);
      if (this.anyGhost) this.draw(renderer, "ghost", this.ghostTarget); // found while drawing the solid
    } finally {
      scene.background = this.savedBackground;
      scene.overrideMaterial = this.savedOverride;
      scene.fog = this.savedFog;
      renderer.autoClear = this.savedAutoClear;
      renderer.setRenderTarget(this.savedTarget);
      renderer.setClearColor(this.savedClear, this.savedAlpha);
      this.savedBackground = this.savedTarget = this.savedOverride = this.savedFog = null;
    }
  }

  private draw(renderer: THREE.WebGLRenderer, mode: Mode, target: THREE.WebGLRenderTarget): void {
    const { scene, camera } = this.ctx;
    this.mode = mode;
    this.hidden.length = 0;
    const { children } = scene;
    for (let i = 0; i < children.length; i++) this.select(children[i]!);
    renderer.setRenderTarget(target);
    renderer.setClearColor(this.clearColor, 1); // after the target: the colour is converted for it
    renderer.clear();
    try {
      renderer.render(scene, camera);
    } finally {
      for (let i = 0; i < this.hidden.length; i++) this.hidden[i]!.visible = true;
      this.hidden.length = 0;
    }
  }

  /** Hide what does not belong in the buffer being drawn, noting each so it is shown again. */
  private select(o: THREE.Object3D): void {
    if (!o.visible) return;
    const any = o as THREE.Object3D & {
      isMesh?: boolean;
      isLine?: boolean;
      isPoints?: boolean;
      isSprite?: boolean;
    };
    if (any.isLine || any.isPoints || any.isSprite) {
      this.hide(o);
      return;
    }
    if (any.isMesh) {
      const m = materialOf(o as THREE.Mesh);
      if (!m || m.userData[NO_INK] === true) {
        this.hide(o);
        return;
      }
      if (m.opacity < GONE_OPACITY) {
        // A hidden storey, or one faded nearly away: no ink, as in the blueprint.
        this.hide(o);
        return;
      }
      const ghost = m.transparent && m.opacity < GHOST_OPACITY;
      if (ghost) this.anyGhost = true;
      if (ghost !== (this.mode === "ghost")) {
        this.hide(o);
        return;
      }
    }
    const { children } = o;
    for (let i = 0; i < children.length; i++) this.select(children[i]!);
  }

  private hide(o: THREE.Object3D): void {
    o.visible = false;
    this.hidden.push(o);
  }

  override dispose(): void {
    this.solidTarget.dispose();
    this.ghostTarget.dispose();
    this.solidEdges.dispose();
    this.ghostEdges.dispose();
    this.scratchA.dispose();
    this.scratchB.dispose();
    this.morph.dispose();
    this.morphQuad.dispose();
    this.down.dispose();
    this.downQuad.dispose();
    this.despeck.dispose();
    this.despeckQuad.dispose();
    this.geometryMaterial.dispose();
    this.composite.dispose();
    this.quad.dispose();
  }
}
