/**
 * Derived chimney geometry. The model stores a plan run, a thickness across it, which side the body
 * sits on (the wall's `justification` convention) and a bottom and top height; everything here
 * follows. The checks, the IFC writer, the round-trip, the plan and the framing all call these
 * functions, so they agree on the stack's footprint and volume.
 *
 * The body is one rectangular prism: the footprint (the run by `thickness`, on the justified side)
 * swept vertically from `bottom` to `top`. Lengths are plain float millimetres, heights relative to
 * the storey floor. A zero plan run is a model-check error; `chimneyGeometry` throws rather than
 * invent a direction, while `chimneyFootprint` returns an empty outline so an invalid model still
 * frames.
 */
import type { Chimney } from "../schema/schema.js";
import type { PrismSolid } from "./prism.js";
import { toVec, v, type Vec } from "./vec.js";
import { faceOffsets, wallDirection, wallSegmentFootprint } from "./wall.js";

type ChimneyLengths = Pick<Chimney, "thickness" | "bottom" | "top">;

/**
 * A chimney's stored numbers, with plain points and plain numbers for the lengths. The lengths are
 * keyed from the model's `Chimney`, so a renamed or removed field is a compile error here.
 */
export type ChimneySpec = { id: string; start: Vec; end: Vec; justification: Chimney["justification"] } & {
  [K in keyof ChimneyLengths]: number;
};

export interface ChimneyGeometry {
  /** The derived prism: the footprint, swept up from `bottom`. */
  solid: PrismSolid;
  /** Plan run length, mm. Zero is a model-check error. */
  run: number;
  /** Body height, `top − bottom`, mm. */
  height: number;
  /** `run × thickness × height`, mm³. */
  volume: number;
  /** The highest point, for framing. */
  top: number;
  /** The lowest point, for framing. */
  bottom: number;
  /** The plan footprint, anticlockwise: start-right, end-right, end-left, start-left. */
  footprint: Vec[];
}

/** A model chimney as a plain-number spec. */
export const chimneySpec = (c: Chimney): ChimneySpec => ({
  id: c.id,
  start: toVec(c.start),
  end: toVec(c.end),
  thickness: c.thickness,
  bottom: c.bottom,
  top: c.top,
  justification: c.justification,
});

/** The chimney's plan run length: zero is a check error. */
export const chimneyRun = (c: Pick<ChimneySpec, "start" | "end">): number =>
  Math.hypot(c.end.x - c.start.x, c.end.y - c.start.y);

/** The chimney's highest point. */
export const chimneyTop = (c: Pick<ChimneySpec, "top" | "bottom">): number => Math.max(c.top, c.bottom);

/** The chimney's lowest point. */
export const chimneyBottom = (c: Pick<ChimneySpec, "top" | "bottom">): number => Math.min(c.top, c.bottom);

/**
 * The chimney's plan footprint. Empty for a zero run (a check error), so the viewer and the drawing
 * frame an invalid model instead of throwing on it.
 */
export const chimneyFootprint = (c: Pick<ChimneySpec, "start" | "end" | "thickness" | "justification">): Vec[] =>
  chimneyRun(c) === 0 ? [] : wallSegmentFootprint(c, 0, chimneyRun(c));

export function chimneyGeometry(c: ChimneySpec): ChimneyGeometry {
  const run = chimneyRun(c);
  if (run === 0) throw new Error(`${c.id}: zero-run chimney cannot be written to IFC`);
  const height = c.top - c.bottom;
  const along = wallDirection(c);
  const { left, right } = faceOffsets(c);
  // The profile plane is horizontal: X runs along the run and Y to its left, so X × Y is up. The
  // outline spans the body's two faces across the run, and the prism rises from `bottom`.
  return {
    solid: {
      id: c.id,
      origin: { x: c.start.x, y: c.start.y, z: c.bottom },
      x: { x: along.x, y: along.y, z: 0 },
      y: { x: -along.y, y: along.x, z: 0 },
      z: { x: 0, y: 0, z: 1 },
      outline: [v(0, right), v(run, right), v(run, left), v(0, left)],
      depth: height,
    },
    run,
    height,
    volume: run * c.thickness * height,
    top: chimneyTop(c),
    bottom: chimneyBottom(c),
    footprint: wallSegmentFootprint(c, 0, run),
  };
}
