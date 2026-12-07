/**
 * Derived gutter geometry. The model stores a plan run, the outside underside's height at each end
 * (so a fall) and an outside section; everything here follows. The checks, the IFC writer, the
 * round-trip, the framing and the plan all call these functions, so they agree on the channel's shape
 * and volume.
 *
 * The section is a U (a floor and two sides, open at the top), outside `width` by `depth`, each wall
 * `thickness` thick, centred on the plan line. It is square to the run and extruded along it, so
 * the ends are square to the run, not plumb: at a realistic fall the tilt is under a degree and the
 * volume, `area × S` with `S` the 3D run length, is unaffected. Lengths are plain float millimetres,
 * heights relative to the storey floor. A zero plan run is a model-check error; these functions
 * throw rather than invent a direction.
 */
import type { Gutter } from "../schema/schema.js";
import type { PrismSolid } from "./prism.js";
import { perpLeft, toVec, unit, v, vsub, type Vec } from "./vec.js";

type GutterLengths = Pick<Gutter, "startBase" | "endBase" | "width" | "depth" | "thickness">;

/**
 * A gutter's stored numbers, with plain points and plain numbers for the lengths. The lengths are
 * keyed from the model's `Gutter`, so a renamed or removed field is a compile error here.
 */
export type GutterSpec = { id: string; start: Vec; end: Vec } & { [K in keyof GutterLengths]: number };

export interface GutterGeometry {
  /** The derived prism: the U section, extruded along the 3D run. */
  solid: PrismSolid;
  /** Plan run length, mm. Zero is a model-check error. */
  run: number;
  /** How far the underside falls from start to end, mm (negative if it rises). */
  fall: number;
  /** 3D length along the underside, mm. */
  length: number;
  /** The section's area, mm². */
  area: number;
  /** `area × length`, mm³. */
  volume: number;
  /** The highest point of the open top, an upper bound. */
  top: number;
  /** The lowest point of the underside. */
  bottom: number;
  /** The plan footprint including the width: start-left, end-left, end-right, start-right. */
  footprint: Vec[];
}

/** A model gutter as a plain-number spec. */
export const gutterSpec = (g: Gutter): GutterSpec => ({
  id: g.id,
  start: toVec(g.start),
  end: toVec(g.end),
  startBase: g.startBase,
  endBase: g.endBase,
  width: g.width,
  depth: g.depth,
  thickness: g.thickness,
});

/** A plain zero, never -0, so frames compare and serialise cleanly. */
const nz = (n: number): number => (n === 0 ? 0 : n);

/** The area of the U section: the outer rectangle less the open channel. */
export const gutterSectionArea = (g: Pick<GutterSpec, "width" | "depth" | "thickness">): number =>
  g.width * g.depth - (g.width - 2 * g.thickness) * (g.depth - g.thickness);

/** The gutter's plan run length: zero is a check error. */
export const gutterRun = (g: Pick<GutterSpec, "start" | "end">): number =>
  Math.hypot(g.end.x - g.start.x, g.end.y - g.start.y);

/** The gutter's highest point (an upper bound: the open top at the higher end). */
export const gutterTop = (g: Pick<GutterSpec, "startBase" | "endBase" | "depth">): number =>
  Math.max(g.startBase, g.endBase) + g.depth;

/** The gutter's lowest underside point. */
export const gutterBottom = (g: Pick<GutterSpec, "startBase" | "endBase">): number => Math.min(g.startBase, g.endBase);

/** The footprint from the run's left normal: start-left, end-left, end-right, start-right. */
const planFootprint = (g: Pick<GutterSpec, "start" | "end" | "width">, left: Vec): Vec[] => {
  const w = g.width / 2;
  return [
    v(g.start.x + left.x * w, g.start.y + left.y * w),
    v(g.end.x + left.x * w, g.end.y + left.y * w),
    v(g.end.x - left.x * w, g.end.y - left.y * w),
    v(g.start.x - left.x * w, g.start.y - left.y * w),
  ];
};

/**
 * The gutter's plan footprint including its width. Empty for a zero run (a check error), so the
 * viewer and the drawing frame an invalid model instead of throwing on it.
 */
export const gutterFootprint = (g: Pick<GutterSpec, "start" | "end" | "width">): Vec[] =>
  gutterRun(g) === 0 ? [] : planFootprint(g, perpLeft(unit(vsub(g.end, g.start))));

/** The U section, in the profile frame: x across the run, y up from the underside. */
const gutterOutline = (width: number, depth: number, thickness: number): Vec[] => {
  const w = width / 2;
  return [
    v(-w, 0),
    v(w, 0),
    v(w, depth),
    v(w - thickness, depth),
    v(w - thickness, thickness),
    v(-w + thickness, thickness),
    v(-w + thickness, depth),
    v(-w, depth),
  ];
};

export function gutterGeometry(g: GutterSpec): GutterGeometry {
  const run = gutterRun(g);
  if (run === 0) throw new Error(`${g.id}: zero-run gutter cannot be written to IFC`);
  const delta = vsub(g.end, g.start);
  const fall = g.startBase - g.endBase;
  const length = Math.hypot(run, fall);
  const along = unit(delta);
  const left = perpLeft(along);
  // The run's 3D direction (unit), and a profile frame square to it: X is horizontal across the
  // run, Y is up within the run's vertical plane, and X × Y is the run direction.
  const d = { x: (along.x * run) / length, y: (along.y * run) / length, z: -fall / length };
  const x = { x: nz(left.x), y: nz(left.y), z: 0 };
  const y = { x: nz(-d.z * along.x), y: nz(-d.z * along.y), z: nz(d.x * along.x + d.y * along.y) };
  const area = gutterSectionArea(g);
  return {
    solid: {
      id: g.id,
      origin: { x: g.start.x, y: g.start.y, z: g.startBase },
      x,
      y,
      z: { x: nz(d.x), y: nz(d.y), z: nz(d.z) },
      outline: gutterOutline(g.width, g.depth, g.thickness),
      depth: length,
    },
    run,
    fall,
    length,
    area,
    volume: area * length,
    top: gutterTop(g),
    bottom: gutterBottom(g),
    footprint: planFootprint(g, left),
  };
}
