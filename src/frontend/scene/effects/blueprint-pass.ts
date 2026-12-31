/**
 * The blueprint's post-processing pass. It does two things in one step of the composer:
 *
 * 1. draws the scene again with an override material into a G-buffer of its own: the face normal
 *    (view space, from screen derivatives, so faceted whatever the mesh's own normals say), the view
 *    depth and the class of element each pixel belongs to;
 * 2. composites over the viewer's flat-filled picture: paper, vignette and a ground-plane drafting
 *    grid where nothing was drawn, and anti-aliased line-work where the G-buffer jumps in depth (a
 *    silhouette, thicker), turns a corner (a crease) or changes class (a door in a wall).
 *
 * While Transparency is on, a second G-buffer holds only the things that sit behind the shell (doors,
 * glazing, frames, furniture, stairs, structure), drawn without the walls in front of them, and their
 * edges are drawn as dashed hidden lines over the print.
 *
 * Line widths are in CSS pixels times the pixel ratio. The G-buffer has two texels per CSS pixel (one
 * texel per device pixel from a pixel ratio of 2, and fewer than two on a very large canvas, which has a
 * budget of texels), and each output pixel tests four sub-pixel
 * positions, so lines are anti-aliased at a pixel ratio of 1 and crisp at 2. Nothing here reads the
 * clock or a random number.
 */
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import type { FadeLine } from "../context-tones.js";
import { FADED_CLASS_OFFSET, fadeGlsl, fadeUniforms, setFades } from "./fade.js";
import { GONE_OPACITY, type EffectContext } from "./types.js";
import { CONTEXT_OPACITY } from "../context-models.js";
import { BACKGROUND, GRID, LINE, PAPER } from "./blueprint-palette.js";

/** Line widths in CSS pixels. */
const SILHOUETTE_WIDTH = 2.5;
const CREASE_WIDTH = 1.5;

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
  uniform vec3 uPaperC;
  uniform vec3 uPaperE;
  uniform vec3 uGridCol;
  uniform vec3 uBgCol;
  uniform vec3 uLineSil;
  uniform vec3 uLineCre;
  uniform mat4 uInvVP;
  uniform float uGridY;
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
  // The class a surface would have if its model did not fade: a fading model and the one it fades away from are one grey, with no edge where they meet.
  float baseOf(vec4 g) { return mod(clsOf(g), ${FADED_CLASS_OFFSET.toFixed(1)}); }

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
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
        // The nearest of the three decides how heavy the line is: a railing's posts would merge into a white sheet.
        vec4 n0 = z0 <= min(za, zb) ? g0 : (za <= zb ? a : b);
        float k = clsOf(n0);
        if (n0.b > 0.0 && (k == uThin.x || k == uThin.y)) cre = 1.0;
        else sil = 1.0;
      }
      vec4 a2 = fetchG(smp, c + o * uDCre);
      vec4 b2 = fetchG(smp, c - o * uDCre);
      if (a2.b > 0.0 && b2.b > 0.0) {
        if (dot(nOf(a2), nOf(b2)) < CREASE_COS || baseOf(a2) != baseOf(b2)) {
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

  // Coverage of one grid level at ground position p (metres). Each family of lines fades as the
  // cells between it and its neighbour, across the screen, approach the size of a pixel: the lines
  // across the view crowd together fastest as the ground recedes and dissolve near the horizon,
  // while the ones running away from the viewer stay distinct longer.
  float gridLevel(vec2 p, float cell, float widthPx) {
    vec2 q = p / cell;
    vec2 fw = max(fwidth(q), vec2(1e-6));                            // cells per device pixel, per axis
    vec2 d = abs(fract(q - 0.5) - 0.5) / fw;                         // device pixels to the nearest line
    vec2 fade = smoothstep(vec2(uPr * 4.0), vec2(uPr * 12.0), 1.0 / fw); // pixels per cell
    vec2 cov = clamp(widthPx * 0.5 + 0.5 - d, 0.0, 1.0) * fade;
    return max(cov.x, cov.y);
  }

  // Smooth value noise in [0, 1], for the paper's faint mottling.
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  // The drafting grid in metres, on the ground plane.
  float gridOn(vec2 p) {
    float a = 0.0;
    a = max(a, gridLevel(p, 0.2, uPr * 1.0) * 0.06);
    a = max(a, gridLevel(p, 1.0, uPr * 1.0) * 0.14);
    a = max(a, gridLevel(p, 5.0, uPr * 1.5) * 0.24);
    a = max(a, gridLevel(p, 25.0, uPr * 1.5) * 0.30);
    return a;
  }

  vec3 paper(vec2 px) {
    vec2 uv = px / uOut;
    vec2 q = (uv - 0.5) * vec2(uOut.x / uOut.y, 1.0);
    vec3 col = mix(uPaperC, uPaperE, smoothstep(0.08, 0.95, length(q)));
    // Cyanotype paper is never quite even: two octaves of soft mottling, fixed to the screen like the paper.
    vec2 m = px / (uPr * 70.0);
    col *= 1.0 + 0.07 * (vnoise(m) - 0.5) + 0.04 * (vnoise(m * 3.1 + 7.3) - 0.5);
    // The drafting grid. A ray through this pixel meets the ground plane y = uGridY, seen from above;
    // the grid is that plane's, as the ifc style's is, so it converges to the horizon and is drawn
    // only where the ground is seen: a camera below the plane draws none.
    vec2 ndc = uv * 2.0 - 1.0;
    vec4 n4 = uInvVP * vec4(ndc, -1.0, 1.0);
    vec4 f4 = uInvVP * vec4(ndc, 1.0, 1.0);
    vec3 o = n4.xyz / n4.w;
    vec3 dir = f4.xyz / f4.w - o;
    float t = (uGridY - o.y) / (abs(dir.y) < 1e-6 ? -1e-6 : dir.y);
    vec3 hit = o + dir * t;
    float onGround = (dir.y < 0.0 && t > 0.0) ? 1.0 : 0.0;
    col = mix(col, uGridCol, gridOn(hit.xz) * onGround);
    col += (hash(px) - 0.5) * 0.004;
    return col;
  }

  // The edges at output pixel c: one test where the G-buffer has a texel per device pixel, four sub-pixel tests otherwise.
  vec3 edgesAA(sampler2D smp, vec2 c, vec2 gs, vec2 px) {
    if (gs.x < 1.01 && gs.y < 1.01) return edgesAt(smp, c, px);
    vec2 j = 0.25 * gs;
    return 0.25 * (edgesAt(smp, c + vec2(-j.x, -j.y), px) + edgesAt(smp, c + vec2(j.x, -j.y), px) + edgesAt(smp, c + vec2(-j.x, j.y), px) + edgesAt(smp, c + vec2(j.x, j.y), px));
  }

  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  // The world position of the surface at view depth depth seen through screen position uv.
  vec3 worldAtUv(vec2 uv, float depth) {
    vec4 n4 = uProjInv * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
    vec4 f4 = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 nv = n4.xyz / n4.w;
    vec3 fv = f4.xyz / f4.w;
    return (uCamWorld * vec4(nv + (fv - nv) * ((-depth - nv.z) / (fv.z - nv.z)), 1.0)).xyz;
  }
${fadeGlsl(9)}

  void main() {
    vec2 px = gl_FragCoord.xy;
    vec2 gs = uGSize / uOut;
    vec2 c = px * gs;
    vec4 g = fetchG(tG, c);
    vec3 col = g.b > 0.0 ? texture2D(tDiffuse, vUv).rgb : paper(px);
    // The paper and its grid are drawn here, only where nothing is, while the colour pass drew a fading model over the flat background.
    // Put them back as the model fades, by what its faces no longer cover: none where it is as solid as any context, so it meets the
    // house beside it, and all of it where it is gone, so what is left is the paper.
    if (g.b > 0.0) {
      float held = surfaceFade(g, c);
      if (held < 1.0) {
        float covered = 1.0 - pow(1.0 - ${CONTEXT_OPACITY.toFixed(4)} * held, 2.0);
        float solid = 1.0 - pow(1.0 - ${CONTEXT_OPACITY.toFixed(4)}, 2.0);
        col += (solid - covered) / solid * (paper(px) - uBgCol);
      }
    }
    if (uXray > 0.5) {
      // Transparency: the edges of what is behind the shell, as dashed hidden lines under the visible ones.
      vec3 h = edgesAA(tH, c, gs, px);
      col = mix(col, uLineCre, h.z * 0.6);
    }
    // The silhouette is drawn over the crease, so the two share one stroke where they meet.
    vec3 e = edgesAA(tG, c, gs, px);
    // A fading context model's lines fade with it.
    e *= inkFade(c);
    col = mix(col, uLineCre, e.y * 0.9);
    col = mix(col, uLineSil, e.x);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** What the pass reads to place the grid and the paper, set from the camera and the effect context each frame. */
export interface FrameState {
  gridY: number;
  /** Transparency is on: draw the hidden lines. */
  xray: boolean;
  /** The line a fading context model fades along, in plan mm; null while none does. */
  fade?: readonly FadeLine[];
}

export class BlueprintPass extends Pass {
  private static targetOf = () =>
    new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      generateMipmaps: false,
    });
  private readonly target = BlueprintPass.targetOf();
  /** The hidden-line G-buffer, made when Transparency is on and released when it goes off. */
  private hidden: THREE.WebGLRenderTarget | null = null;
  private readonly override: THREE.ShaderMaterial;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly clearColour = new THREE.Color();
  private texelsPerCss = 2;
  private xray = false;
  private readonly fadeUniforms = fadeUniforms();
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
  ) {
    super();
    this.override = new THREE.ShaderMaterial({
      name: "blueprint-g",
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
        object.userData.noInk === true;
      u.uSkip!.value = unwanted || (this.only && !this.only.has(cls)) ? 1 : 0;
      u.uClass!.value = cls;
      this.override.uniformsNeedUpdate = true;
    };
    this.material = new THREE.ShaderMaterial({
      name: "blueprint-composite",
      vertexShader: compositeVertex,
      fragmentShader: compositeFragment,
      uniforms: {
        tDiffuse: { value: null },
        tG: { value: this.target.texture },
        tH: { value: this.target.texture },
        uXray: { value: 0 },
        uOut: { value: new THREE.Vector2(1, 1) },
        uGSize: { value: new THREE.Vector2(1, 1) },
        uDSil: { value: 2.5 },
        uDCre: { value: 1.5 },
        uPr: { value: 1 },
        uPaperC: { value: linear(PAPER.centre) },
        uPaperE: { value: linear(PAPER.edge) },
        uGridCol: { value: linear(GRID) },
        uBgCol: { value: linear(BACKGROUND) },
        uLineSil: { value: linear(LINE.silhouette) },
        uLineCre: { value: linear(LINE.crease) },
        uInvVP: { value: new THREE.Matrix4() },
        uProjInv: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        ...this.fadeUniforms,
        uGridY: { value: 0 },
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
    u.uDSil!.value = (SILHOUETTE_WIDTH * this.texelsPerCss) / 2;
    u.uDCre!.value = (CREASE_WIDTH * this.texelsPerCss) / 2;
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

  /** Per-frame: the camera's inverse view-projection, where the grid lies, and Transparency. */
  update(frame: FrameState): void {
    const cam = this.ctx.camera;
    const u = this.material.uniforms;
    // The effect updates before the frame is drawn, so the camera's world matrix is still last frame's.
    cam.updateMatrixWorld();
    (u.uInvVP!.value as THREE.Matrix4).multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    u.uGridY!.value = frame.gridY;
    (u.uProjInv!.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (u.uCamWorld!.value as THREE.Matrix4).copy(cam.matrixWorld);
    setFades(this.fadeUniforms, frame.fade ?? []);
    this.xray = frame.xray;
    u.uXray!.value = frame.xray ? 1 : 0;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    this.drawGBuffer(renderer, this.target, null);
    if (this.xray) {
      if (!this.hidden) {
        this.hidden = BlueprintPass.targetOf();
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
