/**
 * The measured style's passes. The first draws the scene a second time with an override material
 * into a half-float G-buffer of face normal (from screen derivatives, so faceted whatever the mesh's
 * own normals say), view depth and element class. A small pass then records, per G-buffer texel,
 * which kind of edge is there, and a second, coarse pass records which way each line runs, so the
 * pen can overshoot a corner. The
 * composite draws the finished picture from the pale, flat fills the viewer drew and the blank
 * paper, with ruled line-work where the G-buffer jumps in depth (a silhouette, heaviest), changes
 * class (a window or material opening, medium), or turns a corner (a crease, finest).
 *
 * The pen is not a plotter: its width swells and thins across the sheet, and a line runs on past
 * the corner where it ends, by a proportion of its own drawn length, as a pen does along a
 * straightedge. The variation is a function of position only, never of time or a random number, so
 * a picture is reproducible, and there is no wobble.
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
import { GONE_OPACITY, type EffectContext } from "./types.js";
import { LINE, LINE_WIDTH, OVERSHOOT } from "./measured-palette.js";

/** The most texels a G-buffer is given when supersampling: a 4K canvas at a pixel ratio of 1 gets about 1.2 per pixel, not 2. */
const MAX_TEXELS = 12_000_000;

/** How far, in CSS pixels, a stub's ink feathers beyond its own half-width when it is found. */
const STUB_FEATHER = 0.4;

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

/** The G-buffer's decoding and edge tests, shared by the edge pass and the composite. */
const edgeCommon = /* glsl */ `
  uniform sampler2D tG;
  uniform vec2 uGSize;
  uniform float uDSil;
  uniform float uDCls;
  uniform float uDCre;
  uniform float uPr;
  uniform vec2 uThin;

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

  // Silhouette, class-change and crease coverage at c, and the direction (index + 1) of the first
  // that fired; 0 when none did. The pen's width varies with press. A fat scale widens the class
  // and crease tests, so the overshoot's edge texture carries their directions across a band wide
  // enough to find from a distance.
  vec4 edgesAt(sampler2D smp, vec2 c, float press, float fat) {
    vec4 g0 = fetchG(smp, c);
    float z0 = zOf(g0);
    float sil = 0.0;
    float cls = 0.0;
    float cre = 0.0;
    float fired = 0.0;
    vec2 dirs[4] = vec2[4](vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(0.70710678, 0.70710678), vec2(0.70710678, -0.70710678));
    for (int i = 0; i < 4; i++) {
      vec2 o = dirs[i];
      vec4 a = fetchG(smp, c + o * uDSil * press);
      vec4 b = fetchG(smp, c - o * uDSil * press);
      float za = zOf(a);
      float zb = zOf(b);
      float s = abs(za + zb - 2.0 * z0) / min(min(za, zb), z0);
      if (s > SIL_RATIO) {
        // The nearest of the three decides how heavy the line is: a railing's posts would merge into a sheet of ink.
        vec4 n0 = z0 <= min(za, zb) ? g0 : (za <= zb ? a : b);
        float k = clsOf(n0);
        if (n0.b > 0.0 && (k == uThin.x || k == uThin.y)) cre = 1.0;
        else sil = 1.0;
      }
      vec4 a2 = fetchG(smp, c + o * uDCls * press * fat);
      vec4 b2 = fetchG(smp, c - o * uDCls * press * fat);
      if (a2.b > 0.0 && b2.b > 0.0 && clsOf(a2) != clsOf(b2)) cls = 1.0;
      vec4 a3 = fetchG(smp, c + o * uDCre * press * fat);
      vec4 b3 = fetchG(smp, c - o * uDCre * press * fat);
      if (a3.b > 0.0 && b3.b > 0.0 && dot(nOf(a3), nOf(b3)) < CREASE_COS) cre = 1.0;
      if (fired < 0.5 && (sil > 0.5 || cls > 0.5 || cre > 0.5)) fired = float(i) + 1.0;
    }
    return vec4(sil, cls, cre, fired);
  }

  // The dash coverage for an edge result, measured along the line's direction.
  float dashFrom(vec4 e, vec2 px) {
    if (e.a < 0.5) return 0.0;
    return dashOf(dot(px, tangentOf(e.a - 1.0)) / (7.0 * uPr));
  }
`;

/**
 * The edge pass: per G-buffer texel, the three coverages packed into r (silhouette 1, class change 2,
 * crease 4). The bands are fat, so the overshoot can find a line from a distance; the composite
 * draws the lines themselves at their true widths. The direction the line runs is not decided here:
 * a depth step fires whichever test crosses it, and a fall-off to the background swamps any gradient,
 * so the tangent comes from the shape of the bands themselves (see `orientFragment`).
 */
const edgeFragment = /* glsl */ `
${edgeCommon}
  void main() {
    vec2 p = gl_FragCoord.xy;
    vec4 e = edgesAt(tG, p, 1.0, 3.0);
    gl_FragColor = vec4(e.x + 2.0 * e.y + 4.0 * e.z, 0.0, 0.0, 0.0);
  }
`;

/**
 * The orientation pass, at one texel per block of the edge texture: the direction of the band
 * nearest the block centre, from the structure tensor of the band field. Because it measures the
 * shape of the band rather than a gradient of depth, class or normal, it gives the same direction
 * for every weight and at every screen angle. Written to a small texture, sampled filtered.
 */
const orientFragment = /* glsl */ `
  uniform sampler2D tE;
  uniform vec2 uGSize;
  uniform float uBlock;
  uniform float uStep;

  vec4 tFetch(vec2 p) {
    ivec2 i = clamp(ivec2(floor(p)), ivec2(0), ivec2(uGSize) - 1);
    return texelFetch(tE, i, 0);
  }
  float present(vec2 p) {
    return tFetch(p).r > 0.5 ? 1.0 : 0.0;
  }
  // A slightly blurred coverage, so the gradient of the band has a true direction rather than the
  // axis it happened to cross on the sampling grid.
  float cover(vec2 p) {
    float s = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        s += present(p + vec2(float(i), float(j)));
      }
    }
    return s / 9.0;
  }

  void main() {
    vec2 p = gl_FragCoord.xy * uBlock;
    // Only a texel on a line needs a direction; the open sheet is left empty and skipped.
    if (present(p) < 0.5) {
      gl_FragColor = vec4(0.0);
      return;
    }
    float s11 = 0.0;
    float s22 = 0.0;
    float s12 = 0.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 q = p + vec2(float(i), float(j)) * uStep;
        float fx = cover(q + vec2(uStep, 0.0)) - cover(q - vec2(uStep, 0.0));
        float fy = cover(q + vec2(0.0, uStep)) - cover(q - vec2(0.0, uStep));
        s11 += fx * fx;
        s22 += fy * fy;
        s12 += fx * fy;
      }
    }
    // The tangent is the tensor's minor axis, at right angles to its principal gradient. Take it
    // from the tensor's own angle: the closed-form eigenvector's x component is s12, and for a
    // horizontal line s12 and s11 are both zero and that vector vanishes, leaving the commonest
    // line in a drawing without a direction.
    float mag = s11 + s22;
    float theta = 0.5 * atan(2.0 * s12, s11 - s22);
    vec2 t = mag > 1e-8 ? vec2(-sin(theta), cos(theta)) : vec2(0.0);
    gl_FragColor = vec4(t, mag > 0.0 ? 1.0 : 0.0, 0.0);
  }
`;

export const compositeFragment = /* glsl */ `
${edgeCommon}
  uniform sampler2D tDiffuse;
  uniform sampler2D tH;
  uniform sampler2D tE;
  uniform sampler2D tO;
  uniform float uXray;
  uniform vec2 uOut;
  uniform vec3 uOver;
  uniform float uRays;
  uniform vec2 uRayStep;
  uniform vec3 uLineSil;
  uniform vec3 uLineCre;
  varying vec2 vUv;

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
  vec4 edgesAA(sampler2D smp, vec2 c, vec2 gs, vec2 px, float press) {
    if (gs.x < 1.01 && gs.y < 1.01) {
      vec4 e = edgesAt(smp, c, press, 1.0);
      return vec4(e.xyz, dashFrom(e, px));
    }
    vec2 j = 0.25 * gs;
    vec4 e0 = edgesAt(smp, c + vec2(-j.x, -j.y), press, 1.0);
    vec4 e1 = edgesAt(smp, c + vec2(j.x, -j.y), press, 1.0);
    vec4 e2 = edgesAt(smp, c + vec2(-j.x, j.y), press, 1.0);
    vec4 e3 = edgesAt(smp, c + vec2(j.x, j.y), press, 1.0);
    vec3 cov = 0.25 * (e0.xyz + e1.xyz + e2.xyz + e3.xyz);
    float dash = 0.25 * (dashFrom(e0, px) + dashFrom(e1, px) + dashFrom(e2, px) + dashFrom(e3, px));
    return vec4(cov, dash);
  }

  // The weights packed in the edge texture's r, unpacked.
  vec3 bitsOf(float pack) {
    return vec3(mod(pack, 2.0), mod(floor(pack * 0.5), 2.0), mod(floor(pack * 0.25), 2.0));
  }

  // Is there a line at p? The sample is filtered, so the finest line, whose recorded band is barely
  // a texel wide, is seen even when the walk sits just off it. The walk runs along the line's own
  // direction, so the band it meets is the same line.
  bool sameLine(vec2 p) {
    return texture2D(tE, p / uGSize).r > 0.15;
  }

  // The weight of the line at p, from the exact texels around it: a filtered sample can sit a
  // texel off a fine line's recorded band. The footprint is the one the filtered hit sample
  // covers: at p texels, a texture sample at p / uGSize taps floor(p - 0.5) and its neighbour,
  // so a block at floor(p) would miss a one-texel band and leave the stub patchy. The bits are
  // combined, not the packed value: one texel can hold a silhouette while its neighbour holds a
  // class change, and taking the larger number would drop the heavier silhouette from the stub.
  vec3 weightAt(vec2 p) {
    vec2 q = floor(p - 0.5);
    vec3 w = vec3(0.0);
    for (int y = 0; y < 2; y++) {
      for (int x = 0; x < 2; x++) {
        w = max(w, bitsOf(floor(fetchG(tE, q + vec2(float(x), float(y))).r + 0.5)));
      }
    }
    return w;
  }

  // The weight of a line running along n's tangent at q, measured across it with the same tight
  // tests the drawn lines use: the silhouette's second difference, a class change and a crease.
  // Testing across the known direction finds that line only, not something crossing or running
  // beside it, at the distances the drawn weights use.
  vec3 edgeAcross(vec2 q, vec2 n, float press) {
    vec3 w = vec3(0.0);
    vec4 g0 = fetchG(tG, q);
    float z0 = zOf(g0);
    vec4 a = fetchG(tG, q + n * uDSil * press);
    vec4 b = fetchG(tG, q - n * uDSil * press);
    float za = zOf(a);
    float zb = zOf(b);
    if (abs(za + zb - 2.0 * z0) / min(min(za, zb), z0) > SIL_RATIO) {
      vec4 n0 = z0 <= min(za, zb) ? g0 : (za <= zb ? a : b);
      float k = clsOf(n0);
      if (n0.b > 0.0 && (k == uThin.x || k == uThin.y)) w.z = 1.0;
      else w.x = 1.0;
    }
    vec4 a2 = fetchG(tG, q + n * uDCls * press);
    vec4 b2 = fetchG(tG, q - n * uDCls * press);
    if (a2.b > 0.0 && b2.b > 0.0 && clsOf(a2) != clsOf(b2)) w.y = 1.0;
    vec4 a3 = fetchG(tG, q + n * uDCre * press);
    vec4 b3 = fetchG(tG, q - n * uDCre * press);
    if (a3.b > 0.0 && b3.b > 0.0 && dot(nOf(a3), nOf(b3)) < CREASE_COS) w.z = 1.0;
    return w;
  }

  /**
   * Where a visible line ends, the pen runs on past the corner by a fraction of that line's own
   * drawn length, so a long wall runs on further than a window edge. The reach is a distance on
   * the ground, so a stub keeps its proportion as the camera zooms; the ray count grows with the
   * reach, staying dense enough that a line at any screen angle is seen. A nearby line gives its
   * direction; the pixel is inked only if that same line runs up to it one way and not the other,
   * so pixels merely beside a line stay clear. Every weight overshoots, the finest more faintly.
   */
  vec3 overshootAt(vec2 c, float press) {
    vec3 ext = vec3(0.0);
    // Rays round the full circle, stepped by rotation. The pass keeps the step dense enough for the
    // furthest probe: uRayStep is cos and sin of 2*pi/uRays.
    vec2 d = vec2(1.0, 0.0);
    for (int i = 0; i < 512; i++) {
      if (float(i) >= uRays) break;
      vec2 p = c + d * uOver.x;
      vec4 e = texture2D(tE, p / uGSize);
      vec2 t = texture2D(tO, p / uGSize).xy;
      float tl = length(t);
      bool hit = e.r > 0.2 && tl > 0.3 && abs(dot(d, t)) >= 0.9 * tl;
      vec2 dr = d;
      d = vec2(d.x * uRayStep.x - d.y * uRayStep.y, d.x * uRayStep.y + d.y * uRayStep.x);
      if (!hit) continue;
      t /= tl;
      if (abs(dot(dr, t)) < 0.95) t = dot(dr, t) >= 0.0 ? dr : -dr;
      // A loose bound only: the probe can sit several texels beside the line inside the widened
      // band, and pixels merely beside a line are rejected by the exact width test below. So the
      // walk is not run from probes that cannot belong to this line.
      float perp = abs(dot(c - p, vec2(-t.y, t.x)));
      if (perp > 16.0) continue;
      // Point the line's direction at the pixel, then walk over the line from p: if it stops
      // before reaching the pixel, the pixel lies past an end.
      float toward = dot(c - p, t);
      vec2 u = toward >= 0.0 ? t : -t;
      toward = abs(toward);
      float stepNear = max(1.0, uOver.x / 64.0);
      float endDist = toward;
      bool ends = false;
      for (int k = 1; k <= 136; k++) {
        float s = stepNear * float(k);
        if (s >= toward) break;
        if (!sameLine(p + u * s)) {
          ends = true;
          endDist = s;
          break;
        }
      }
      if (!ends) continue;
      // The line's own length, measured from p away from the pixel.
      float far = 0.0;
      float stepFar = max(1.5, uOver.x / 16.0);
      for (int k = 0; k < 128; k++) {
        float s = stepFar * float(k + 1);
        if (!sameLine(p - u * s)) break;
        far = s;
      }
      float len = endDist + far;
      float stubLen = clamp(len * uOver.z, uOver.y, uOver.x);
      float past = toward - endDist;
      // The stub's weight is the line's own, measured across the line along its body with the
      // drawn weights' tests. Reading it at the end instead can catch the junction's depth step
      // rather than the line's own edge, and reading it from the widened probe band can take a
      // neighbouring line's heavier bit; either way a fine line got a heavy stub. The pixel must
      // stand on the line's own extension, not merely near it, so pixels beside a line stay
      // clear; the stub keeps that line's weight and ink.
      vec2 nd = vec2(-t.y, t.x);
      vec2 e0 = p + u * endDist * 0.5;
      vec3 wgt = edgeAcross(e0, nd, press);
      if (wgt.x + wgt.y + wgt.z < 0.5) wgt = weightAt(p);
      float texelsPerCss = uOver.y / 0.75;
      // The drawn line's width follows the pen's pressure (its edge tests sample at press times
      // their base distance); a stub that kept the nominal width looked heavy wherever the pen
      // ran light. Scale it the same way, so a stub is no wider than the line it extends.
      float wHalf = (wgt.x > 0.5 ? 1.5 : wgt.y > 0.5 ? 0.9 : 0.575) * texelsPerCss * press;
      float feather = ${STUB_FEATHER} * texelsPerCss * press;
      float lateral = 1.0 - smoothstep(wHalf - feather, wHalf + feather, perp);
      ext = max(ext, wgt * lateral * clamp(1.0 - past / max(stubLen, 1e-3), 0.0, 1.0));
    }
    return ext;
  }

  // An overshoot lies within one probe distance of its line, and lines lie on the model, so a pixel
  // on open paper with no building within reach needs no ray search. This keeps the rays off the
  // empty sheet, where most pixels are. The half-distance ring catches a building the far ring
  // oversteps when a wall is short.
  bool nearModel(vec2 c) {
    if (fetchG(tG, c).b > 0.0) return true;
    vec2 dirs[8] = vec2[8](
      vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
      vec2(0.70710678, 0.70710678), vec2(0.70710678, -0.70710678),
      vec2(-0.70710678, 0.70710678), vec2(-0.70710678, -0.70710678)
    );
    for (int i = 0; i < 8; i++) {
      if (fetchG(tG, c + dirs[i] * uOver.x).b > 0.0) return true;
      if (fetchG(tG, c + dirs[i] * uOver.x * 0.5).b > 0.0) return true;
    }
    return false;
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
      vec4 h = edgesAA(tH, c, gs, px, 1.0);
      col = mix(col, uLineCre, h.w * 0.55);
    }
    // The pen does not run quite evenly: its pressure swells and fades across the sheet strongly
    // enough to read zoomed out, and its ink's density varies at another rate. Neither ever changes
    // with time.
    float press = 0.72 + 0.56 * vnoise(px / (uPr * 64.0) + 3.1);
    float density = 0.78 + 0.22 * vnoise(px / (uPr * 34.0));
    vec4 e = edgesAA(tG, c, gs, px, press);
    // The heaviest line is drawn last, so the three weights share one stroke where they meet.
    // A stub enters at its own line's weight and ink, so it reads as that line running on, then
    // fades out along its length.
    if (nearModel(c)) e.xyz = max(e.xyz, overshootAt(c, press));
    col = mix(col, uLineCre, e.z * 0.72 * density);
    col = mix(col, uLineCre, e.y * 0.88 * density);
    col = mix(col, uLineSil, e.x * density);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** What the pass reads each frame. */
export interface FrameState {
  /** Transparency is on: draw the hidden lines. */
  xray: boolean;
  /** CSS pixels per metre at the point the camera looks at, which sets the overshoot's reach. */
  pxPerMetre: number;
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
  /** The edge texture is probed with linear filtering, so a ray a texel off a line still finds it. */
  private static edgeTargetOf = () =>
    new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });
  private readonly target = MeasuredPass.targetOf();
  /** The edge band per G-buffer texel, for the overshoot. */
  private readonly edge = MeasuredPass.edgeTargetOf();
  /** The bands' direction, one texel per block of the edge texture. */
  private readonly orient = MeasuredPass.edgeTargetOf();
  /** The hidden-line G-buffer, made when Transparency is on and released when it goes off. */
  private hidden: THREE.WebGLRenderTarget | null = null;
  private readonly override: THREE.ShaderMaterial;
  private readonly edgeMaterial: THREE.ShaderMaterial;
  private readonly orientMaterial: THREE.ShaderMaterial;
  private readonly material: THREE.ShaderMaterial;
  private readonly edgeQuad: FullScreenQuad;
  private readonly orientQuad: FullScreenQuad;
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
    // The three passes read the G-buffer through one set of uniforms; the edge pass and the
    // composite share those objects, so a size change updates both.
    const shared = {
      tG: { value: this.target.texture },
      uGSize: { value: new THREE.Vector2(1, 1) },
      uDSil: { value: 1 },
      uDCls: { value: 1 },
      uDCre: { value: 1 },
      uPr: { value: 1 },
      uThin: { value: new THREE.Vector2(-1, -1) },
    };
    this.edgeMaterial = new THREE.ShaderMaterial({
      name: "measured-edges",
      vertexShader: compositeVertex,
      fragmentShader: edgeFragment,
      uniforms: shared,
      depthTest: false,
      depthWrite: false,
    });
    this.orientMaterial = new THREE.ShaderMaterial({
      name: "measured-orient",
      vertexShader: compositeVertex,
      fragmentShader: orientFragment,
      uniforms: {
        tE: { value: this.edge.texture },
        uGSize: shared.uGSize,
        uBlock: { value: 1 },
        uStep: { value: 8 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.material = new THREE.ShaderMaterial({
      name: "measured-composite",
      vertexShader: compositeVertex,
      fragmentShader: compositeFragment,
      uniforms: {
        ...shared,
        tDiffuse: { value: null },
        tH: { value: this.target.texture },
        tE: { value: this.edge.texture },
        tO: { value: this.orient.texture },
        uXray: { value: 0 },
        uOut: { value: new THREE.Vector2(1, 1) },
        uOver: { value: new THREE.Vector3(1, 1, OVERSHOOT.fraction) },
        uRays: { value: 64 },
        uRayStep: { value: new THREE.Vector2(Math.cos(Math.PI / 32), Math.sin(Math.PI / 32)) },
        uLineSil: { value: linear(LINE.silhouette) },
        uLineCre: { value: linear(LINE.crease) },
      },
      depthTest: false,
      depthWrite: false,
    });
    (shared.uThin.value as THREE.Vector2).set(thin[0], thin[1]);
    this.edgeQuad = new FullScreenQuad(this.edgeMaterial);
    this.orientQuad = new FullScreenQuad(this.orientMaterial);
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
    this.edge.setSize(w, h);
    this.orient.setSize(w, h);
    this.hidden?.setSize(w, h);
    const u = this.edgeMaterial.uniforms;
    (u.uGSize!.value as THREE.Vector2).set(w, h);
    u.uPr!.value = this.ctx.pixelRatio;
    u.uDSil!.value = (LINE_WIDTH.silhouette * this.texelsPerCss) / 2;
    u.uDCls!.value = (LINE_WIDTH.classChange * this.texelsPerCss) / 2;
    u.uDCre!.value = (LINE_WIDTH.crease * this.texelsPerCss) / 2;
    (this.material.uniforms.uOut!.value as THREE.Vector2).set(width, height);
    (this.material.uniforms.uOver!.value as THREE.Vector3).set(
      OVERSHOOT.maxCss * this.texelsPerCss,
      OVERSHOOT.min * this.texelsPerCss,
      OVERSHOOT.fraction,
    );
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

  /** Per-frame: Transparency, and how far an overshoot reaches at this camera zoom. */
  update(frame: FrameState): void {
    this.xray = frame.xray;
    this.material.uniforms.uXray!.value = frame.xray ? 1 : 0;
    // The reach is a distance on the ground, so a stub keeps its proportion as the camera zooms;
    // it is bounded so a ray search at extreme zoom does not run away.
    const reachCss = Math.min(OVERSHOOT.metres * frame.pxPerMetre, OVERSHOOT.maxCss);
    const reach = Math.max(1, reachCss * this.texelsPerCss);
    (this.material.uniforms.uOver!.value as THREE.Vector3).x = reach;
    // Enough rays that the thinnest line's stub is found at the reach: a probe must land within
    // the stub's own half-width and feather, or it is rejected as beside the line. Sizing on the
    // heaviest line instead would leave the fine weights unprobed between the rays at high zoom,
    // so their stubs would appear only at certain screen angles. The floor of 64 serves the
    // default camera; the ceiling keeps an extreme zoom so dense the search stays bounded.
    const thin = Math.max(0.5, (LINE_WIDTH.crease / 2 + STUB_FEATHER) * this.texelsPerCss);
    const rays = Math.max(64, Math.min(512, Math.ceil(Math.PI / Math.atan(thin / reach))));
    const step = (Math.PI * 2) / rays;
    this.material.uniforms.uRays!.value = rays;
    (this.material.uniforms.uRayStep!.value as THREE.Vector2).set(Math.cos(step), Math.sin(step));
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
    // Record which way each edge runs, so the composite can run the line on past a corner.
    renderer.setRenderTarget(this.edge);
    this.edgeQuad.render(renderer);
    renderer.setRenderTarget(this.orient);
    this.orientQuad.render(renderer);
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
    this.edge.dispose();
    this.orient.dispose();
    this.hidden?.dispose();
    this.override.dispose();
    this.edgeMaterial.dispose();
    this.orientMaterial.dispose();
    this.material.dispose();
    this.edgeQuad.dispose();
    this.orientQuad.dispose();
    this.quad.dispose();
  }
}
