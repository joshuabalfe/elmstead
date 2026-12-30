/**
 * The fade of a context model (openspec change elm-103-fade-out-terrace) as the post-processed styles draw it. The fill fades with
 * the material's alpha, but the ink is ruled from a G-buffer in the composite, which a fill's alpha does not reach: left alone, a
 * model fading to nothing would keep its outline. So the materials of a fading model are given classes of their own, above
 * every other (`FADED_CLASS_OFFSET`), and the composite scales the line's weight by how much of the model is left at the
 * nearest surface by the line, found from the G-buffer's depth and the line that model fades along.
 *
 * Each reference fades along a line of its own, so the models that fade need not share one: a fading model's classes sit a
 * further `FADED_CLASS_OFFSET` up for each distinct line (`FadeLines`), and the composite finds the line from the class. At most
 * `MAX_FADES` lines are told apart; a further one shares the last one's class and so fades along that one's line.
 */
import * as THREE from "three";
import type { FadeLine } from "../context-tones.js";

/** Added to the class of a fading model's material, once for each fade line before its own and once more: a class this high or higher is one that fades. */
export const FADED_CLASS_OFFSET = 100;
/** How many different fade lines the composite tells apart. The classes are stored in a half float, which holds the highest of them (the offset times `MAX_FADES` + 1, plus the kinds) exactly. */
export const MAX_FADES = 4;

/** The fade lines the models in a style fade along, and the classes that tell them apart. */
export class FadeLines {
  private readonly lines: FadeLine[] = [];

  /** What a material fading along `line` adds to its class: `FADED_CLASS_OFFSET` for the first line, twice that for the second, and so on. */
  offsetFor(line: FadeLine): number {
    const key = line.join(",");
    let i = this.lines.findIndex((l) => l.join(",") === key);
    if (i < 0) {
      if (this.lines.length < MAX_FADES) this.lines.push(line);
      i = Math.min(this.lines.length - 1, MAX_FADES - 1);
    }
    return FADED_CLASS_OFFSET * (i + 1);
  }

  all(): readonly FadeLine[] {
    return this.lines;
  }
}

/** The uniforms the composite reads: the lines in scene metres (x, and z which is minus plan y), and how many there are (0 while no model fades). */
export function fadeUniforms() {
  return {
    uFadeFrom: { value: Array.from({ length: MAX_FADES }, () => new THREE.Vector2()) },
    uFadeDir: { value: Array.from({ length: MAX_FADES }, () => new THREE.Vector2()) },
    uFadeLen2: { value: new Array<number>(MAX_FADES).fill(0) },
    uFadeCount: { value: 0 },
  };
}

/** Point the uniforms at fade lines given in plan mm. */
export function setFades(uniforms: ReturnType<typeof fadeUniforms>, lines: readonly FadeLine[]): void {
  uniforms.uFadeCount.value = lines.length;
  lines.forEach(([fx, fy, tx, ty], i) => {
    const dx = (tx - fx) / 1000;
    const dz = -(ty - fy) / 1000;
    uniforms.uFadeFrom.value[i]!.set(fx / 1000, -fy / 1000);
    uniforms.uFadeDir.value[i]!.set(dx, dz);
    uniforms.uFadeLen2.value[i] = dx * dx + dz * dz;
  });
}

/**
 * GLSL for a composite whose G-buffer has `fetchG`, `clsOf` and `worldAtUv(uv, depth)` (the surface's world position at a pixel
 * of view depth `depth`), `tG` and `uGSize`: `inkFade(c)` is how much of the nearest surface round texel c is left, 1 where
 * nothing fades. `radius` is how far, in texels, a line reaches from the surface it belongs to.
 */
export const fadeGlsl = (radius: number): string => /* glsl */ `
  uniform vec2 uFadeFrom[${MAX_FADES}];
  uniform vec2 uFadeDir[${MAX_FADES}];
  uniform float uFadeLen2[${MAX_FADES}];
  uniform float uFadeCount;

  // How much of a fading model is left at the surface the G-buffer holds at texel p: 1 for a surface that does not fade.
  float surfaceFade(vec4 s, vec2 p) {
    if (clsOf(s) < ${FADED_CLASS_OFFSET.toFixed(1)}) return 1.0;
    vec2 w = worldAtUv((floor(p) + 0.5) / uGSize, s.b).xz;
    // The model's line is the one its class says: the first line's classes start at the offset, the next line's a further offset up.
    float which = clamp(floor(clsOf(s) / ${FADED_CLASS_OFFSET.toFixed(1)}) - 1.0, 0.0, ${(MAX_FADES - 1).toFixed(1)});
    for (int i = 0; i < ${MAX_FADES}; i++) {
      if (float(i) == which) {
        float t = clamp(dot(w - uFadeFrom[i], uFadeDir[i]) / uFadeLen2[i], 0.0, 1.0);
        return 1.0 - t * t * (3.0 - 2.0 * t);
      }
    }
    return 1.0;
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
    if (uFadeCount < 0.5) return 1.0;
    float bestZ = 1.0e9;
    float best = 1.0;
    for (int i = 0; i < 5; i++) {
      vec2 p = c + (i == 0 ? vec2(0.0) : fadeProbe(float(i - 1)) * ${radius.toFixed(1)});
      vec4 s = fetchG(tG, p);
      if (s.b > 0.0 && s.b < bestZ) {
        bestZ = s.b;
        best = surfaceFade(s, p);
      }
    }
    return best;
  }
`;
