/**
 * The measured style's passes. Before the scene is drawn (`drawBefore`, the `before` pass) the scene is drawn a second
 * time with an override material into a half-float G-buffer of face normal (from screen derivatives, so faceted
 * whatever the mesh's own normals say), view depth and element class, and the fade of the nearest surface at each pixel
 * is written out for the fading context fills to read in the scene's own draw. The composite draws the finished picture
 * from the pale, flat fills the viewer drew and the blank paper, with ruled line-work where the G-buffer jumps in depth
 * (a silhouette, heaviest), changes class (a window or material opening, medium), or turns a corner (a crease, finest).
 *
 * The pen is not a plotter: its width swells and thins across the sheet, a function of position
 * only, never of time or a random number, so a picture is reproducible. The overshoots past corners
 * are drawn over the composite (./measured-stubs.ts).
 *
 * There is no grid: the paper is the ground's background, and the ground itself is drawn as a pale
 * tinted surface. While Transparency is on, a second G-buffer holds what stands behind the shell and
 * its edges are drawn as dashed lines under the visible ones.
 *
 * Line widths are in CSS pixels times the pixel ratio. The G-buffer has two texels per CSS pixel
 * (one per device pixel from a pixel ratio of 2, and fewer than two on a very large canvas, which has
 * a budget of texels), and each output pixel tests four sub-pixel positions, so lines are
 * anti-aliased at a pixel ratio of 1 and crisp at 2.
 */
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import type { FadeLine } from "../context-tones.js";
import { fadeGlsl, fadeUniforms, setFades, FADED_CLASS_OFFSET, MAX_FADE_LINES } from "./fade.js";
import { GONE_OPACITY, type EffectContext } from "./types.js";
import { CORNER_COS, CREASE_COS, DEPTH_WEIGHT, LINE, LINE_WIDTH, SIL_FULL, WASH } from "./measured-palette.js";
import { StubBuilder, StubLayer, stubShaders } from "./measured-stubs.js";

/** The most texels a G-buffer is given when supersampling: a 4K canvas at a pixel ratio of 1 gets about 1.2 per pixel, not 2. */
const MAX_TEXELS = 12_000_000;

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

/** x, y of the face normal toward the viewer, view depth, and class * 4 + 2 (a back face: the inside of a solid the section plane has cut open) + 1 (normal points away in z). */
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
    gl_FragColor = vec4(n.xy, -vView.z, uClass * 4.0 + (gl_FrontFacing ? 0.0 : 2.0) + (n.z < 0.0 ? 1.0 : 0.0));
  }
`;

const compositeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** The G-buffer's decoding and edge tests, shared by the composite and the stubs. */
const edgeCommon = /* glsl */ `
  uniform sampler2D tG;
  uniform vec2 uGSize;
  uniform float uDSil;
  uniform float uDCls;
  uniform float uDCre;
  uniform float uDCor;
  uniform float uPr;
  uniform vec2 uThin;
  uniform float uCutW;  // how much heavier a cut edge is drawn
  uniform float uZRef;  // view depth at which a line has its nominal width: the camera's distance to the model's middle

  const float FAR = 1000.0;
  const float SIL_RATIO = 0.03;   // relative second difference of depth that makes a silhouette
  const float CORNER_COS = ${CORNER_COS.toFixed(4)};  // an outside corner this sharp or sharper is drawn at the full corner weight
  const float SIL_FULL = ${SIL_FULL.toFixed(4)};  // and the one at which that silhouette is drawn at its full weight
  const float CREASE_COS = ${CREASE_COS.toFixed(4)};  // normals further apart than about 44 degrees make a crease

  vec4 fetchG(sampler2D smp, vec2 p) {
    ivec2 i = clamp(ivec2(floor(p)), ivec2(0), ivec2(uGSize) - 1);
    return texelFetch(smp, i, 0);
  }
  float zOf(vec4 g) { return g.b > 0.0 ? g.b : FAR; }
  // How much heavier (nearer) or finer (farther) a line at view depth z is drawn, as a pen leans harder on what is close.
  float depthW(float z) {
    // Octaves nearer than the reference, eased towards +-1 so the weight settles at its ends with no step.
    float t = ${DEPTH_WEIGHT.exponent.toFixed(4)} * log2(uZRef / max(z, 1e-3));
    float e = t / (1.0 + abs(t));
    return e >= 0.0 ? pow(${DEPTH_WEIGHT.max.toFixed(4)}, e) : pow(${DEPTH_WEIGHT.min.toFixed(4)}, -e);
  }
  vec3 nOf(vec4 g) {
    float nz = sqrt(max(0.0, 1.0 - dot(g.xy, g.xy)));
    return vec3(g.xy, mod(g.a, 2.0) > 0.5 ? -nz : nz);
  }
  float clsOf(vec4 g) { return floor(g.a * 0.25); }
  // The class a surface would have if its model did not fade: a fading model and the one it fades away from are one grey, with no edge where they meet.
  float baseOf(vec4 g) { return mod(clsOf(g), ${FADED_CLASS_OFFSET.toFixed(1)}); }
  float backOf(vec4 g) { return mod(floor(g.a * 0.5), 2.0); }

  // The four directions across an edge, and the one along it.
  vec2 dirOf(float i) {
    if (i < 0.5) return vec2(1.0, 0.0);
    if (i < 1.5) return vec2(0.0, 1.0);
    if (i < 2.5) return vec2(0.70710678, 0.70710678);
    return vec2(0.70710678, -0.70710678);
  }
  vec2 tangentOf(float i) {
    vec2 o = dirOf(i);
    return vec2(-o.y, o.x);
  }

  // A dashed line's coverage at distance s along it, in dashes (7 CSS px each).
  float dashOf(float s) {
    return smoothstep(0.0, 0.12, fract(s)) * (1.0 - smoothstep(0.5, 0.62, fract(s)));
  }

  // Silhouette, class change and crease at c, probed one way only, along unit o in texels; g0 is
  // the texel at c. A line lying along o is not seen.
  vec3 edgesAcross(sampler2D smp, vec2 c, vec4 g0, vec2 o, float press) {
    float z0 = zOf(g0);
    vec3 e = vec3(0.0);
    vec4 a = fetchG(smp, c + o * uDSil * press);
    vec4 b = fetchG(smp, c - o * uDSil * press);
    float za = zOf(a);
    float zb = zOf(b);
    // The nearest of the three sets the pen's weight; the silhouette is probed again at that weight.
    float w = depthW(min(min(za, zb), z0));
    // A cut: one side the inside of a solid opened by the section plane, the other a face outside it.
    if (za < FAR && zb < FAR && backOf(a) != backOf(b)) w *= uCutW;
    a = fetchG(smp, c + o * uDSil * press * w);
    b = fetchG(smp, c - o * uDSil * press * w);
    za = zOf(a);
    zb = zOf(b);
    press *= w;
    float s = abs(za + zb - 2.0 * z0) / min(min(za, zb), z0);
    if (s > SIL_RATIO) {
      // The nearest of the three decides how heavy the line is: a railing's posts would merge into a sheet of ink.
      vec4 n0 = z0 <= min(za, zb) ? g0 : (za <= zb ? a : b);
      float k = clsOf(n0);
      if (n0.b > 0.0 && (k == uThin.x || k == uThin.y)) e.z = 1.0;
      else {
        // A small depth jump is a fine line with the heavy one faint over it, a large one the heavy line alone,
        // so one outline eases from heavy to fine where what lies behind it changes, with no step.
        float h = smoothstep(SIL_RATIO, SIL_FULL, s);
        e.x = h;
        e.z = max(e.z, 1.0 - h);
      }
    }
    vec4 a2 = fetchG(smp, c + o * uDCls * press);
    vec4 b2 = fetchG(smp, c - o * uDCls * press);
    if (a2.b > 0.0 && b2.b > 0.0 && baseOf(a2) != baseOf(b2)) e.y = 1.0;
    // The two faces turn away from each other: an outside corner, probed at its own weight and heavier the
    // sharper it is, from nothing at CREASE_COS up to the full weight at CORNER_COS. An inside corner stays fine.
    vec4 a4 = fetchG(smp, c + o * uDCor * press);
    vec4 b4 = fetchG(smp, c - o * uDCor * press);
    if (a4.b > 0.0 && b4.b > 0.0 && abs(a4.b - b4.b) < SIL_RATIO * min(a4.b, b4.b) && dot(a4.xy - b4.xy, o) > 0.0) {
      e.y = max(e.y, 1.0 - smoothstep(CORNER_COS, CREASE_COS, dot(nOf(a4), nOf(b4))));
    }
    vec4 a3 = fetchG(smp, c + o * uDCre * press);
    vec4 b3 = fetchG(smp, c - o * uDCre * press);
    if (a3.b > 0.0 && b3.b > 0.0 && dot(nOf(a3), nOf(b3)) < CREASE_COS) e.z = 1.0;
    return e;
  }

  // Silhouette, class-change and crease coverage at c, and the direction (index + 1) of the first
  // that fired, which the dashes are measured across; 0 when none did. The pen's width varies with press.
  vec4 edgesAt(sampler2D smp, vec2 c, float press) {
    vec4 g0 = fetchG(smp, c);
    vec3 e = vec3(0.0);
    float fired = 0.0;
    for (int i = 0; i < 4; i++) {
      e = max(e, edgesAcross(smp, c, g0, dirOf(float(i)), press));
      if (fired < 0.5 && e.x + e.y + e.z > 0.5) fired = float(i) + 1.0;
    }
    return vec4(e, fired);
  }

  // The dash coverage for an edge result, measured along the line's direction.
  float dashFrom(vec4 e, vec2 px) {
    if (e.a < 0.5) return 0.0;
    return dashOf(dot(px, tangentOf(e.a - 1.0)) / (7.0 * uPr));
  }
`;

/** The pen's and the paper's noise, shared by the composite and the stubs so the two read as one pen. */
/** The pen's evenness: see `DrawingPalette.pen`. */
interface Pen {
  pressMin: number;
  pressMax: number;
  densityMin: number;
  wobble: number;
}

const penCommonOf = (pen: Pen) => /* glsl */ `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Smooth value noise in [0, 1], for the paper's faint mottling, the pen's pressure and its ink's density.
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  // The pen's pressure at output pixel px, swelling and fading across the sheet, and its ink's density.
  float pressOf(vec2 px) { return ${pen.pressMin.toFixed(4)} + ${(pen.pressMax - pen.pressMin).toFixed(4)} * vnoise(px / (uPr * 64.0) + 3.1); }
  float densityOf(vec2 px) { return ${pen.densityMin.toFixed(4)} + ${(1 - pen.densityMin).toFixed(4)} * vnoise(px / (uPr * 34.0)); }

  // The pen's three weights over col, each given as its coverage already scaled by the ink's density.
  // The heaviest is drawn last, so the three share one stroke where they meet.
  vec3 inkOver(vec3 col, vec3 cover, vec3 sil, vec3 cre) {
    col = mix(col, cre, cover.z * 0.72);
    col = mix(col, cre, cover.y * 0.88);
    return mix(col, sil, cover.x);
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
`;

/**
 * The edge mask: one if a pixel lies within a pixel or two of an edge of its face, which is the paper, a
 * different material, a turn in the surface or a step in depth, else zero. Its mip levels are the blurs the wash's pooled pigment is made of.
 */
const maskFragment = /* glsl */ `
${edgeCommon}
  uniform vec2 uMaskSize;
  uniform float uMaskRad;

  float acrossEdge(vec2 c, vec4 g0, vec2 o) {
    vec4 a = fetchG(tG, c + o);
    vec4 b = fetchG(tG, c - o);
    float z0 = zOf(g0);
    float step3 = step(0.03, abs(zOf(a) + zOf(b) - 2.0 * z0) / min(min(zOf(a), zOf(b)), z0));
    float turn = 0.0;
    if (a.b > 0.0) turn = max(turn, max(step(0.5, abs(baseOf(a) - baseOf(g0))), step(dot(nOf(a), nOf(g0)), CREASE_COS)));
    if (b.b > 0.0) turn = max(turn, max(step(0.5, abs(baseOf(b) - baseOf(g0))), step(dot(nOf(b), nOf(g0)), CREASE_COS)));
    return max(step3, turn);
  }

  void main() {
    vec2 c = gl_FragCoord.xy * (uGSize / uMaskSize);
    vec4 g0 = fetchG(tG, c);
    float e = 0.0;
    if (g0.b > 0.0) for (int i = 0; i < 4; i++) e = max(e, acrossEdge(c, g0, dirOf(float(i)) * uMaskRad));
    gl_FragColor = vec4(e, 0.0, 0.0, 1.0);
  }
`;

/**
 * The nearest surface's fade at each output pixel: x how much of the nearest fading surface is left (1 where nothing fades), y the fade
 * line it follows (-1 where none). It is drawn from the G-buffer before the scene's own draw, and a fading context model's fill reads
 * it: a face seen through a faded one fades with it, so the model dissolves as one mass (to the sheet and the ground) and not as a
 * faded skin over its solid inside.
 */
const fadeFragment = /* glsl */ `
${edgeCommon}
  uniform vec2 uOut;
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
    vec2 p = gl_FragCoord.xy * (uGSize / uOut);
    vec4 g = fetchG(tG, p);
    float line = g.b > 0.0 ? clamp(floor(clsOf(g) / ${FADED_CLASS_OFFSET.toFixed(1)}) - 1.0, -1.0, ${(MAX_FADE_LINES - 1).toFixed(1)}) : -1.0;
    gl_FragColor = vec4(surfaceFade(g, p), line, 0.0, 1.0);
  }
`;

const compositeFragmentOf = (penCommon: string) => /* glsl */ `
${edgeCommon}
${penCommon}
  uniform sampler2D tDiffuse;
  uniform sampler2D tH;
  uniform sampler2D tMask;
  uniform float uWashPx;
  uniform float uMaskCss;
  uniform float uUnwashed;
  uniform float uUnwashedFrom; // classes from this one up take no pigment either
  uniform float uWashRich;
  uniform float uWashAmt;
  uniform float uWobble;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform float uXray;
  uniform vec2 uOut;
  uniform vec3 uLineSil;
  uniform vec3 uLineCre;
  varying vec2 vUv;

  // The edges at output pixel c: one test where the G-buffer has a texel per device pixel, four sub-pixel tests otherwise.
  vec4 edgesAA(sampler2D smp, vec2 c, vec2 gs, vec2 px, float press) {
    if (gs.x < 1.01 && gs.y < 1.01) {
      vec4 e = edgesAt(smp, c, press);
      return vec4(e.xyz, dashFrom(e, px));
    }
    vec2 j = 0.25 * gs;
    vec4 e0 = edgesAt(smp, c + vec2(-j.x, -j.y), press);
    vec4 e1 = edgesAt(smp, c + vec2(j.x, -j.y), press);
    vec4 e2 = edgesAt(smp, c + vec2(-j.x, j.y), press);
    vec4 e3 = edgesAt(smp, c + vec2(j.x, j.y), press);
    vec3 cov = 0.25 * (e0.xyz + e1.xyz + e2.xyz + e3.xyz);
    float dash = 0.25 * (dashFrom(e0, px) + dashFrom(e1, px) + dashFrom(e2, px) + dashFrom(e3, px));
    return vec4(cov, dash);
  }

  // The pigment pooling where the brush stopped: a band just inside the edge of each face, darkest at the edge and
  // fading inward. The edges are drawn once into a small mask (the edge mask pass) and its mip levels, each twice as
  // blurred as the last, are summed, so the band falls off smoothly; its width wanders as a hand's does.
  // The wobble is laid in the model's own space, found from the pixel's depth, so it stays on the surface as the camera moves.
  // The model-space position of this pixel's surface at view depth depth.
  vec3 worldAtUv(vec2 uv, float depth) {
    vec4 n4 = uProjInv * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
    vec4 f4 = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 nv = n4.xyz / n4.w;
    vec3 fv = f4.xyz / f4.w;
    return (uCamWorld * vec4(nv + (fv - nv) * ((-depth - nv.z) / (fv.z - nv.z)), 1.0)).xyz;
  }
  vec3 worldAt(float depth) { return worldAtUv(vUv, depth); }
${fadeGlsl(8)}

  vec3 wash(vec3 col, float depth) {
    vec3 wp = worldAt(depth);
    vec2 q = vec2(wp.x + wp.z * 0.61, wp.y + wp.z * 0.37) * 1.8;
    vec2 wobble = (vec2(vnoise(q + 3.7), vnoise(q + 9.1)) - 0.5) * 2.0;
    vec2 uv = vUv + wobble * ${WASH.wobblePx.toFixed(4)} * uPr / uOut;
    float sum = 0.0;
    float total = 0.0;
    for (int l = 0; l < 7; l++) {
      float lod = float(l);
      float w = clamp(uWashPx / (exp2(lod) * uMaskCss * 0.5) - 0.5, 0.0, 1.0);
      // A line about two CSS pixels wide, blurred to level l, is about that wide over 2^l texels where it reaches; scaled back to one.
      sum += w * min(1.0, textureLod(tMask, uv, lod).r * exp2(lod) * 0.5 * uMaskCss);
      total += w;
    }
    float band = pow(smoothstep(0.0, 1.0, clamp(sum / max(total, 1e-3) * ${WASH.density.toFixed(4)}, 0.0, 1.0)), ${WASH.tail.toFixed(4)});
    // Darker and richer at the edge: the colour pushed away from its grey.
    float grey = dot(col, vec3(0.3333));
    col = mix(col, vec3(grey) + (col - vec3(grey)) * (1.0 + uWashRich), band);
    return col * (1.0 - ${WASH.darker.toFixed(4)} * band);
  }

  void main() {
    vec2 px = gl_FragCoord.xy;
    vec2 gs = uGSize / uOut;
    vec2 c = px * gs;
    vec4 g = fetchG(tG, c);
    // The G-buffer leaves out lines, points and the ground: the colour pass already draws the ground
    // and the paper there, so its pixel is taken and the paper's grain laid over it.
    vec3 col = g.b > 0.0 ? texture2D(tDiffuse, vUv).rgb : grained(texture2D(tDiffuse, vUv).rgb, px);
    // Glazing takes no pigment, and nor does class 0, which is what Diff paints: its colour is the message.
    if (g.b > 0.0 && uWashAmt > 0.0 && clsOf(g) != uUnwashed && clsOf(g) < uUnwashedFrom && clsOf(g) > 0.5) col = mix(col, wash(col, g.b), uWashAmt);
    // A context model's greys are filled flat in its material (the sheet's paper tone, warmed and turned darker in the fill, where
    // each face's own fade is known); here they only take the paper's grain, as the paper does.
    if (g.b > 0.0 && clsOf(g) >= uUnwashedFrom) col = grained(col, px);
    if (uXray > 0.5) {
      // Transparency: the edges of what is behind the shell, as dashed hidden lines under the visible ones.
      vec4 h = edgesAA(tH, c, gs, px, 1.0);
      col = mix(col, uLineCre, h.w * 0.55);
    }
    // The pen does not run quite evenly: its pressure and its ink's density vary across the sheet,
    // strongly enough to read zoomed out, and never with time.
    // The pen's lines lie within a few pixels of a break in the surface, and the edge mask, blurred to a
    // few texels, says whether one is near: far from every break there is nothing to probe for, which is
    // most of the picture.
    if (textureLod(tMask, vUv, 4.0 - log2(uMaskCss)).r > 0.0) {
      // A hand does not rule quite true: the line is found a little off, by an amount that drifts slowly along the
      // model's own surfaces, so it stays with them as the camera moves.
      vec2 cw = c;
      if (uWobble > 0.0) {
        vec3 wq = worldAt(g.b > 0.0 ? g.b : uZRef);
        vec2 q = vec2(wq.x + wq.z * 0.61, wq.y + wq.z * 0.37) * 0.7;
        cw += (vec2(vnoise(q + 1.3), vnoise(q + 6.1)) - 0.5) * 2.0 * uWobble * uPr * gs;
      }
      vec4 e = edgesAA(tG, cw, gs, px, pressOf(px));
      col = inkOver(col, e.xyz * densityOf(px) * inkFade(cw), uLineSil, uLineCre);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** What the pass reads each frame. */
export interface FrameState {
  /** Transparency is on: draw the hidden lines. */
  xray: boolean;
  /** The line a fading context model fades along, in plan mm; null while none does. */
  fade?: readonly FadeLine[];
}

/**
 * How many CSS pixels a texel of the edge mask spans: the mask and the pigment blurred from it are soft, so
 * they are drawn at half the picture's resolution, a quarter of the pixels.
 */
const MASK_CSS = 2;

/** What a palette sets in the pass: see `DrawingPalette`. */
export interface PassLook {
  washRicher: number;
  wash: number;
  cutWeight: number;
  pen: Pen;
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
  /** The edge mask, a pixel per CSS pixel, with the mip levels the wash's pooled pigment is blurred from. */
  private readonly mask = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });
  private readonly maskMaterial: THREE.ShaderMaterial;
  private readonly maskQuad: FullScreenQuad;
  /**
   * The nearest surface's fade at each output pixel (see the fade pass's shader): the fading context materials read it in the colour
   * pass. A uniform object each, shared by every material the style patches, so setting the target once serves them all.
   */
  readonly nearestFade: { value: THREE.Texture | null } = { value: null };
  /** 1 once the fade target exists: 0 in the styles' fallback draw with no passes, where the fill keeps its own fade. */
  readonly nearestFadeOn = { value: 0 };
  private readonly fadeTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
  private readonly fadeMaterial: THREE.ShaderMaterial;
  private readonly fadeQuad: FullScreenQuad;
  /** The G-buffer phase, run before the scene's own draw: the G-buffer, the fade of its nearest surface and the edge mask. */
  readonly before: Pass;
  private readonly override: THREE.ShaderMaterial;
  /** The G-buffer's uniforms, which the composite and the stubs share, so a size change updates both. */
  private readonly shared: Record<string, THREE.IUniform>;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  /** The overshoots, from the model's own edges. */
  private readonly stubBuilder: StubBuilder;
  private readonly stubs: StubLayer;
  private readonly clearColour = new THREE.Color();
  private xray = false;
  private readonly fadeUniforms = fadeUniforms();
  /** Which classes the next G-buffer draws: all of them, or only the ones behind the shell. */
  private only: ReadonlySet<number> | null = null;

  constructor(
    private readonly ctx: EffectContext,
    /** The class number of an element's original material, which the G-buffer carries; undefined for one the style did not patch. */
    classOf: (material: THREE.Material) => number | undefined,
    /** Classes drawn with the crease's thin line even on a silhouette: railings, downpipes. */
    thin: readonly [number, number],
    /** Classes that sit behind a wall: their edges show as hidden lines under Transparency. */
    private readonly behind: ReadonlySet<number>,
    /**
     * Classes with no line of their own, left out of the G-buffer: the ground, which the colour pass
     * draws and whose soft edge is composited from the colour picture instead of ruled.
     */
    private readonly noInk: ReadonlySet<number>,
    /** The class left unwashed: glazing, whose clear pane takes no pigment. */
    private readonly unwashed: number,
    /** The first class that takes no pigment, with every class above it: the context models' greys, drawn flat. */
    private readonly unwashedFrom: number,
    /** The palette's own look: how its pigment pools, how heavy a cut is drawn and how even its pen runs. */
    private readonly look: PassLook,
  ) {
    super();
    const penCommon = penCommonOf(this.look.pen);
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
      const cls = own ? (classOf(own) ?? 0) : 0;
      const unwanted =
        (object as THREE.Line).isLine ||
        (object as THREE.Points).isPoints ||
        (own && own.opacity < GONE_OPACITY) ||
        // Ink laid on the ground by the viewer (the ground line) is not part of the building's drawing.
        object.userData.noInk === true ||
        this.noInk.has(cls);
      u.uSkip!.value = unwanted || (this.only && !this.only.has(cls)) ? 1 : 0;
      u.uClass!.value = cls;
      this.override.uniformsNeedUpdate = true;
    };
    const shared = {
      tG: { value: this.target.texture },
      uGSize: { value: new THREE.Vector2(1, 1) },
      uDSil: { value: 1 },
      uDCls: { value: 1 },
      uDCre: { value: 1 },
      uDCor: { value: 1 },
      uPr: { value: 1 },
      uThin: { value: new THREE.Vector2(-1, -1) },
      uZRef: { value: 10 },
      uCutW: { value: this.look.cutWeight },
    };
    this.shared = shared;
    const projInv = { value: new THREE.Matrix4() };
    const camWorld = { value: new THREE.Matrix4() };
    const outSize = { value: new THREE.Vector2(1, 1) };
    this.material = new THREE.ShaderMaterial({
      name: "measured-composite",
      vertexShader: compositeVertex,
      fragmentShader: compositeFragmentOf(penCommon),
      uniforms: {
        ...shared,
        tDiffuse: { value: null },
        tH: { value: this.target.texture },
        tMask: { value: this.mask.texture },
        uWashPx: { value: WASH.edgePx },
        uMaskCss: { value: 1 },
        uUnwashed: { value: this.unwashed },
        uUnwashedFrom: { value: this.unwashedFrom },
        uWashRich: { value: this.look.washRicher },
        uWashAmt: { value: this.look.wash },
        uWobble: { value: this.look.pen.wobble },
        uProjInv: projInv,
        uCamWorld: camWorld,
        uXray: { value: 0 },
        ...this.fadeUniforms,
        uOut: outSize,
        uLineSil: { value: new THREE.Color(LINE.silhouette) },
        uLineCre: { value: new THREE.Color(LINE.crease) },
      },
      depthTest: false,
      depthWrite: false,
    });
    (shared.uThin.value as THREE.Vector2).set(thin[0], thin[1]);
    this.quad = new FullScreenQuad(this.material);
    this.fadeMaterial = new THREE.ShaderMaterial({
      name: "measured-nearest-fade",
      vertexShader: compositeVertex,
      fragmentShader: fadeFragment,
      uniforms: {
        ...shared,
        ...this.fadeUniforms,
        uProjInv: projInv,
        uCamWorld: camWorld,
        uOut: outSize,
      },
      depthTest: false,
      depthWrite: false,
    });
    this.fadeQuad = new FullScreenQuad(this.fadeMaterial);
    this.before = new GBufferPass(this);
    this.maskMaterial = new THREE.ShaderMaterial({
      name: "measured-edge-mask",
      vertexShader: compositeVertex,
      fragmentShader: maskFragment,
      uniforms: { ...shared, uMaskSize: { value: new THREE.Vector2(1, 1) }, uMaskRad: { value: 1 } },
      depthTest: false,
      depthWrite: false,
    });
    this.maskQuad = new FullScreenQuad(this.maskMaterial);
    // A fading model has no overshoots past its corners: they would stay at full weight where it has faded.
    this.stubBuilder = new StubBuilder((m) => {
      const cls = classOf(m);
      return cls !== undefined && cls >= FADED_CLASS_OFFSET ? undefined : cls;
    }, noInk);
    this.stubs = new StubLayer(shared, stubShaders(edgeCommon, penCommon));
  }

  override setSize(width: number, height: number): void {
    // Two texels per CSS pixel, but never fewer than one per device pixel, never more than the GPU can hold
    // and, as the picture grows, never more than a budget of texels (the sub-pixel taps keep lines smooth).
    const limit = this.textureLimit();
    const wanted = Math.min(2, Math.max(1, 2 / this.ctx.pixelRatio));
    const budget = Math.max(1, Math.sqrt(MAX_TEXELS / Math.max(1, width * height)));
    const scale = Math.min(wanted, budget, limit / width, limit / height);
    const texelsPerCss = scale * this.ctx.pixelRatio;
    const w = Math.min(limit, Math.max(1, Math.ceil(width * scale)));
    const h = Math.min(limit, Math.max(1, Math.ceil(height * scale)));
    this.target.setSize(w, h);
    this.stubs.setSize(width, height, this.ctx.pixelRatio);
    this.hidden?.setSize(w, h);
    const u = this.shared;
    (u.uGSize!.value as THREE.Vector2).set(w, h);
    u.uPr!.value = this.ctx.pixelRatio;
    u.uDSil!.value = (LINE_WIDTH.silhouette * texelsPerCss) / 2;
    u.uDCls!.value = (LINE_WIDTH.classChange * texelsPerCss) / 2;
    u.uDCre!.value = (LINE_WIDTH.crease * texelsPerCss) / 2;
    u.uDCor!.value = (LINE_WIDTH.corner * texelsPerCss) / 2;
    // The mask has a texel per MASK_CSS CSS pixels.
    const maskW = Math.max(1, Math.ceil(width / MASK_CSS));
    const maskH = Math.max(1, Math.ceil(height / MASK_CSS));
    this.mask.setSize(maskW, maskH);
    (this.maskMaterial.uniforms.uMaskSize!.value as THREE.Vector2).set(maskW, maskH);
    // The reach is the same in CSS pixels as at full resolution, so the band keeps its width.
    this.maskMaterial.uniforms.uMaskRad!.value = 1.2 * texelsPerCss;
    this.material.uniforms.uMaskCss!.value = MASK_CSS;
    (this.material.uniforms.uOut!.value as THREE.Vector2).set(width, height);
    // The nearest surface's fade has a texel per output pixel: what the fading fills read in the colour pass.
    this.fadeTarget.setSize(Math.max(1, width), Math.max(1, height));
    (this.fadeMaterial.uniforms.uOut!.value as THREE.Vector2).set(Math.max(1, width), Math.max(1, height));
    this.nearestFade.value = this.fadeTarget.texture;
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

  /** Per-frame: whether Transparency is on. */
  update(frame: FrameState): void {
    this.xray = frame.xray;
    setFades(this.fadeUniforms, frame.fade ?? []);
    const { camera, target } = this.ctx;
    if (target) this.shared.uZRef!.value = Math.max(0.5, camera.position.distanceTo(target));
    this.material.uniforms.uXray!.value = frame.xray ? 1 : 0;
    this.material.uniforms.uProjInv!.value.copy(camera.projectionMatrixInverse);
    this.material.uniforms.uCamWorld!.value.copy(camera.matrixWorld);
    this.nearestFadeOn.value = 1;
  }

  /**
   * The before-phase, run ahead of the scene's own draw: the G-buffer, the edge mask, the fade of the nearest surface (which the
   * colour pass's fading fills read) and, under Transparency, the hidden-line G-buffer.
   */
  drawBefore(renderer: THREE.WebGLRenderer): void {
    this.drawGBuffer(renderer, this.target, null);
    renderer.setRenderTarget(this.fadeTarget);
    this.fadeQuad.render(renderer);
    renderer.setRenderTarget(this.mask);
    this.maskQuad.render(renderer);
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
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    // Rebuilt only when the drawn geometry changed; the passes see the scene with its overlays hidden.
    const stubs = this.stubBuilder.update(renderer, this.ctx.scene);
    if (stubs) this.stubs.setStubs(stubs);
    // Each stub is tested against the G-buffer before the composite, so the composite's target, once
    // drawn into, is not left for another and drawn into again.
    this.stubs.classify(renderer, this.ctx.camera);
    const u = this.material.uniforms;
    u.tH!.value = (this.xray ? this.hidden! : this.target).texture;
    u.tDiffuse!.value = readBuffer.texture;
    const out = this.renderToScreen ? null : writeBuffer;
    renderer.setRenderTarget(out);
    this.quad.render(renderer);
    this.stubs.render(renderer, this.ctx.camera, out, readBuffer.texture);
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
    this.fadeTarget.dispose();
    this.fadeMaterial.dispose();
    this.fadeQuad.dispose();
    this.mask.dispose();
    this.maskMaterial.dispose();
    this.maskQuad.dispose();
    this.hidden?.dispose();
    this.hidden = null;
    this.override.dispose();
    this.material.dispose();
    this.quad.dispose();
    this.stubBuilder.dispose();
    this.stubs.dispose();
  }
}

/**
 * The G-buffer phase of the Drawing styles' pass, placed before the viewer's render pass. It is ownership-free: the
 * MeasuredPass beside it owns the targets, the sizing and the disposal.
 */
class GBufferPass extends Pass {
  constructor(private readonly owner: MeasuredPass) {
    super();
    this.needsSwap = false;
  }

  override setSize(): void {
    // The composite pass sizes every target.
  }

  override render(renderer: THREE.WebGLRenderer): void {
    this.owner.drawBefore(renderer);
  }
}
