/**
 * The fade of a context model (openspec changes elm-103-fade-out-terrace and elm-104-generalise-context-fade) as the post-processed styles draw it. The fill fades with
 * the material's alpha, but the ink is ruled from a G-buffer in the composite, which a fill's alpha does not reach: left alone, a
 * model fading to nothing would keep its outline. So the materials of a fading model are given classes of their own, above
 * every other (`FADED_CLASS_OFFSET` for the first fade line, twice that for the second, and so on), and the composite scales the line's weight by how much of the model is left at the
 * nearest surface by the line, found from the G-buffer's depth and the same line the fill fades along.
 */
import * as THREE from "three";
import type { FadeLine } from "../context-tones.js";

/** What a fade line adds to a class: the first fade line's materials sit this far above the rest, the second's twice as far, and so on. */
export const FADED_CLASS_OFFSET = 100;

/** How many different fade lines the ink follows at once; a further one shares the last's. The G-buffer holds classes below 500 exactly. */
export const MAX_FADE_LINES = 4;

const sameLine = (a: FadeLine, b: FadeLine) => a.every((v, i) => v === b[i]);

/** The index of `line` among the fade lines seen so far (0 to `MAX_FADE_LINES` - 1), adding it when it is new and there is room. */
export function fadeLineIndex(lines: FadeLine[], line: FadeLine): number {
  const found = lines.findIndex((l) => sameLine(l, line));
  if (found >= 0) return found;
  if (lines.length < MAX_FADE_LINES) return lines.push(line) - 1;
  return MAX_FADE_LINES - 1;
}

/** The class of a material that fades along line number `index`, from the class it would have had. */
export const fadedClass = (base: number, index: number): number => base + FADED_CLASS_OFFSET * (index + 1);

/** The uniforms the composite reads: one entry for each fade line, `uFadeLen2` 0 for one not in use. Lines are in scene metres (x, and z which is minus plan y). */
export function fadeUniforms() {
  return {
    uFadeFrom: { value: Array.from({ length: MAX_FADE_LINES }, () => new THREE.Vector2()) },
    uFadeDir: { value: Array.from({ length: MAX_FADE_LINES }, () => new THREE.Vector2()) },
    uFadeLen2: { value: new Array<number>(MAX_FADE_LINES).fill(0) },
    /** The classes from this one up are the context models', whose ink is drawn at `uInkScale` of the building's: none while it is out of reach. */
    uInkFrom: { value: 1e9 },
    uInkScale: { value: 1 },
  };
}

/** Point the uniforms at the fade lines given in plan mm; the ones past the end are switched off. */
export function setFades(uniforms: ReturnType<typeof fadeUniforms>, lines: readonly FadeLine[]): void {
  for (let i = 0; i < MAX_FADE_LINES; i++) {
    const line = lines[i];
    if (!line) {
      uniforms.uFadeLen2.value[i] = 0;
      continue;
    }
    const [fx, fy, tx, ty] = line;
    const dx = (tx - fx) / 1000;
    const dz = -(ty - fy) / 1000;
    uniforms.uFadeFrom.value[i]!.set(fx / 1000, -fy / 1000);
    uniforms.uFadeDir.value[i]!.set(dx, dz);
    uniforms.uFadeLen2.value[i] = dx * dx + dz * dz;
  }
}

/**
 * GLSL for a composite whose G-buffer has `fetchG`, `clsOf` and `worldAtUv(uv, depth)` (the surface's world position at a pixel
 * of view depth `depth`), `tG` and `uGSize`: `inkFade(c)` is how much of the nearest surface round texel c is left, 1 where
 * nothing fades. `radius` is how far, in texels, a line reaches from the surface it belongs to.
 */
export const fadeGlsl = (radius: number): string => /* glsl */ `
  uniform vec2 uFadeFrom[${MAX_FADE_LINES}];
  uniform vec2 uFadeDir[${MAX_FADE_LINES}];
  uniform float uFadeLen2[${MAX_FADE_LINES}];
  uniform float uInkFrom;
  uniform float uInkScale;

  // How much of a fading model is left at the surface the G-buffer holds at texel p: 1 for a surface that does not fade.
  // Its class says which fade line it follows: the first line's classes start at ${FADED_CLASS_OFFSET}, the second's at ${2 * FADED_CLASS_OFFSET}, and so on.
  float surfaceFade(vec4 s, vec2 p) {
    float k = floor(clsOf(s) / ${FADED_CLASS_OFFSET.toFixed(1)}) - 1.0;
    if (k < -0.5) return 1.0;
    int i = int(min(k, ${(MAX_FADE_LINES - 1).toFixed(1)}));
    if (uFadeLen2[i] <= 0.0) return 1.0;
    vec2 w = worldAtUv((floor(p) + 0.5) / uGSize, s.b).xz;
    float t = clamp(dot(w - uFadeFrom[i], uFadeDir[i]) / uFadeLen2[i], 0.0, 1.0);
    return 1.0 - t * t * (3.0 - 2.0 * t);
  }

  // The four directions a line's reach is probed along, as texel offsets.
  vec2 fadeProbe(float i) {
    if (i < 0.5) return vec2(1.0, 0.0);
    if (i < 1.5) return vec2(-1.0, 0.0);
    if (i < 2.5) return vec2(0.0, 1.0);
    return vec2(0.0, -1.0);
  }

  // The fade of the nearest surface within a line's reach of texel c. A line is drawn on a surface or just off its edge, and belongs to the nearer side.
  float inkFade(vec2 c) {
    if (uFadeLen2[0] <= 0.0 && uInkFrom > 1.0e8) return 1.0;
    float bestZ = 1.0e9;
    float best = 1.0;
    float bestInk = 1.0;
    for (int i = 0; i < 5; i++) {
      vec2 p = c + (i == 0 ? vec2(0.0) : fadeProbe(float(i - 1)) * ${radius.toFixed(1)});
      vec4 s = fetchG(tG, p);
      if (s.b > 0.0 && s.b < bestZ) {
        bestZ = s.b;
        best = uFadeLen2[0] <= 0.0 ? 1.0 : surfaceFade(s, p);
        // A context model's line is drawn lighter than the building's, so its heavy outer edge does not frame the drawing.
        bestInk = clsOf(s) >= uInkFrom ? uInkScale : 1.0;
      }
    }
    // The ink thins out faster than the fill, so a fading model's heavy edge is gone well before the model is, not a line left round a ghost.
    return best * best * bestInk;
  }
`;
