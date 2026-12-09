/**
 * The sketch style's shaders.
 *
 * 1. The geometry material draws the scene into a small buffer: the normal in view space (its x and
 *    y, in the red and green channels: it faces the camera, so z follows) and the distance from the
 *    camera (a coarse part in blue and the remainder in alpha, so a half-float buffer keeps
 *    millimetres at tens of metres). Ink lines are found in it.
 * 2. Eight passes open and close that buffer at half its size (after one that halves it), and a last
 *    one, at full size, takes the result where the buffer has a speck a few pixels across, so that
 *    neither a speck of geometry nor a hairline crack is drawn as ink.
 * 3. The composite shader turns the scene's colours (flat washes), that buffer (wobbly ink lines,
 *    hatching by tone and by the plane's direction) and the paper into the finished picture.
 *
 * Everything is a function of the screen position, the picture and the camera, never of the clock
 * or of a random number. Sizes written "css px" are multiplied by the pixel ratio (`uPR`).
 */

/** Distances at or beyond this coarse value are "nothing there". */
export const FAR_COARSE = 900;

export const geometryVertex = /* glsl */ `
  #include <common>
  #include <batching_pars_vertex>
  #include <morphtarget_pars_vertex>
  #include <skinning_pars_vertex>
  #include <clipping_planes_pars_vertex>
  varying vec3 vViewNormal;
  varying float vDistance;
  void main() {
    #include <batching_vertex>
    #include <beginnormal_vertex>
    #include <morphinstance_vertex>
    #include <morphnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    #include <clipping_planes_vertex>
    vViewNormal = transformedNormal;
    vDistance = -mvPosition.z;
  }
`;

export const geometryFragment = /* glsl */ `
  #include <clipping_planes_pars_fragment>
  varying vec3 vViewNormal;
  varying float vDistance;
  void main() {
    #include <clipping_planes_fragment>
    vec3 n = normalize(vViewNormal);
    if (!gl_FrontFacing) n = -n;
    float d = min(max(vDistance, 0.25), 600.0);
    float coarse = floor(d * 4.0) / 4.0;
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, coarse, d - coarse);
  }
`;

/**
 * Half the size: each texel takes the bottom-right texel of its 2 x 2 block, as it is. Taking one, rather
 * than the nearest or the farthest, leaves silhouettes where they were on average; what it can lose
 * (a feature a pixel wide) is what the cleanup removes anyway.
 */
export const downFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tSrc;
  void main() {
    ivec2 last = textureSize(tSrc, 0) - 1;
    gl_FragColor = texelFetch(tSrc, min(ivec2(gl_FragCoord.xy) * 2 + 1, last), 0);
  }
`;

/**
 * The nearest (uSign 1) or the farthest (uSign -1) of a pixel and its neighbours along one axis, within
 * uRadius, normal and distance together. Farthest then nearest, on both axes, is an opening: what is
 * a few pixels across and nearer than its surroundings (a speck of geometry poking through a roof) is
 * gone from it, and the large shapes stay where they were. Nearest then farthest is a closing, which
 * does the same for a hole. Together they are a filter for specks.
 */
export const morphFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tSrc;
  uniform vec2 uRes;
  uniform vec2 uStep;
  uniform float uRadius;
  uniform float uSign;
  float nearness(vec4 s) { return s.b > 800.0 ? 1.0e4 : s.b + s.a; }
  void main() {
    vec2 c = gl_FragCoord.xy;
    vec4 best = texture2D(tSrc, c / uRes);
    float bd = uSign * nearness(best);
    for (int i = 1; i <= 8; i++) {
      if (float(i) > uRadius) break;
      for (int k = 0; k < 2; k++) {
        vec4 s = texture2D(tSrc, (c + uStep * (k == 0 ? float(i) : -float(i))) / uRes);
        float d = uSign * nearness(s);
        if (d < bd) { bd = d; best = s; }
      }
    }
    gl_FragColor = best;
  }
`;

/**
 * The picture that ink is found in: the buffer as it was, except where it is a speck: nearer than its
 * opening and closing by more than a line would be drawn for (a speck of geometry poking through a
 * roof), or farther (a hairline crack between two polygons, which shows what is behind), when
 * it takes their plane. Everything else is untouched, so corners keep their place, and the limit
 * is the ink's own (so no step is left behind that a line is drawn for), widened by how far the
 * opening can move a slanted surface.
 */
export const despeckFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tSrc;
  uniform sampler2D tOpen;
  uniform vec2 uRes;
  uniform float uPxScale;
  uniform float uPersp;
  uniform float uRadius;
  float nearness(vec4 s) { return s.b > 800.0 ? 1.0e4 : s.b + s.a; }
  const vec2 DIRS4[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
  void main() {
    vec2 c = gl_FragCoord.xy;
    vec4 s = texture2D(tSrc, c / uRes);
    vec4 o = texture2D(tOpen, c / uRes);
    float d = nearness(s);
    float dc = nearness(o);
    if (d > 1.0e3 || dc > 1.0e3) { gl_FragColor = s; return; }
    float dx = nearness(texture2D(tOpen, (c + vec2(1.0, 0.0)) / uRes)) - nearness(texture2D(tOpen, (c - vec2(1.0, 0.0)) / uRes));
    float dy = nearness(texture2D(tOpen, (c + vec2(0.0, 1.0)) / uRes)) - nearness(texture2D(tOpen, (c - vec2(0.0, 1.0)) / uRes));
    float slope = 0.5 * min(max(abs(dx), abs(dy)), 20.0); // the depth a device px changes by, on the opening
    float tol = 0.4 * uPxScale * mix(1.0, min(dc, 600.0), uPersp) + 0.002 * min(dc, 600.0) + 0.4 * uRadius * slope;
    float dev = d - dc;
    bool speck = abs(dev) > tol;
    if (speck) {
      // The opening is at half size, so at a silhouette it can be a pixel out: a pixel that agrees with
      // it a pixel away is on the edge of a shape, not a speck. A speck or a crack disagrees all round.
      for (int k = 0; k < 8; k++) {
        vec2 off = k < 4 ? DIRS4[k] : DIRS4[k - 4] * 1.5;
        if (abs(d - nearness(texture2D(tOpen, (c + off) / uRes))) <= tol) { speck = false; break; }
      }
    }
    gl_FragColor = speck ? o : s;
  }
`;

export const compositeVertex = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const compositeFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D tDiffuse; // the scene's colours, linear
  uniform sampler2D tOpaque;  // normal and distance of what is solid
  uniform sampler2D tGhost;   // the same for what Transparency or glazing fades
  uniform vec2 uRes;          // the picture, in device px
  uniform float uPR;          // device px per css px
  uniform float uPxScale;     // the world size of one device px: times the distance when perspective
  uniform float uPersp;       // 1 for a perspective camera, 0 for an orthographic one
  uniform float uHasGhost;    // 1 when tGhost holds anything
  uniform mat3 uView;         // the camera's rotation: world directions to view directions
  uniform vec3 uPaper;        // the paper's colour, linear
  uniform vec3 uInk;          // the pen's colour, linear
  uniform float uSunActive;   // 1 when the renderer draws the sun's real ground shadow after this pass

  // ---- noise: hashes and value noise on integer lattices, no sin(), no time ----------------------
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
               mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.15 * vnoise(p * 4.07 + 3.7);
  }

  /** A hand's waver: a smooth offset in css px, about 1.5 px at most, with a faster tremor on top. */
  vec2 wobble(vec2 pc, float seed) {
    vec2 slow = vec2(vnoise(pc * 0.026 + seed), vnoise(pc * 0.026 + seed + 31.7)) - 0.5;
    vec2 fast = vec2(vnoise(pc * 0.085 + seed * 1.3 + 5.0), vnoise(pc * 0.085 + seed * 1.3 + 17.0)) - 0.5;
    return slow * 4.2 + fast * 1.4;
  }

  // ---- the geometry buffers -----------------------------------------------------------------------
  vec3 decodeViewNormal(vec2 e) {
    vec2 v = e * 2.0 - 1.0;
    return vec3(v, sqrt(max(0.0, 1.0 - dot(v, v))));
  }
  vec3 decodeNormal(vec2 e) { return decodeViewNormal(e) * uView; } // world space: the transpose of uView
  float distanceOf(vec4 s) { return s.b > 800.0 ? 500.0 : s.b + s.a; }
  vec4 geo(sampler2D t, vec2 dp) { return texture2D(t, dp / uRes); }
  float lumOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float pxWorld(float d) { return uPxScale * mix(1.0, d, uPersp); }
  float max3(vec3 c) { return max(max(c.r, c.g), c.b); }
  float min3(vec3 c) { return min(min(c.r, c.g), c.b); }

  const float WASH_LOW = 0.56; // the linear brightness of the darkest wash
  const vec3 GROUND_WASH = vec3(0.82, 0.87, 0.7); // what the paper is multiplied by under the ground's wash
  const vec2 DIRS[4] = vec2[4](vec2(1.0, 0.0), vec2(0.7071, 0.7071), vec2(0.0, 1.0), vec2(-0.7071, 0.7071));

  /** How strongly a silhouette (x) and a crease (y) pass through device point c, in the buffer t. */
  vec2 edgesOf(sampler2D t, vec2 c, float rSil, float rCre) {
    float d0 = distanceOf(geo(t, c));
    float sil = 0.0;
    float cre = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = DIRS[i];
      float dA = distanceOf(geo(t, c + o * rSil));
      float dB = distanceOf(geo(t, c - o * rSil));
      float closest = min(min(dA, dB), d0);
      // A plane, however slanted, has almost no second difference (a perspective plane a little: the
      // last term); a step between surfaces has a great one. Steps smaller than about a pixel and a
      // half are not worth a line, so detail thins out as you pull back.
      float slope = abs(dA - dB);
      float tol = 1.4 * rSil * pxWorld(closest) + 0.004 * closest + 0.5 * slope * slope / max(closest, 0.5);
      sil = max(sil, smoothstep(tol, tol * 2.2, abs(dA + dB - 2.0 * d0)));
    }
    for (int i = 0; i < 4; i++) {
      vec2 o = DIRS[i] * rCre;
      vec4 sA = geo(t, c + o);
      vec4 sB = geo(t, c - o);
      float dA = distanceOf(sA);
      float dB = distanceOf(sB);
      float both = step(dA, 400.0) * step(dB, 400.0);
      // a crease joins surfaces that touch: a jump in depth is a silhouette's, not a crease's
      float touching = 1.0 - smoothstep(0.02 * d0 + 8.0 * rCre * pxWorld(d0), 0.04 * d0 + 16.0 * rCre * pxWorld(d0), abs(dA - dB));
      float k = 1.0 - dot(decodeViewNormal(sA.rg), decodeViewNormal(sB.rg));
      if (both * touching * k > 0.06) {
        // a crease has the same normals a few pixels further out on each side; a sliver between two
        // panels of one wall (a seam, a hairline crack) does not
        vec2 w = o * 3.2;
        k = min(k, 1.0 - dot(decodeViewNormal(geo(t, c + w).rg), decodeViewNormal(geo(t, c - w).rg)));
      }
      cre = max(cre, both * touching * smoothstep(0.08, 0.3, k));
    }
    return vec2(sil, cre);
  }

  /** The ink one stroke of the pen leaves at css point pc in buffer t: silhouettes heavy, creases lighter. */
  float penLine(sampler2D t, vec2 pc, float seed, float rSil, float rCre, float creaseWeight) {
    vec2 q = (pc + wobble(pc, seed)) * uPR;
    // the pen's pressure, from a hand-slow noise: the line swells and thins, and may all but lift
    float press = vnoise(pc * 0.021 + seed * 3.1);
    float swell = 0.78 + 0.55 * vnoise(pc * 0.033 + seed * 7.7);
    vec2 e = edgesOf(t, q, rSil * swell * uPR, rCre * swell * uPR);
    float lift = smoothstep(0.1, 0.4, press);
    return max(e.x * mix(0.8, 1.0, lift), e.y * creaseWeight * mix(0.7, 1.0, lift));
  }

  // ---- hatching -------------------------------------------------------------------------------------
  /**
   * Where a pen stroke at angle phi in a plane (normal n) runs on the screen, so each face of a
   * building is hatched in its own direction, as a draughtsman would. In a floor phi is measured from
   * east towards south; in a wall or a roof from the horizontal along the face, up its slope.
   */
  vec2 hatchDir(vec3 n, float phi) {
    bool flat_ = abs(n.y) > 0.85;
    vec3 a = flat_ ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n));
    vec3 b = flat_ ? vec3(0.0, 0.0, 1.0) : cross(n, a);
    vec2 v = (uView * (a * cos(phi) + b * sin(phi))).xy;
    float l = length(v);
    return l < 0.1 ? vec2(0.8, 0.6) : v / l;
  }

  /** Whether a ground point is in the shade of something solid, which is taller towards the light (up and right). */
  float shadeOnGround(vec2 dp) {
    float occ = 0.0;
    float total = 0.0;
    for (int i = 0; i < 6; i++) {
      float k = float(i);
      float r = (5.0 + 6.0 * k + 1.2 * k * k) * uPR;
      float wgt = 1.0 - 0.13 * k;
      vec2 side = vec2(-0.83, 0.55) * (mod(k, 2.0) < 0.5 ? 4.0 : -4.0) * uPR;
      float hit = step(distanceOf(geo(tOpaque, dp + vec2(0.55, 0.83) * r + side)), 400.0);
      occ += wgt * hit;
      total += wgt;
    }
    return smoothstep(0.08, 0.6, occ / total);
  }

  /** Pen strokes along dir, spacing css px apart, each a stroke of its own length and weight. */
  float hatch(vec2 pc, vec2 dir, float spacing, float width, float seed) {
    vec2 pw = pc + wobble(pc * 1.9 + seed, seed) * 0.45;
    vec2 nrm = vec2(-dir.y, dir.x);
    float s = dot(pw, nrm) / spacing + seed * 3.7;
    float idx = floor(s);
    float h1 = hash12(vec2(idx, seed));
    float len = 34.0 + 90.0 * h1 * h1;
    float us = (dot(pw, dir) + h1 * 191.0) / len;
    float seg = floor(us);
    float sf = fract(us);
    float h2 = hash12(vec2(idx * 3.17 + seg, seed + 5.0));
    // each stroke sits a little off its line and leans a little: hand-drawn hatching is never parallel
    float across = (fract(s) - 0.5) * spacing - (h1 - 0.5) * spacing * 0.6 - (h2 - 0.5) * 0.1 * (sf - 0.5) * len;
    float lift = smoothstep(0.0, 0.16, sf) * (1.0 - smoothstep(0.84, 1.0, sf)); // the pen touches down and lifts
    float w = width * (0.65 + 0.7 * h1) * lift * step(0.1, h2);
    float aa = 0.7 / uPR;
    return 1.0 - smoothstep(0.5 * w - aa, 0.5 * w + aa, abs(across));
  }

  void main() {
    vec2 dp = gl_FragCoord.xy;
    vec2 pc = dp / uPR;

    // ---- paper: fine grain, fibres, and a slow unevenness ----------------------------------------
    float grain = 0.55 * vnoise(pc * 1.15) + 0.45 * hash12(floor(dp * 0.999));
    vec2 f1 = vec2(dot(pc, vec2(0.94, 0.34)), dot(pc, vec2(-0.34, 0.94)));
    vec2 f2 = vec2(dot(pc, vec2(-0.52, 0.85)), dot(pc, vec2(-0.85, -0.52)));
    float fibre = vnoise(vec2(f1.x * 0.5, f1.y * 0.035)) * 0.6 + vnoise(vec2(f2.x * 0.45, f2.y * 0.03)) * 0.4;
    float blotch = fbm(pc * 0.006);
    vec3 paper = uPaper * (1.0 + 0.12 * (grain - 0.5) + 0.09 * (fibre - 0.5) + 0.06 * (blotch - 0.5));
    paper *= vec3(1.0 + 0.012 * (blotch - 0.5), 1.0, 1.0 - 0.02 * (blotch - 0.5));

    // ---- geometry ---------------------------------------------------------------------------------
    vec4 g0 = geo(tOpaque, dp);
    bool onSolid = g0.b < 800.0;
    // a faded surface (Transparency, glass) in front of everything solid is what we see
    vec4 gg = uHasGhost > 0.5 ? geo(tGhost, dp) : vec4(0.0, 0.0, 900.0, 0.0);
    bool onGhost = gg.b < 800.0 && (!onSolid || distanceOf(gg) < distanceOf(g0));
    bool solid = onSolid || onGhost; // there is a building surface here, not the ground
    vec3 n = onGhost ? decodeNormal(gg.rg) : (onSolid ? decodeNormal(g0.rg) : vec3(0.0, 1.0, 0.0));
    float up = abs(n.y);
    // what kind of face: a floor or ceiling, a wall, or a roof's slope
    float isFloor = smoothstep(0.78, 0.9, up);
    float isWall = 1.0 - smoothstep(0.25, 0.4, up);
    float isRoof = clamp(1.0 - isFloor - isWall, 0.0, 1.0);

    // ---- washes: the scene's colours, a little off the lines, flattened into a few loose tones -----
    vec2 off = (vec2(1.5, -1.1) + (vec2(vnoise(pc * 0.014 + 2.0), vnoise(pc * 0.014 + 9.0)) - 0.5) * 2.2) * uPR;
    vec3 col = texture2D(tDiffuse, (dp + off) / uRes).rgb;
    float lum = lumOf(col);
    float s = sqrt(clamp(lum, 0.0, 1.0)); // tone, perceptual-ish
    vec3 sc = sqrt(max(col, vec3(0.0)));
    float satS = (max3(sc) - min3(sc)) / max(max3(sc), 0.03);
    // Strongly saturated pigment (tiles, a door, a gutter) is muted to a wash; the pale colours of
    // Diff (light green, light yellow) stay as vivid as they were, so a change reads as it should.
    float vivid = smoothstep(0.42, 0.7, satS);
    vec3 wash = mix(vec3(lum), col, 1.0 - 0.52 * vivid);
    // saturated pigments are darker by nature: judge their shade against that, not against paper
    float tone = clamp(s / mix(1.0, 0.64, vivid), 0.0, 1.0);

    float tones = 6.0;
    float qn = s * tones + (fbm(pc * 0.012) - 0.5) * 0.4 * (solid ? 1.0 : 0.0);
    float lvl = (floor(qn) + smoothstep(0.38, 0.62, fract(qn))) / tones;
    float banded = solid ? (1.0 - smoothstep(0.9, 0.985, s)) : 0.0; // paper and ground stay unbanded
    float sq = mix(s, clamp(lvl, 0.0, 1.0), banded);
    // a floor is a pale wash whatever it is made of (the slab is mid grey in the IFC): it is not shade
    float floorWash = solid ? isFloor : 0.0;
    sq = mix(sq, max(sq, 0.84), floorWash);
    // paint is light: the darkest tone is a mid wash, and the paper is the lightest
    float outL = WASH_LOW + (1.0 - WASH_LOW) * sq * sq;
    wash *= clamp(outL / max(lum, 0.004), 0.0, 4.0);
    wash = min(wash, vec3(1.0));
    // pigment settles in the paper's tooth and pools unevenly: a gentle grain in the dark washes
    float pigment = 1.0 - clamp(dot(wash, vec3(0.3333)), 0.0, 1.0);
    wash *= 1.0 + (solid ? 1.0 : 0.0) * (0.13 * (fbm(pc * 0.011 + 21.0) - 0.45) + 0.05 * (vnoise(pc * 0.045 + 4.0) - 0.5));
    wash *= 1.0 - pigment * 0.35 * (grain - 0.5);

    // pigment pools at the edge of a darker wash, where it dried last
    vec2 pool = vec2(2.2 * uPR, 0.0);
    float around = 0.25 * (lumOf(texture2D(tDiffuse, (dp + off + pool.xy) / uRes).rgb) +
                           lumOf(texture2D(tDiffuse, (dp + off - pool.xy) / uRes).rgb) +
                           lumOf(texture2D(tDiffuse, (dp + off + pool.yx) / uRes).rgb) +
                           lumOf(texture2D(tDiffuse, (dp + off - pool.yx) / uRes).rgb));
    wash *= 1.0 - 0.3 * clamp((around - lum) * 5.0, 0.0, 0.6) * (solid ? 1.0 : 0.3);

    // ---- the ground: one pale wash with a ragged edge, laid over the paper -------------------------
    float shade = solid ? 0.0 : shadeOnGround(dp) * (1.0 - uSunActive);
    float groundWash = 0.0;
    if (!solid) {
      // the ground is drawn as flat mid grey with its soft edge as opacity: over white, 1 - 0.5 * opacity
      float cover = clamp(2.0 * (1.0 - lum), 0.0, 1.0);
      float rag = (fbm(pc * 0.03 + 11.0) - 0.5) * 0.5 + (vnoise(pc * 0.16 + 3.0) - 0.5) * 0.1;
      groundWash = smoothstep(0.24, 0.46, cover + rag) * (0.8 + 0.4 * (fbm(pc * 0.02 + 8.0) - 0.5));
      wash = mix(vec3(1.0), GROUND_WASH, clamp(groundWash, 0.0, 1.0));
    }

    // ---- hatching, from tone, in a direction that belongs to the plane --------------------------------
    // Only the shade is hatched; a lit face is left to its wash. A second, crossing layer is for deep shade.
    float weight = onGhost ? 0.6 : 1.0;
    // (a roof's tiles are darker than a wall's render, even in the light: its shade starts lower)
    tone = clamp(tone + 0.24 * floorWash, 0.0, 1.0); // and a floor takes only a light hatch
    float hi = mix(0.7, 0.58, isRoof);
    float lo = mix(0.46, 0.34, isRoof);
    float c1 = solid ? weight * (1.0 - smoothstep(lo, hi, tone)) : shade * smoothstep(0.2, 0.6, groundWash);
    float c2 = solid ? weight * (1.0 - smoothstep(lo - 0.2, lo + 0.04, tone)) : 0.0;
    float phi1 = mix(mix(1.05, 1.38, isRoof), 0.79, isFloor);  // a wall's strokes rise steeply, a roof's follow its fall
    float phi2 = mix(mix(0.3, 0.45, isRoof), -0.79, isFloor);
    vec2 dir1 = solid ? hatchDir(n, phi1) : normalize(vec2(1.0, 0.18));
    vec2 dir2 = solid ? hatchDir(n, phi2) : dir1;
    float seed = isFloor > 0.5 ? 2.0 : (isRoof > 0.5 ? 3.0 : 4.0) + 7.0 * float(onGhost);
    float hatchA = 0.0;
    if (c1 > 0.01) hatchA = hatch(pc, dir1, solid ? mix(4.8, 6.2, isRoof) : 6.0, 0.3 + 0.95 * c1, seed) * smoothstep(0.0, 0.2, c1);
    if (c2 > 0.01) hatchA = max(hatchA, hatch(pc, dir2, 5.2, 0.3 + 0.8 * c2, seed + 11.0) * smoothstep(0.0, 0.25, c2));
    wash *= 1.0 - 0.14 * shade;
    // shade is cool: pen-and-wash shadows lean blue-violet
    wash *= mix(vec3(1.0), vec3(0.92, 0.95, 1.05), (1.0 - smoothstep(0.4, 0.7, tone)) * (solid ? 1.0 : 0.0));

    // ---- ink lines --------------------------------------------------------------------------------------
    float line = penLine(tOpaque, pc, 1.0, 1.0, 0.85, 0.9);
    // a second, lighter pass of the pen, off the first, along the silhouettes only
    vec2 qb = pc + vec2(1.1, -0.9) + wobble(pc + 40.0, 9.0) * 0.7;
    line = max(line, 0.4 * penLine(tOpaque, qb, 9.0, 0.6, 0.3, 0.0));
    if (uHasGhost > 0.5) {
      float behind = step(distanceOf(g0) + 0.04, distanceOf(geo(tGhost, dp))); // hidden by something solid
      line = max(line, 0.4 * (1.0 - behind) * penLine(tGhost, pc, 4.0, 1.0, 0.55, 0.7));
    }
    // the pen is not as dark everywhere: it runs a little dry
    line *= 0.8 + 0.2 * vnoise(pc * 0.05 + 13.0);

    // ---- the page ---------------------------------------------------------------------------------------
    vec3 result = paper * wash;
    vec3 penTone = uInk * (0.8 + 0.4 * grain);
    // ink near a pale, chromatic wash (the Diff's) takes a dark shade of it
    float diffish = smoothstep(0.2, 0.4, satS) * smoothstep(0.7, 0.85, s);
    vec3 penColour = mix(penTone, wash * 0.3, 0.7 * diffish);
    vec3 hatchTone = mix(uInk * 1.9 * (0.8 + 0.4 * grain), result * 0.34, 0.45);
    float hatchMax = mix(0.68, 0.56, isRoof);
    result = mix(result, hatchTone, clamp(hatchA * hatchMax, 0.0, hatchMax));
    result = mix(result, penColour, clamp(line, 0.0, 1.0));
    gl_FragColor = vec4(result, 1.0);
  }
`;
