/**
 * The measured style's overshoots, built from the model's own edges rather than searched for in the
 * picture. Where a ruled line ends at a corner, the pen runs on past it along the line's own
 * direction, by a fraction of the line's length.
 *
 * On the CPU, and only when the drawn geometry changes, every mesh the style patched is turned into
 * its edges (`THREE.EdgesGeometry` at the composite's crease angle), in world space. Pieces of one
 * straight line, split by triangulation, T-vertices or by being separate elements, are merged into
 * maximal lines. Each end of a maximal line gets a stub, unless another line carries on from it at
 * a shallow turn (a faceted curve, such as the rim of a downpipe, is one bending line, not a run of
 * corners), or it stops on the middle of another line (a T-joint, such as a mullion meeting the
 * head of its frame: the pen stops at the line it meets).
 *
 * On the GPU, every frame, each stub is a screen-space quad drawn over the composite. Its vertex
 * shader reads the composite's own line test (`edgesAt` on the G-buffer) just inside the line's end:
 * the weights that fire there are the ones the stub draws, each at its own width and ink, mixed in
 * the composite's order, and if none fires (the edge is hidden, or too faint to draw) the quad
 * collapses. The fragment shader hides the stub where the G-buffer holds something nearer than it,
 * fades it along its length, and blends it with a minimum, so where it runs over its own line's end
 * or over another line the darker ink wins, as one pen.
 *
 * Fragments keeps no CPU copy of a tile's positions once they are on the GPU (only its index), so
 * the positions are read back from the GPU: the tile's own vertex buffer is drawn as points into a
 * float target, one texel per vertex.
 */
import * as THREE from "three";
import { GONE_OPACITY } from "./types.js";
import { LINE, LINE_WIDTH, OVERSHOOT } from "./measured-palette.js";

/** The composite's crease test, `dot(n0, n1) < CREASE_COS` with CREASE_COS 0.72: about 44 degrees. */
const CREASE_DEGREES = (Math.acos(0.72) * 180) / Math.PI;

/** A line that carries on from another's end at less than this turn is one bending line: no stub between them. */
const SMOOTH_TURN_COS = Math.cos((40 * Math.PI) / 180);

/** Collinear pieces closer than this, in metres, are one line; ends this close are one point. */
const JOIN_METRES = 0.002;

/** An end this close to the middle of another line, in metres, stops on it: a T-joint, no stub. */
const T_METRES = 0.005;

/** The cell of the lines' spatial hash, in metres. */
const T_CELL = 0.5;

/** The shortest stub on screen, in CSS pixels, for a silhouette; the finer weights scale down from it. */
const STUB_MIN_CSS = 4;

/** The widest a pen gets: the composite's press runs from 0.72 to 1.28. */
const MAX_PRESS = 1.28;

/** One mesh's drawn triangles in one material: index ranges, in elements, as three.js would draw them. */
interface Piece {
  mesh: THREE.Mesh;
  ranges: number[];
}

/** A running 64-bit hash of numbers, by their bits. */
class Hash {
  private lo = 0;
  private hi = 0;
  private readonly f = new Float64Array(1);
  private readonly w = new Uint32Array(this.f.buffer);
  reset(): void {
    this.lo = 0x811c9dc5;
    this.hi = 0x9e3779b9;
  }
  num(x: number): void {
    this.f[0] = x;
    for (const word of this.w) {
      this.lo = Math.imul(this.lo ^ word, 0x01000193);
      this.hi = Math.imul(this.hi + word + ((this.hi << 6) | 0), 0x85ebca6b);
      this.hi ^= this.hi >>> 13;
    }
  }
  get value(): string {
    return `${(this.hi >>> 0).toString(36)}.${(this.lo >>> 0).toString(36)}`;
  }
}

const versionOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined): number =>
  a === undefined ? -1 : "version" in a ? a.version : a.data.version;

/**
 * The triangles three.js will draw, by mesh and material: what the G-buffer draws, so what can carry
 * a line. Only materials the style patched count (overlays, labels, the grid and anything unclassed
 * have none), and not faded ones, nor the classes with no ink of their own (the ground).
 */
function drawnPieces(
  scene: THREE.Object3D,
  classOf: (m: THREE.Material) => number | undefined,
  noInk: ReadonlySet<number>,
): Piece[] {
  const pieces: Piece[] = [];
  const wanted = (m: THREE.Material | undefined) => {
    if (!m || !m.visible || m.opacity < GONE_OPACITY) return false;
    const cls = classOf(m);
    return cls !== undefined && !noInk.has(cls);
  };
  scene.traverseVisible((o) => {
    const mesh = o as THREE.Mesh & { isBatchedMesh?: boolean };
    // A BatchedMesh draws by its own multi-draw tables; nothing in the viewer makes one.
    if (!mesh.isMesh || mesh.isBatchedMesh) return;
    const g = mesh.geometry;
    const position = g?.attributes.position;
    if (!position) return;
    const total = g.index ? g.index.count : position.count;
    const from = Math.max(0, g.drawRange.start);
    const to = Math.min(total, g.drawRange.start + g.drawRange.count);
    const ranges: number[] = [];
    const add = (s: number, e: number) => {
      s = Math.max(s, from);
      e = Math.min(e, to);
      s -= s % 3;
      e -= e % 3;
      if (e > s) ranges.push(s, e);
    };
    const m = mesh.material;
    // three.js draws a material array group by group, each clipped to the draw range, and draws nothing
    // of an array with no groups; a single material draws the whole draw range.
    if (Array.isArray(m)) {
      for (const group of g.groups) {
        if (wanted(m[group.materialIndex ?? 0])) add(group.start, group.start + group.count);
      }
    } else if (wanted(m)) add(from, to);
    if (ranges.length) pieces.push({ mesh, ranges });
  });
  return pieces;
}

const readVertex = /* glsl */ `
  uniform vec2 uSize;
  uniform float uFirst;
  varying vec3 vPosition;
  void main() {
    float i = uFirst + float(gl_VertexID);
    vec2 cell = vec2(mod(i, uSize.x), floor(i / uSize.x)) + 0.5;
    vPosition = position;
    gl_Position = vec4(cell / uSize * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
  }
`;

const readFragment = /* glsl */ `
  varying vec3 vPosition;
  void main() {
    gl_FragColor = vec4(vPosition, 1.0);
  }
`;

/** The widest the read-back atlas is, in texels; it grows in rows. */
const READ_WIDTH = 2048;

/**
 * Reads geometries' positions back from the GPU: each vertex buffer drawn as points, each vertex to
 * its own texel of one float atlas by `gl_VertexID`, and the atlas read once, so the CPU waits on the
 * GPU once however many geometries there are. Every vertex is read, not only those the index draws
 * now, so a storey shown again, or an index Fragments rewrites, needs no second read. A geometry
 * that still has its CPU array is not drawn.
 */
class PositionReader {
  /**
   * Each geometry's stand-in for the read: its own position attribute, so its own GPU buffer, with no
   * index and a full draw range. A stand-in is never disposed while its geometry lives, because
   * disposing it would free the buffer the two share; it goes when the geometry does.
   */
  private readonly proxies = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

  private proxyOf(g: THREE.BufferGeometry): THREE.BufferGeometry {
    let proxy = this.proxies.get(g);
    if (!proxy) {
      const made = new THREE.BufferGeometry();
      made.setAttribute("position", g.attributes.position!);
      // three.js would measure it from the CPU array, which is gone; it is never culled, so any sphere does.
      made.boundingSphere = new THREE.Sphere();
      g.addEventListener("dispose", () => made.dispose());
      this.proxies.set(g, (proxy = made));
    }
    proxy.setDrawRange(0, g.attributes.position!.count);
    return proxy;
  }

  private readonly material = new THREE.ShaderMaterial({
    name: "measured-stub-read",
    vertexShader: readVertex,
    fragmentShader: readFragment,
    uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uFirst: { value: 0 } },
    depthTest: false,
    depthWrite: false,
  });
  private readonly camera = new THREE.Camera();
  private readonly clear = new THREE.Color();
  /** How many geometries have been read back from the GPU, for the debug log. */
  gpuReads = 0;

  readAll(
    renderer: THREE.WebGLRenderer,
    geometries: readonly THREE.BufferGeometry[],
  ): Map<THREE.BufferGeometry, Float32Array | null> {
    const out = new Map<THREE.BufferGeometry, Float32Array | null>();
    const gpu: { g: THREE.BufferGeometry; first: number; n: number }[] = [];
    let total = 0;
    for (const g of geometries) {
      const attr = g.attributes.position as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
      const n = attr.count;
      const cpu = "isInterleavedBufferAttribute" in attr ? attr.data.array : attr.array;
      if (n === 0) out.set(g, null);
      else if (!cpu) {
        gpu.push({ g, first: total, n });
        total += n;
      } else if (!("isInterleavedBufferAttribute" in attr) && attr.itemSize === 3 && cpu instanceof Float32Array)
        out.set(g, cpu);
      else {
        const copy = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) copy.set([attr.getX(i), attr.getY(i), attr.getZ(i)], i * 3);
        out.set(g, copy);
      }
    }
    if (!gpu.length) return out;
    this.gpuReads += gpu.length;
    const w = Math.min(total, READ_WIDTH);
    const h = Math.ceil(total / w);
    const limit = renderer.capabilities.maxTextureSize;
    if (h > limit) {
      for (const { g } of gpu) out.set(g, null); // more vertices than one atlas holds: no stubs for these
      return out;
    }
    const target = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });
    const u = this.material.uniforms;
    (u.uSize!.value as THREE.Vector2).set(w, h);
    const previous = renderer.getRenderTarget();
    const { autoClear } = renderer;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    const texels = new Float32Array(w * h * 4);
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, false, false);
      for (const { g, first } of gpu) {
        const points = new THREE.Points(this.proxyOf(g), this.material);
        points.frustumCulled = false;
        u.uFirst!.value = first;
        this.material.uniformsNeedUpdate = true;
        renderer.render(points, this.camera);
      }
      // The one wait: it also waits on whatever earlier frames the GPU has not finished.
      renderer.readRenderTargetPixels(target, 0, 0, w, h, texels);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(this.clear, alpha);
      renderer.autoClear = autoClear;
      target.dispose();
    }
    for (const { g, first, n } of gpu) {
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const t = (first + i) * 4;
        const read = texels[t + 3]! > 0.5;
        pos[i * 3] = read ? texels[t]! : NaN;
        pos[i * 3 + 1] = read ? texels[t + 1]! : NaN;
        pos[i * 3 + 2] = read ? texels[t + 2]! : NaN;
      }
      out.set(g, pos);
    }
    return out;
  }

  dispose(): void {
    this.material.dispose();
  }
}

/** A piece's edges, in the mesh's own space, as segment pairs: the crease angle matches the composite's. */
function pieceEdges(positions: Float32Array, index: ArrayLike<number> | null, ranges: readonly number[]): Float32Array {
  const tris: number[] = [];
  for (let r = 0; r < ranges.length; r += 2) {
    for (let i = ranges[r]!; i < ranges[r + 1]!; i += 3) {
      const a = index ? index[i]! : i;
      const b = index ? index[i + 1]! : i + 1;
      const c = index ? index[i + 2]! : i + 2;
      // A vertex the GPU read did not reach is not drawn.
      if (Number.isNaN(positions[a * 3]!) || Number.isNaN(positions[b * 3]!) || Number.isNaN(positions[c * 3]!))
        continue;
      tris.push(a, b, c);
    }
  }
  if (!tris.length) return new Float32Array(0);
  const source = new THREE.BufferGeometry();
  source.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  source.setIndex(tris);
  const edges = new THREE.EdgesGeometry(source, CREASE_DEGREES);
  const out = (edges.attributes.position!.array as Float32Array).slice();
  source.dispose();
  edges.dispose();
  return out;
}

/** Stub instances: each end (xyz) and stub length in metres, and outward direction (xyz) and line length. */
export interface Stubs {
  start: Float32Array;
  dir: Float32Array;
  count: number;
}

/** A maximal straight line: a point on it, its unit direction, and the extent along it. */
interface Line {
  p: THREE.Vector3;
  d: THREE.Vector3;
  t0: number;
  t1: number;
}

/**
 * Merge world-space segments into maximal lines: pieces on one infinite line (same direction, same
 * closest point to the origin, within a tolerance) whose extents touch or overlap become one.
 */
function mergeLines(segments: Float32Array, count: number): Line[] {
  const buckets = new Map<string, { p: THREE.Vector3; d: THREE.Vector3; spans: number[] }>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    a.fromArray(segments, i * 6);
    b.fromArray(segments, i * 6 + 3);
    d.subVectors(b, a);
    const len = d.length();
    if (len < 1e-5) continue;
    d.divideScalar(len);
    // One direction for both ways round: the first clear component positive.
    const flip = Math.abs(d.x) > 1e-6 ? d.x < 0 : Math.abs(d.y) > 1e-6 ? d.y < 0 : d.z < 0;
    if (flip) d.negate();
    const p = a.clone().addScaledVector(d, -a.dot(d));
    const key =
      [d.x, d.y, d.z].map((x) => Math.round(x * 1e4)).join(",") +
      "|" +
      [p.x, p.y, p.z].map((x) => Math.round(x / JOIN_METRES)).join(",");
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, (bucket = { p, d: d.clone(), spans: [] }));
    const ta = a.clone().sub(bucket.p).dot(bucket.d);
    const tb = b.clone().sub(bucket.p).dot(bucket.d);
    bucket.spans.push(Math.min(ta, tb), Math.max(ta, tb));
  }
  const lines: Line[] = [];
  for (const { p, d: dir, spans } of buckets.values()) {
    const order = Array.from({ length: spans.length / 2 }, (_, i) => i).sort((x, y) => spans[x * 2]! - spans[y * 2]!);
    let t0 = NaN;
    let t1 = NaN;
    for (const i of order) {
      const s0 = spans[i * 2]!;
      const s1 = spans[i * 2 + 1]!;
      if (Number.isNaN(t0) || s0 > t1 + JOIN_METRES) {
        if (!Number.isNaN(t0)) lines.push({ p, d: dir, t0, t1 });
        t0 = s0;
        t1 = s1;
      } else t1 = Math.max(t1, s1);
    }
    if (!Number.isNaN(t0)) lines.push({ p, d: dir, t0, t1 });
  }
  return lines;
}

/**
 * Which ends stop on the middle of another line: a spatial hash of the lines, each entered in every
 * cell it passes through (sampled at half a cell, so a point on it is in its cell or a neighbour).
 */
class TJoints {
  private readonly cells = new Map<string, number[]>();
  private readonly v = new THREE.Vector3();

  constructor(private readonly lines: readonly Line[]) {
    const at = new THREE.Vector3();
    lines.forEach((l, i) => {
      const steps = Math.max(1, Math.ceil((l.t1 - l.t0) / (T_CELL * 0.5)));
      let last = "";
      for (let s = 0; s <= steps; s++) {
        const k = TJoints.key(at.copy(l.p).addScaledVector(l.d, l.t0 + ((l.t1 - l.t0) * s) / steps), 0, 0, 0);
        if (k === last) continue;
        last = k;
        const list = this.cells.get(k);
        if (!list) this.cells.set(k, [i]);
        else if (list[list.length - 1] !== i) list.push(i);
      }
    });
  }

  private static key(p: THREE.Vector3, dx: number, dy: number, dz: number): string {
    return `${Math.floor(p.x / T_CELL) + dx},${Math.floor(p.y / T_CELL) + dy},${Math.floor(p.z / T_CELL) + dz}`;
  }

  /** Does the point lie on the middle of a line that is not parallel to `out`? */
  stopsAt(at: THREE.Vector3, out: THREE.Vector3): boolean {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          for (const i of this.cells.get(TJoints.key(at, dx, dy, dz)) ?? []) {
            const l = this.lines[i]!;
            if (Math.abs(l.d.dot(out)) > 0.999) continue;
            const t = this.v.subVectors(at, l.p).dot(l.d);
            if (t <= l.t0 + T_METRES || t >= l.t1 - T_METRES) continue;
            if (this.v.addScaledVector(l.d, -t).lengthSq() < T_METRES * T_METRES) return true;
          }
        }
    return false;
  }
}

/**
 * The stubs for a set of lines: each as the line's end (xyz) and the stub's length in metres, and the
 * outward direction (xyz) and the line's own length. An end where another line carries on at a
 * shallow turn gets none, nor does one that stops on the middle of another line.
 */
function stubsOf(lines: readonly Line[]): Stubs & { bends: number; joints: number } {
  const ends: { at: THREE.Vector3; out: THREE.Vector3; len: number }[] = [];
  for (const l of lines) {
    const len = l.t1 - l.t0;
    if (len < 1e-4) continue;
    ends.push({ at: l.p.clone().addScaledVector(l.d, l.t1), out: l.d.clone(), len });
    ends.push({ at: l.p.clone().addScaledVector(l.d, l.t0), out: l.d.clone().negate(), len });
  }
  const cell = (v: THREE.Vector3) =>
    `${Math.round(v.x / JOIN_METRES)},${Math.round(v.y / JOIN_METRES)},${Math.round(v.z / JOIN_METRES)}`;
  const byPoint = new Map<string, number[]>();
  ends.forEach((e, i) => {
    const k = cell(e.at);
    const list = byPoint.get(k);
    if (list) list.push(i);
    else byPoint.set(k, [i]);
  });
  const start: number[] = [];
  const dir: number[] = [];
  let bends = 0;
  let joints = 0;
  const tJoints = new TJoints(lines);
  ends.forEach((e, i) => {
    // Another line leaving this point runs into itself, away from the point: -out. If that is close to
    // this line's own way on (out), the two are one bending line.
    const smooth = byPoint.get(cell(e.at))!.some((j) => j !== i && -ends[j]!.out.dot(e.out) > SMOOTH_TURN_COS);
    if (smooth) {
      bends++;
      return;
    }
    if (tJoints.stopsAt(e.at, e.out)) {
      joints++;
      return;
    }
    start.push(e.at.x, e.at.y, e.at.z, Math.min(e.len * OVERSHOOT.fraction, OVERSHOOT.metres));
    dir.push(e.out.x, e.out.y, e.out.z, e.len);
  });
  return { start: new Float32Array(start), dir: new Float32Array(dir), count: start.length / 4, bends, joints };
}

/**
 * The stubs of the patched meshes in a scene, rebuilt only when what is drawn changes: a cheap
 * signature of the drawn meshes, their transforms, buffer versions and the index ranges their
 * patched, unfaded materials draw. The read-back positions are kept for as long as their geometry
 * lives, whatever its index or whether it is drawn now, so a storey shown or hidden, or an index
 * Fragments rewrites, only re-runs the edges; a geometry is read again only when its positions change.
 */
export class StubBuilder {
  private readonly hash = new Hash();
  private signature = "";
  private readonly reader = new PositionReader();
  /** Positions by geometry, with the position version they were read at. */
  private positions = new WeakMap<THREE.BufferGeometry, { version: number; pos: Float32Array | null }>();
  /** Edges by geometry, position and index versions, and ranges. Pruned to what is drawn on each rebuild. */
  private edges = new Map<string, Float32Array>();

  constructor(
    private readonly classOf: (m: THREE.Material) => number | undefined,
    private readonly noInk: ReadonlySet<number>,
  ) {}

  /** The stubs, or null when they are the same as last time. */
  update(renderer: THREE.WebGLRenderer, scene: THREE.Object3D): Stubs | null {
    const pieces = drawnPieces(scene, this.classOf, this.noInk);
    const h = this.hash;
    h.reset();
    for (const { mesh, ranges } of pieces) {
      const g = mesh.geometry;
      h.num(mesh.id);
      h.num(g.id);
      h.num(versionOf(g.attributes.position));
      h.num(g.index?.version ?? -1);
      for (const x of mesh.matrixWorld.elements) h.num(x);
      const inst = mesh as unknown as THREE.InstancedMesh;
      if (inst.isInstancedMesh) {
        h.num(inst.count);
        h.num(inst.instanceMatrix.version);
      }
      h.num(ranges.length);
      for (const x of ranges) h.num(x);
    }
    if (h.value === this.signature) return null;
    this.signature = h.value;
    return this.build(renderer, pieces);
  }

  private build(renderer: THREE.WebGLRenderer, pieces: readonly Piece[]) {
    const t0 = performance.now();
    let readMs = 0;
    let edgeMs = 0;
    const edges = new Map<string, Float32Array>();
    const world: Float32Array[] = [];
    let segments = 0;
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const im = new THREE.Matrix4();
    const keyOf = (g: THREE.BufferGeometry, ranges: readonly number[]) =>
      `${g.uuid}|${versionOf(g.attributes.position)}|${g.index?.version ?? -1}|${ranges.join(",")}`;
    const readOf = (g: THREE.BufferGeometry) => {
      const kept = this.positions.get(g);
      return kept && kept.version === versionOf(g.attributes.position) ? kept : undefined;
    };
    // First every geometry whose edges are not cached and whose positions are not either, read back together.
    const unread = new Set<THREE.BufferGeometry>();
    for (const { mesh, ranges } of pieces) {
      if (!readOf(mesh.geometry) && !this.edges.has(keyOf(mesh.geometry, ranges))) unread.add(mesh.geometry);
    }
    if (unread.size) {
      const r0 = performance.now();
      const read = this.reader.readAll(renderer, [...unread]);
      for (const g of unread)
        this.positions.set(g, { version: versionOf(g.attributes.position), pos: read.get(g) ?? null });
      readMs = performance.now() - r0;
    }
    for (const { mesh, ranges } of pieces) {
      const g = mesh.geometry;
      const pieceKey = keyOf(g, ranges);
      let local = this.edges.get(pieceKey) ?? edges.get(pieceKey);
      if (!local) {
        const pos = readOf(g)?.pos;
        const e0 = performance.now();
        local = pos
          ? pieceEdges(pos, g.index ? (g.index.array as ArrayLike<number>) : null, ranges)
          : new Float32Array(0);
        edgeMs += performance.now() - e0;
      }
      edges.set(pieceKey, local);
      if (!local.length) continue;
      const inst = mesh as unknown as THREE.InstancedMesh;
      const copies = inst.isInstancedMesh ? inst.count : 1;
      for (let c = 0; c < copies; c++) {
        m.copy(mesh.matrixWorld);
        if (inst.isInstancedMesh) m.multiply(inst.getMatrixAt(c, im));
        const out = new Float32Array(local.length);
        for (let i = 0; i < local.length; i += 3) {
          v.fromArray(local, i).applyMatrix4(m).toArray(out, i);
        }
        world.push(out);
        segments += local.length / 6;
      }
    }
    this.edges = edges;
    const all = new Float32Array(segments * 6);
    let at = 0;
    for (const w of world) {
      all.set(w, at);
      at += w.length;
    }
    const m0 = performance.now();
    const lines = mergeLines(all, segments);
    const stubs = stubsOf(lines);
    const mergeMs = performance.now() - m0;
    console.debug(
      `[stubs] ${pieces.length} pieces, ${segments} edges, ${lines.length} lines, ${stubs.count} stubs (${stubs.bends} ends left on a bend, ${stubs.joints} on a T-joint),${this.reader.gpuReads} GPU reads so far, in ${Math.round(performance.now() - t0)} ms (read ${Math.round(readMs)}, edges ${Math.round(edgeMs)}, merge ${Math.round(mergeMs)})`,
    );
    return stubs;
  }

  dispose(): void {
    this.reader.dispose();
    this.positions = new WeakMap();
    this.edges.clear();
  }
}

/**
 * The stub quads' shaders. `edgeCommon` (the composite's G-buffer decoding and line test) and
 * `penCommon` (its noise and paper grain) are the composite's own, so a stub reads as its line.
 */
export function stubShaders(edgeCommon: string, penCommon: string): { vertex: string; fragment: string } {
  const vertex = /* glsl */ `
${edgeCommon}
${penCommon}
  uniform vec2 uOut;
  uniform vec2 uLen;    // shortest silhouette stub and longest stub, in output pixels
  uniform float uBack;  // how far inside its end a line is read, in output pixels
  uniform vec3 uWidth;  // silhouette, class change and crease widths, in CSS pixels
  attribute vec4 aStart; // the line's end (world), and the stub's length in metres
  attribute vec4 aDir;   // the way on past the end (world, unit), and the line's own length in metres
  varying vec2 vStub;    // 0 at the line's end to 1 at the tip; pixels across from the centre
  varying vec3 vHalf;    // half the pen's width for each weight, in pixels
  varying vec3 vWeight;  // which weights the line draws: silhouette, class change, crease
  varying float vDepth;  // view depth, or its reciprocal in perspective, so it interpolates in screen space

  bool perspective() { return !isOrthographic; }

  // Output pixel and view depth of a world point; w <= 0 behind the camera.
  vec4 toScreen(vec3 p) {
    vec4 v = viewMatrix * vec4(p, 1.0);
    vec4 c = projectionMatrix * v;
    return vec4((c.xy / c.w * 0.5 + 0.5) * uOut, -v.z, c.w);
  }

  // View depth a fraction f of the way from a to b on screen: 1/z is linear on screen in perspective.
  float depthAt(float za, float zb, float f) {
    return perspective() ? 1.0 / mix(1.0 / za, 1.0 / zb, f) : mix(za, zb, f);
  }

  // The composite's line weights at output pixel q, on a line across n, if that line is this edge:
  // something across it must lie at the edge's own depth zq, or the line is another one that the edge
  // passes in front of or behind. And the line must run along the edge, not across it: probed along
  // t, a line along t is not seen, while one crossing it is (a short joint edge, coplanar and undrawn,
  // whose read points fall on a line that crosses it). The probe is made a pixel and a half to either
  // side of q, as q lies on the edge's own discontinuity, where texels along it fall either side.
  // Zero when no line is drawn there.
  vec3 lineAt(vec2 q, float zq, vec2 t, vec2 n, float press) {
    vec2 gs = uGSize / uOut;
    vec3 e = vec3(0.0);
    for (int k = -1; k <= 1; k++) e = max(e, edgesAt(tG, (q + n * float(k)) * gs, press, 1.0).xyz);
    if (e.x + e.y + e.z < 0.5) return vec3(0.0);
    vec2 c0 = (q + n * 1.5 * uPr) * gs;
    vec2 c1 = (q - n * 1.5 * uPr) * gs;
    vec3 a0 = edgesAcross(tG, c0, fetchG(tG, c0), t, press, 1.0);
    vec3 a1 = edgesAcross(tG, c1, fetchG(tG, c1), t, press, 1.0);
    if (a0.x + a0.y + a0.z > 0.5 && a1.x + a1.y + a1.z > 0.5) return vec3(0.0);
    for (int k = -2; k <= 2; k++) {
      vec4 g = fetchG(tG, q * gs + n * uDSil * press * float(k) * 0.5);
      if (g.b > 0.0 && abs(g.b - zq) < 0.006 * zq + 0.03) return e;
    }
    return vec3(0.0);
  }

  void main() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // collapsed, outside the clip volume
    vec4 sP = toScreen(aStart.xyz);
    vec4 sT = toScreen(aStart.xyz + aDir.xyz * aStart.w);
    vec4 sO = toScreen(aStart.xyz - aDir.xyz * aDir.w);
    if (sP.w <= 1e-5 || sT.w <= 1e-5 || sO.w <= 1e-5) return;
    float margin = uLen.y + 8.0;
    if (any(lessThan(sP.xy, vec2(-margin))) || any(greaterThan(sP.xy, uOut + margin))) return;
    vec2 along = sP.xy - sO.xy;
    float lineLen = length(along);
    // Too short on screen to read twice clear of its corners: such an edge is a detail the pen would
    // not overshoot, and its read points would land on whatever lines meet it.
    if (lineLen < 2.0 * uBack) return;
    vec2 t = along / lineLen;
    vec2 n = vec2(-t.y, t.x);

    // Read the drawn line a little inside its end, clear of the line that meets it at the corner, and
    // again further in: an edge hidden behind a face, whose first point happens to fall on a visible line
    // crossing it, is not drawn at the second.
    float back = min(uBack, 0.5 * lineLen);
    vec2 q = sP.xy - t * back;
    float press = 0.72 + 0.56 * vnoise(q / (uPr * 64.0) + 3.1);
    vec3 e = lineAt(q, depthAt(sP.z, sO.z, back / lineLen), t, n, press);
    float back2 = min(2.0 * uBack, 0.75 * lineLen);
    vec3 e2 = lineAt(sP.xy - t * back2, depthAt(sP.z, sO.z, back2 / lineLen), t, n, press);
    if (e.x + e.y + e.z < 0.5 || e2.x + e2.y + e2.z < 0.5) return;

    // Every weight that fires is drawn, as the composite draws them all where they meet; the heaviest
    // sets the quad's width and the shortest the stub may be, so a faint crease runs on less far.
    vWeight = step(0.5, e);
    vHalf = 0.5 * uWidth * press * uPr;
    float width = e.x > 0.5 ? uWidth.x : e.y > 0.5 ? uWidth.y : uWidth.z;
    float extent = 0.5 * width * press * uPr + 1.0;
    float reach = length(sT.xy - sP.xy);
    float shortest = min(uLen.x * (0.5 + 0.5 * width / uWidth.x), 0.25 * lineLen);
    float len = clamp(reach, shortest, uLen.y);
    float zTip = depthAt(sP.z, sT.z, len / max(reach, 1e-3));
    vec2 pos = sP.xy + t * (position.x * len) + n * (position.y * extent);
    vStub = vec2(position.x, position.y * extent);
    float zv = position.x < 0.5 ? sP.z : zTip;
    vDepth = perspective() ? 1.0 / zv : zv;
    gl_Position = vec4(pos / uOut * 2.0 - 1.0, 0.0, 1.0);
  }
`;
  const fragment = /* glsl */ `
${edgeCommon}
${penCommon}
  uniform sampler2D tDiffuse;
  uniform vec2 uOut;
  uniform vec3 uLineSil;
  uniform vec3 uLineCre;
  varying vec2 vStub;
  varying vec3 vHalf;
  varying vec3 vWeight;
  varying float vDepth;

  bool perspective() { return !isOrthographic; }

  void main() {
    vec2 px = gl_FragCoord.xy;
    float density = 0.78 + 0.22 * vnoise(px / (uPr * 34.0));
    // Each weight's own band, as wide as the composite draws it, faded along the stub.
    vec3 cover = clamp(vHalf + 0.5 - abs(vStub.y), 0.0, 1.0) * vWeight * ((1.0 - vStub.x) * density);
    if (max(cover.x, max(cover.y, cover.z)) < 1.0 / 512.0) discard;
    // Hidden where the G-buffer holds something nearer: the stub floats into the air past its corner, or
    // over farther faces, and shows there. The bias is a centimetre, the half-float depth's own step,
    // and the surface's slope across a texel, from its flatter side, so a face seen at a grazing angle
    // does not hide a stub lying on it, while one a few centimetres in front of the stub does.
    vec2 c = px * uGSize / uOut;
    vec4 g = fetchG(tG, c);
    float z = perspective() ? 1.0 / vDepth : vDepth;
    if (g.b > 0.0) {
      float zx = min(abs(zOf(fetchG(tG, c + vec2(1.0, 0.0))) - g.b), abs(zOf(fetchG(tG, c - vec2(1.0, 0.0))) - g.b));
      float zy = min(abs(zOf(fetchG(tG, c + vec2(0.0, 1.0))) - g.b), abs(zOf(fetchG(tG, c - vec2(0.0, 1.0))) - g.b));
      if (z > g.b + 0.01 + 0.002 * g.b + 1.5 * max(zx, zy)) discard;
    }
    // What the composite would have drawn here with this ink: its own fill or grained paper, inked
    // with its three mixes in its order. The blend keeps the darker of that and the composite, so a
    // stub never inks a line twice.
    vec3 base = texture2D(tDiffuse, px / uOut).rgb;
    vec3 col = g.b > 0.0 ? base : grained(base, px);
    col = mix(col, uLineCre, cover.z * 0.72);
    col = mix(col, uLineCre, cover.y * 0.88);
    col = mix(col, uLineSil, cover.x);
    gl_FragColor = vec4(col, 1.0);
  }
`;
  return { vertex, fragment };
}

/** The stub quads, drawn over the composite's output with a minimum blend. */
export class StubLayer {
  private readonly scene = new THREE.Scene();
  private readonly geometry = new THREE.InstancedBufferGeometry();
  readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;

  constructor(
    shared: Record<string, THREE.IUniform>,
    shaders: { vertex: string; fragment: string },
    private readonly pixelRatio: () => number,
  ) {
    // x: 0 at the line's end, 1 at the tip; y: -1 to 1 across.
    this.geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
    this.geometry.setIndex([0, 1, 2, 2, 1, 3]);
    this.setStubs({ start: new Float32Array(4), dir: new Float32Array(4), count: 0 });
    this.material = new THREE.ShaderMaterial({
      name: "measured-stubs",
      vertexShader: shaders.vertex,
      fragmentShader: shaders.fragment,
      uniforms: {
        ...shared,
        tDiffuse: { value: null },
        uOut: { value: new THREE.Vector2(1, 1) },
        uLen: { value: new THREE.Vector2(1, 1) },
        uBack: { value: 1 },
        uWidth: { value: new THREE.Vector3(LINE_WIDTH.silhouette, LINE_WIDTH.classChange, LINE_WIDTH.crease) },
        uLineSil: { value: new THREE.Color(LINE.silhouette) },
        uLineCre: { value: new THREE.Color(LINE.crease) },
      },
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MinEquation,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  setStubs(stubs: Stubs): void {
    this.geometry.setAttribute("aStart", new THREE.InstancedBufferAttribute(stubs.start, 4));
    this.geometry.setAttribute("aDir", new THREE.InstancedBufferAttribute(stubs.dir, 4));
    this.geometry.instanceCount = stubs.count;
  }

  setSize(width: number, height: number): void {
    const pr = this.pixelRatio();
    const u = this.material.uniforms;
    (u.uOut!.value as THREE.Vector2).set(width, height);
    (u.uLen!.value as THREE.Vector2).set(STUB_MIN_CSS * pr, OVERSHOOT.maxCss * pr);
    u.uBack!.value = (LINE_WIDTH.silhouette * MAX_PRESS + 2) * pr;
  }

  render(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
    target: THREE.WebGLRenderTarget | null,
    diffuse: THREE.Texture,
  ) {
    if (this.geometry.instanceCount === 0) return;
    this.material.uniforms.tDiffuse!.value = diffuse;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(this.scene, camera);
    } finally {
      renderer.autoClear = autoClear;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
