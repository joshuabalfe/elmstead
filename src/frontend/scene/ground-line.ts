/**
 * The ground line: a heavy ruled line round the building where it meets the ground, as an architect's
 * section or elevation draws one. It is a flat ribbon lying on the ground along the edges of the hole the
 * ground has for the building, in the pen's ink, and as wide on the screen whatever the zoom, so the
 * viewer widens it as the camera moves away. It is part of the scene, so the building hides the part of
 * it behind the walls, and the measured style's own edge lines draw round it like any other surface.
 *
 * Each edge is ruled as a line of its own and runs on past a corner of the building, as the pen's other
 * lines do (see `OVERSHOOT`), so two meet in a cross there, not a clean mitre. Past the corner it
 * tapers and fades to nothing at its tip, as the pen's stubs do, so the ribbon is not drawn into the
 * edge detection (its soft end would be outlined): it is only ink laid on the ground.
 */
import * as THREE from "three";
import { MAX_FADE_LINES as MAX_LINE_FADES } from "./effects/fade.js";

/** How a line runs on past a corner: see `OVERSHOOT` in the measured palette. */
export interface Overshoot {
  /** The fraction of the edge's own length it runs on. */
  fraction: number;
  /** The most it runs on, in scene metres. */
  metres: number;
  /** The most it runs on on the screen, in CSS pixels. */
  maxCss: number;
}

/** One edge of a ring, in plan mm, with whether each end is a corner of the building that stands out (convex). */
interface Edge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  convex0: boolean;
  convex1: boolean;
}

/** How wide the overrun is at its tip, as a fraction of the line's width. */
const TIP_WIDTH = 0.25;

/** How far above the ground the ribbon lies, in scene metres, so it is not lost in the ground's own surface. */
const LIFT = 0.004;

export interface GroundLine {
  readonly object: THREE.Mesh;
  /** The rings to follow, closed (first point repeated) rings in plan mm, at height `y` in scene metres. */
  setRings(rings: readonly (readonly { x: number; y: number }[])[], y: number): void;
  /** Half the ribbon's width, and what a CSS pixel spans, in scene metres. */
  setScale(halfWidth: number, metresPerPixel: number): void;
  /**
   * Fade the line along lines in plan mm (`[fromX, fromY, toX, toY]`), as fading context models fade: at a point, each line takes away all of it beyond its `to`
   * and none before its `from`, eased between, and the line's remaining weight is the product of them. At most `MAX_FADE_LINES` (effects/fade.ts) of them; none: it does not fade.
   */
  setFades(lines: readonly (readonly [number, number, number, number])[]): void;
  dispose(): void;
}

/** A ring's edges, each end marked convex where the building's corner stands out into the ground. */
function edgesOf(ring: readonly { x: number; y: number }[]): Edge[] {
  const pts = ring.slice(0, -1);
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    area += a.x * b.y - b.x * a.y;
  }
  const sign = Math.sign(area) || 1;
  // A corner is convex when the ring turns the way it goes round: left for a counter-clockwise ring.
  const convexAt = (i: number): boolean => {
    const prev = pts[(i + n - 1) % n]!;
    const here = pts[i]!;
    const next = pts[(i + 1) % n]!;
    const cross = (here.x - prev.x) * (next.y - here.y) - (here.y - prev.y) * (next.x - here.x);
    return cross * sign > 1e-6;
  };
  const out: Edge[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    out.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, convex0: convexAt(i), convex1: convexAt((i + 1) % n) });
  }
  return out;
}

export function createGroundLine(colour: number, overshoot: Overshoot): GroundLine {
  const ink = new THREE.Color(colour);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Ahead of the ground's surface it lies on, and of the slab top inside the footprint.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  // The fade, which is the line's own and not the context models' (those carry theirs in their materials' ids): the world position is in metres with x the plan's x
  // and z minus its y, so the line is turned into that frame, as `fadeSource` in style.ts does.
  const fadeUniforms = {
    uFadeFrom: { value: Array.from({ length: MAX_LINE_FADES }, () => new THREE.Vector2()) },
    uFadeDir: { value: Array.from({ length: MAX_LINE_FADES }, () => new THREE.Vector2()) },
    uFadeLen2: { value: new Array<number>(MAX_LINE_FADES).fill(0) },
  };
  // The line's remaining weight is squared along each fade, as the pen's lines on a fading model are (`inkFade` in effects/fade.ts), so it is gone as the model's outlines are.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fadeUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec2 vFadePlan;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFadePlan = (modelMatrix * vec4(position, 1.0)).xz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform vec2 uFadeFrom[${MAX_LINE_FADES}];\nuniform vec2 uFadeDir[${MAX_LINE_FADES}];\nuniform float uFadeLen2[${MAX_LINE_FADES}];\nvarying vec2 vFadePlan;\nvoid main() {`,
      )
      .replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
        for ( int i = 0; i < ${MAX_LINE_FADES}; i ++ ) {
          if ( uFadeLen2[ i ] > 0.0 ) {
            float fadeT = clamp( dot( vFadePlan - uFadeFrom[ i ], uFadeDir[ i ] ) / uFadeLen2[ i ], 0.0, 1.0 );
            float held = 1.0 - fadeT * fadeT * ( 3.0 - 2.0 * fadeT );
            held *= smoothstep(0.12, 0.3, held);
            diffuseColor.a *= held * held;
          }
        }
        if ( diffuseColor.a < 0.004 ) discard;`,
      );
  };
  material.customProgramCacheKey = () => "elmstead-ground-line-fade";
  const object = new THREE.Mesh(new THREE.BufferGeometry(), material);
  object.name = "ground-line";
  // Not part of the building's drawing: left out of the edge detection (see the measured pass).
  object.userData.noInk = true;
  object.renderOrder = 1;
  object.frustumCulled = false;
  object.castShadow = false;
  object.receiveShadow = false;
  object.visible = false;
  let edges: Edge[] = [];
  let y = 0;
  let half = 0;
  let pixel = 0;
  let builtHalf = -1;
  let builtPixel = -1;

  /** Four cross-sections along each edge: the tip of its start, the corner at each end, the tip of its end. */
  const SECTIONS = 4;
  const build = () => {
    const position = new Float32Array(edges.length * SECTIONS * 2 * 3);
    const colours = new Float32Array(edges.length * SECTIONS * 2 * 4);
    let k = 0;
    let c = 0;
    for (const e of edges) {
      const dx = e.x1 - e.x0;
      const dy = e.y1 - e.y0;
      const lengthMm = Math.hypot(dx, dy) || 1;
      const ux = dx / lengthMm;
      const uy = dy / lengthMm;
      // Runs on past a corner that stands out by the pen's overshoot, tapering and fading to its tip; past
      // one that turns in it only reaches the ribbon's half width, at full width, so the two meet with no notch.
      const run = Math.min(overshoot.fraction * (lengthMm / 1000), overshoot.metres, overshoot.maxCss * pixel);
      const tail0 = e.convex0 ? Math.max(run, half) : half;
      const tail1 = e.convex1 ? Math.max(run, half) : half;
      const nx = -uy;
      const ny = ux;
      const sections: { x: number; y: number; w: number; a: number }[] = [
        {
          x: e.x0 / 1000 - ux * tail0,
          y: e.y0 / 1000 - uy * tail0,
          w: e.convex0 ? TIP_WIDTH : 1,
          a: e.convex0 ? 0 : 1,
        },
        { x: e.x0 / 1000, y: e.y0 / 1000, w: 1, a: 1 },
        { x: e.x1 / 1000, y: e.y1 / 1000, w: 1, a: 1 },
        {
          x: e.x1 / 1000 + ux * tail1,
          y: e.y1 / 1000 + uy * tail1,
          w: e.convex1 ? TIP_WIDTH : 1,
          a: e.convex1 ? 0 : 1,
        },
      ];
      for (const sct of sections)
        for (const side of [1, -1]) {
          // Plan y is scene -z.
          position[k++] = sct.x + nx * half * sct.w * side;
          position[k++] = y + LIFT;
          position[k++] = -(sct.y + ny * half * sct.w * side);
          colours[c++] = ink.r;
          colours[c++] = ink.g;
          colours[c++] = ink.b;
          colours[c++] = sct.a;
        }
    }
    object.geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    object.geometry.setAttribute("color", new THREE.BufferAttribute(colours, 4));
    builtHalf = half;
    builtPixel = pixel;
  };
  const index = () => {
    const out: number[] = [];
    for (let i = 0; i < edges.length; i++) {
      const base = i * SECTIONS * 2;
      for (let q = 0; q < SECTIONS - 1; q++) {
        const a = base + q * 2;
        out.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    object.geometry.setIndex(out);
  };

  return {
    object,
    setRings(next, height) {
      edges = next.filter((r) => r.length >= 4).flatMap(edgesOf);
      y = height;
      index();
      build();
      object.geometry.computeBoundingSphere();
      if (!edges.length) object.visible = false;
    },
    setScale(halfWidth, metresPerPixel) {
      half = halfWidth;
      pixel = metresPerPixel;
      // Rebuilt only when the scale has moved a few percent: the ribbon follows the zoom, not every frame.
      const moved =
        builtHalf < 0 ||
        Math.abs(half - builtHalf) > builtHalf * 0.03 ||
        Math.abs(pixel - builtPixel) > builtPixel * 0.03;
      if (edges.length && moved) build();
    },
    setFades(lines) {
      if (lines.length > MAX_LINE_FADES)
        console.warn(
          `the ground line follows ${MAX_LINE_FADES} fade lines at most, so ${lines.length - MAX_LINE_FADES} stay solid`,
        );
      for (let i = 0; i < MAX_LINE_FADES; i++) {
        const line = lines[i];
        if (!line) {
          fadeUniforms.uFadeLen2.value[i] = 0;
          continue;
        }
        const [fx, fy, tx, ty] = line;
        const dx = (tx - fx) / 1000;
        const dz = -(ty - fy) / 1000;
        fadeUniforms.uFadeFrom.value[i]!.set(fx / 1000, -fy / 1000);
        fadeUniforms.uFadeDir.value[i]!.set(dx, dz);
        fadeUniforms.uFadeLen2.value[i] = dx * dx + dz * dz;
      }
    },
    dispose() {
      object.geometry.dispose();
      material.dispose();
    },
  };
}
