/**
 * The measured style's one pass. It draws the scene a second time with an override material into a
 * half-float G-buffer of face normal (from screen derivatives, so faceted whatever the mesh's own
 * normals say), view depth and element class, then composes the finished picture from the pale,
 * flat fills the viewer drew and the blank paper, with ruled line-work where the G-buffer jumps in
 * depth (a silhouette, heavier), turns a corner or changes class (a crease, lighter).
 *
 * There is no grid: the paper is the ground's background, and the ground itself is drawn as a pale
 * tinted surface. While Transparency is on, a second G-buffer holds what stands behind the shell and
 * its edges are drawn as dashed lines under the visible ones.
 *
 * Line widths are in CSS pixels times the pixel ratio. The G-buffer has two texels per CSS pixel
 * (one per device pixel from a pixel ratio of 2, and fewer than two on a very large canvas, which has
 * a budget of texels), and each output pixel tests four sub-pixel positions, so lines are
 * anti-aliased at a pixel ratio of 1 and crisp at 2. Nothing here reads the clock or a random
 * number, so a picture is reproducible.
 */
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import { GONE_OPACITY, type EffectContext } from "./types.js";
import { LINE, LINE_WIDTH } from "./measured-palette.js";

/** The most texels a G-buffer is given when supersampling: a 4K canvas at a pixel ratio of 1 gets about 1.2 per pixel, not 2. */
const MAX_TEXELS = 12_000_000;

const linear = (hex: number) => new THREE.Color(hex);

const gVertex = /* glsl */ `
  #include <common>
  #include <batching_pars_vertex>
  #include <clipping_planes_pars_vertex>
  varying vec3 vView;
  varying float vPerspective;
  void main() {
    #include <batching_vertex>
    #include <begin_vertex>
    #include <project_vertex>
    #include <clipping_planes_vertex>
    vView = mvPosition.xyz;
    vPerspective = projectionMatrix[2][3] < -0.5 ? 1.0 : 0.0;
  }
`;

/** x, y of the face normal toward the viewer, view depth, and class * 2 + (normal points away in z). */
const gFragment = /* glsl */ `
  #include <clipping_planes_pars_fragment>
  uniform float uClass;
  uniform float uSkip;
  varying vec3 vView;
  varying float vPerspective;
  void main() {
    #include <clipping_planes_fragment>
    if (uSkip > 0.5) discard;
    vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
    vec3 toEye = vPerspective > 0.5 ? normalize(-vView) : vec3(0.0, 0.0, 1.0);
    if (dot(n, toEye) < 0.0) n = -n;
    gl_FragColor = vec4(n.xy, -vView.z, uClass * 2.0 + (n.z < 0.0 ? 1.0 : 0.0));
  }
`;

const compositeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const compositeFragment = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tG;
  uniform sampler2D tH;
  uniform float uXray;
  uniform vec2 uOut;
  uniform vec2 uGSize;
  uniform float uDSil;
  uniform float uDCre;
  uniform float uPr;
  uniform vec3 uLineSil;
  uniform vec3 uLineCre;
  uniform vec2 uThin;
  varying vec2 vUv;

  const float FAR = 1000.0;
  const float SIL_RATIO = 0.03;   // relative second difference of depth that makes a silhouette
  const float CREASE_COS = 0.72;  // normals further apart than about 44 degrees make a crease

  vec4 fetchG(sampler2D smp, vec2 p) {
    ivec2 i = clamp(ivec2(floor(p)), ivec2(0), ivec2(uGSize) - 1);
    return texelFetch(smp, i, 0);
  }
  float zOf(vec4 g) { return g.b > 0.0 ? g.b : FAR; }
  vec3 nOf(vec4 g) {
    float nz = sqrt(max(0.0, 1.0 - dot(g.xy, g.xy)));
    return vec3(g.xy, mod(g.a, 2.0) > 0.5 ? -nz : nz);
  }
  float clsOf(vec4 g) { return floor(g.a * 0.5); }

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Smooth value noise in [0, 1], for the paper's faint mottling and the ink's uneven density.
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  // A dashed line's coverage at distance s along it, in dashes (7 CSS px each).
  float dashOf(float s) {
    return smoothstep(0.0, 0.12, fract(s)) * (1.0 - smoothstep(0.5, 0.62, fract(s)));
  }

  // x: silhouette, y: crease, z: the dash coverage along the edge, for the G-buffer position c (in texels) of
  // the output pixel px. The edge is found along one of four directions across it, so it runs along the
  // perpendicular of the first that sees it, and the dashes are measured along that.
  vec3 edgesAt(sampler2D smp, vec2 c, vec2 px) {
    vec4 g0 = fetchG(smp, c);
    float z0 = zOf(g0);
    float sil = 0.0;
    float cre = 0.0;
    float dash = 0.0;
    bool seen = false;
    vec2 dirs[4] = vec2[4](vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(0.70710678, 0.70710678), vec2(0.70710678, -0.70710678));
    for (int i = 0; i < 4; i++) {
      vec2 o = dirs[i];
      vec4 a = fetchG(smp, c + o * uDSil);
      vec4 b = fetchG(smp, c - o * uDSil);
      float za = zOf(a);
      float zb = zOf(b);
      float s = abs(za + zb - 2.0 * z0) / min(min(za, zb), z0);
      bool fired = false;
      if (s > SIL_RATIO) {
        fired = true;
        // The nearest of the three decides how heavy the line is: a railing's posts would merge into a sheet of ink.
        vec4 n0 = z0 <= min(za, zb) ? g0 : (za <= zb ? a : b);
        float k = clsOf(n0);
        if (n0.b > 0.0 && (k == uThin.x || k == uThin.y)) cre = 1.0;
        else sil = 1.0;
      }
      vec4 a2 = fetchG(smp, c + o * uDCre);
      vec4 b2 = fetchG(smp, c - o * uDCre);
      if (a2.b > 0.0 && b2.b > 0.0) {
        if (dot(nOf(a2), nOf(b2)) < CREASE_COS || clsOf(a2) != clsOf(b2)) {
          cre = 1.0;
          fired = true;
        }
      }
      if (fired && !seen) {
        seen = true;
        dash = dashOf(dot(px, vec2(-o.y, o.x)) / (7.0 * uPr));
      }
    }
    return vec3(sil, cre, dash);
  }

  /**
   * The paper's grain, over a pixel the colour pass drew with no building in it. The ground is left
   * out of the G-buffer, so it too comes from the colour pass, and its soft edge fades into the
   * paper's background with no ruled boundary.
   */
  vec3 grained(vec3 col, vec2 px) {
    float mottle = 0.6 * vnoise(px / (uPr * 90.0)) + 0.4 * vnoise(px / (uPr * 23.0) + 7.3);
    return col * (1.0 + 0.02 * (mottle - 0.5) + 0.09 * (hash(px) - 0.5));
  }

  // The edges at output pixel c: one test where the G-buffer has a texel per device pixel, four sub-pixel tests otherwise.
  vec3 edgesAA(sampler2D smp, vec2 c, vec2 gs, vec2 px) {
    if (gs.x < 1.01 && gs.y < 1.01) return edgesAt(smp, c, px);
    vec2 j = 0.25 * gs;
    return 0.25 * (edgesAt(smp, c + vec2(-j.x, -j.y), px) + edgesAt(smp, c + vec2(j.x, -j.y), px) + edgesAt(smp, c + vec2(-j.x, j.y), px) + edgesAt(smp, c + vec2(j.x, j.y), px));
  }

  void main() {
    vec2 px = gl_FragCoord.xy;
    vec2 gs = uGSize / uOut;
    vec2 c = px * gs;
    vec4 g = fetchG(tG, c);
    // The G-buffer leaves out lines, points and the ground: the colour pass already draws the ground
    // and the paper there, so its pixel is taken and the paper's grain laid over it.
    vec3 col = g.b > 0.0 ? texture2D(tDiffuse, vUv).rgb : grained(texture2D(tDiffuse, vUv).rgb, px);
    if (uXray > 0.5) {
      // Transparency: the edges of what is behind the shell, as dashed hidden lines under the visible ones.
      vec3 h = edgesAA(tH, c, gs, px);
      col = mix(col, uLineCre, h.z * 0.55);
    }
    // The pen does not run quite evenly: the density varies slowly across the sheet, never with time.
    float density = 0.82 + 0.18 * vnoise(px / (uPr * 34.0));
    // The silhouette is drawn over the crease, so the two share one stroke where they meet.
    vec3 e = edgesAA(tG, c, gs, px);
    col = mix(col, uLineCre, e.y * 0.85 * density);
    col = mix(col, uLineSil, e.x * density);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** What the pass reads each frame. */
export interface FrameState {
  /** Transparency is on: draw the hidden lines. */
  xray: boolean;
}

export class MeasuredPass extends Pass {
  private static targetOf = () =>
    new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      generateMipmaps: false,
    });
  private readonly target = MeasuredPass.targetOf();
  /** The hidden-line G-buffer, made when Transparency is on and released when it goes off. */
  private hidden: THREE.WebGLRenderTarget | null = null;
  private readonly override: THREE.ShaderMaterial;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly clearColour = new THREE.Color();
  private texelsPerCss = 2;
  private xray = false;
  /** Which classes the next G-buffer draws: all of them, or only the ones behind the shell. */
  private only: ReadonlySet<number> | null = null;

  constructor(
    private readonly ctx: EffectContext,
    /** The class number of an element's original material, which the G-buffer carries. */
    classOf: (material: THREE.Material) => number,
    /** Classes drawn with the crease's thin line even on a silhouette: railings, downpipes. */
    thin: readonly [number, number],
    /** Classes that sit behind a wall: their edges show as hidden lines under Transparency. */
    private readonly behind: ReadonlySet<number>,
    /**
     * Classes with no line of their own, left out of the G-buffer: the ground, which the colour pass
     * draws and whose soft edge is composited from the colour picture instead of ruled.
     */
    private readonly noInk: ReadonlySet<number>,
  ) {
    super();
    this.override = new THREE.ShaderMaterial({
      name: "measured-g",
      vertexShader: gVertex,
      fragmentShader: gFragment,
      uniforms: { uClass: { value: 0 }, uSkip: { value: 0 } },
      side: THREE.DoubleSide,
      clipping: true, // the viewer's storey sweep is a global clipping plane; the G-buffer is cut with the colour
    });
    this.override.onBeforeRender = (_r, _s, _c, _g, object, group) => {
      const m = (object as THREE.Mesh).material as THREE.Material | THREE.Material[];
      const own = Array.isArray(m) ? m[(group as unknown as { materialIndex?: number } | null)?.materialIndex ?? 0] : m;
      const u = this.override.uniforms;
      const cls = own ? classOf(own) : 0;
      const unwanted =
        (object as THREE.Line).isLine ||
        (object as THREE.Points).isPoints ||
        (own && own.opacity < GONE_OPACITY) ||
        this.noInk.has(cls);
      u.uSkip!.value = unwanted || (this.only && !this.only.has(cls)) ? 1 : 0;
      u.uClass!.value = cls;
      this.override.uniformsNeedUpdate = true;
    };
    this.material = new THREE.ShaderMaterial({
      name: "measured-composite",
      vertexShader: compositeVertex,
      fragmentShader: compositeFragment,
      uniforms: {
        tDiffuse: { value: null },
        tG: { value: this.target.texture },
        tH: { value: this.target.texture },
        uXray: { value: 0 },
        uOut: { value: new THREE.Vector2(1, 1) },
        uGSize: { value: new THREE.Vector2(1, 1) },
        uDSil: { value: 1 },
        uDCre: { value: 1 },
        uPr: { value: 1 },
        uLineSil: { value: linear(LINE.silhouette) },
        uLineCre: { value: linear(LINE.crease) },
        uThin: { value: new THREE.Vector2(-1, -1) },
      },
      depthTest: false,
      depthWrite: false,
    });
    (this.material.uniforms.uThin!.value as THREE.Vector2).set(thin[0], thin[1]);
    this.quad = new FullScreenQuad(this.material);
  }

  override setSize(width: number, height: number): void {
    // Two texels per CSS pixel, but never fewer than one per device pixel, never more than the GPU can hold
    // and, as the picture grows, never more than a budget of texels (the sub-pixel taps keep lines smooth).
    const limit = this.textureLimit();
    const wanted = Math.min(2, Math.max(1, 2 / this.ctx.pixelRatio));
    const budget = Math.max(1, Math.sqrt(MAX_TEXELS / Math.max(1, width * height)));
    const scale = Math.min(wanted, budget, limit / width, limit / height);
    this.texelsPerCss = scale * this.ctx.pixelRatio;
    const w = Math.min(limit, Math.max(1, Math.ceil(width * scale)));
    const h = Math.min(limit, Math.max(1, Math.ceil(height * scale)));
    this.target.setSize(w, h);
    this.hidden?.setSize(w, h);
    const u = this.material.uniforms;
    (u.uOut!.value as THREE.Vector2).set(width, height);
    (u.uGSize!.value as THREE.Vector2).set(w, h);
    u.uPr!.value = this.ctx.pixelRatio;
    u.uDSil!.value = (LINE_WIDTH.silhouette * this.texelsPerCss) / 2;
    u.uDCre!.value = (LINE_WIDTH.crease * this.texelsPerCss) / 2;
  }

  /** The largest side a render target may have: the smaller of the texture and renderbuffer limits. */
  private textureLimit(): number {
    const { renderer } = this.ctx;
    const gl = renderer.getContext();
    return Math.min(
      renderer.capabilities.maxTextureSize,
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || Infinity,
    );
  }

  /** Per-frame: Transparency. */
  update(frame: FrameState): void {
    this.xray = frame.xray;
    this.material.uniforms.uXray!.value = frame.xray ? 1 : 0;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this.drawGBuffer(renderer, this.target, null);
    if (this.xray) {
      if (!this.hidden) {
        this.hidden = MeasuredPass.targetOf();
        this.hidden.setSize(this.target.width, this.target.height);
      }
      this.drawGBuffer(renderer, this.hidden, this.behind);
    } else if (this.hidden) {
      // Transparency went off: give the second G-buffer back; it is made again if the switch is turned on.
      this.hidden.dispose();
      this.hidden = null;
    }
    const u = this.material.uniforms;
    u.tH!.value = (this.xray ? this.hidden! : this.target).texture;
    u.tDiffuse!.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  private drawGBuffer(
    renderer: THREE.WebGLRenderer,
    into: THREE.WebGLRenderTarget,
    only: ReadonlySet<number> | null,
  ): void {
    const { scene, camera } = this.ctx;
    const { autoClear } = renderer;
    const { background, overrideMaterial } = scene;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColour);
    const target = renderer.getRenderTarget();
    scene.background = null;
    scene.overrideMaterial = this.override;
    renderer.autoClear = false;
    this.only = only;
    try {
      renderer.setRenderTarget(into);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
    } finally {
      this.only = null;
      scene.background = background;
      scene.overrideMaterial = overrideMaterial;
      renderer.autoClear = autoClear;
      renderer.setClearColor(this.clearColour, alpha);
      renderer.setRenderTarget(target);
    }
  }

  override dispose(): void {
    this.target.dispose();
    this.hidden?.dispose();
    this.override.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}
