/**
 * Derived chimney geometry. The model stores a plan run, a thickness across it, which side the body
 * sits on (the wall's `justification` convention), a bottom and top height, and optionally a cap and
 * pots; everything here follows. The checks, the IFC writer, the round-trip, the plan and the
 * framing all call these functions, so they agree on the stack's footprint and volume.
 *
 * The stack is a rectangular prism: the footprint (the run by `thickness`, on the justified side)
 * swept vertically from `bottom` to `top`. With a cap, the top `cap.thickness` of that height is a
 * slab standing `cap.projection` proud on every side, so the masonry's upper face is still at `top`.
 * Pots are plain cylinders, evenly spaced along the run and standing on the top face, each rising
 * `pots.height` above it.
 *
 * Lengths are plain float millimetres, heights relative to the storey floor. A zero plan run is a
 * model-check error; `chimneyGeometry` throws rather than invent a direction, while
 * `chimneyFootprint` returns an empty outline so an invalid model still frames.
 */
import type { Chimney } from "../schema/schema.js";
import type { PrismSolid } from "./prism.js";
import { toVec, v, type Vec } from "./vec.js";
import { faceOffsets, wallDirection, wallPoint, wallSegmentFootprint } from "./wall.js";

/** A cap's stored numbers as plain numbers. */
type CapSpec = { [K in keyof NonNullable<Chimney["cap"]>]: number };
/** A pots' stored numbers as plain numbers. */
type PotsSpec = { [K in keyof NonNullable<Chimney["pots"]>]: number };

/**
 * A chimney's stored numbers, with plain points and plain numbers for the lengths. The shape follows
 * the model's `Chimney`, and `chimneySpec` keys every length off it, so a renamed field is a compile
 * error there.
 */
export type ChimneySpec = {
  id: string;
  start: Vec;
  end: Vec;
  thickness: number;
  bottom: number;
  top: number;
  justification: Chimney["justification"];
  cap?: CapSpec | undefined;
  pots?: PotsSpec | undefined;
};

/** One part of the stack: its solid and the volume the model implies for it. */
export interface ChimneyPart {
  solid: PrismSolid;
  volume: number;
}

export interface ChimneyGeometry {
  /** The masonry below the cap (the whole stack when there is no cap). */
  body: ChimneyPart;
  /** The projecting cap, its upper face at `top`. */
  cap?: ChimneyPart;
  /** The pots: their centres in the stack's profile frame (X along the run, Y across), radius, height and total volume. */
  pots: { centres: Vec[]; radius: number; height: number; volume: number };
  /** Plan run length, mm. Zero is a model-check error. */
  run: number;
  /** Body height, mm: `top − bottom`, less the cap. */
  height: number;
  /** Body and cap and pots, mm³. */
  volume: number;
  /** The highest point, for framing: the pots' tops when there are pots, else `top`. */
  top: number;
  /** The lowest point, for framing. */
  bottom: number;
  /** The plan footprint of the masonry, anticlockwise: start-right, end-right, end-left, start-left. */
  footprint: Vec[];
  /** The widest plan outline, for framing: the cap's if it projects, else the footprint. */
  bounds: Vec[];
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
  ...(c.cap === undefined ? {} : { cap: { projection: c.cap.projection, thickness: c.cap.thickness } }),
  ...(c.pots === undefined ? {} : { pots: { count: c.pots.count, diameter: c.pots.diameter, height: c.pots.height } }),
});

/** The chimney's plan run length: zero is a check error. */
export const chimneyRun = (c: Pick<ChimneySpec, "start" | "end">): number =>
  Math.hypot(c.end.x - c.start.x, c.end.y - c.start.y);

/** The chimney's highest point, pots included. */
export const chimneyTop = (c: Pick<ChimneySpec, "top" | "bottom" | "pots">): number =>
  Math.max(c.top, c.bottom) + (c.pots?.height ?? 0);

/** The chimney's lowest point. */
export const chimneyBottom = (c: Pick<ChimneySpec, "top" | "bottom">): number => Math.min(c.top, c.bottom);

/**
 * The masonry's plan footprint. Empty for a zero run (a check error), so the viewer and the drawing
 * frame an invalid model instead of throwing on it.
 */
export const chimneyFootprint = (c: Pick<ChimneySpec, "start" | "end" | "thickness" | "justification">): Vec[] =>
  chimneyRun(c) === 0 ? [] : wallSegmentFootprint(c, 0, chimneyRun(c));

/**
 * The widest plan outline, for framing: the cap's, when one projects, else the footprint. Empty for
 * a zero run.
 */
export const chimneyBounds = (c: Pick<ChimneySpec, "start" | "end" | "thickness" | "justification" | "cap">): Vec[] => {
  const run = chimneyRun(c);
  if (run === 0) return [];
  const projection = c.cap?.projection ?? 0;
  if (projection === 0) return wallSegmentFootprint(c, 0, run);
  const { left, right } = faceOffsets(c);
  const lo = Math.min(left, right) - projection;
  const hi = Math.max(left, right) + projection;
  return [wallPoint(c, 0, lo), wallPoint(c, run, lo), wallPoint(c, run, hi), wallPoint(c, 0, hi)];
};

/** The cap's outline in the stack's profile frame: the body's, growing `projection` on every side. */
const capOutline = (c: ChimneySpec, run: number): Vec[] => {
  const { left, right } = faceOffsets(c);
  const p = c.cap?.projection ?? 0;
  const lo = Math.min(left, right) - p;
  const hi = Math.max(left, right) + p;
  return [v(-p, lo), v(run + p, lo), v(run + p, hi), v(-p, hi)];
};

/** A horizontal profile frame at the stack's start and `z`, X along the run, Y to its left, Z up. */
const frame = (c: ChimneySpec, z: number) => {
  const along = wallDirection(c);
  return {
    origin: { x: c.start.x, y: c.start.y, z },
    x: { x: along.x, y: along.y, z: 0 },
    y: { x: -along.y, y: along.x, z: 0 },
    z: { x: 0, y: 0, z: 1 },
  };
};

export function chimneyGeometry(c: ChimneySpec): ChimneyGeometry {
  const run = chimneyRun(c);
  if (run === 0) throw new Error(`${c.id}: zero-run chimney cannot be written to IFC`);
  const capThickness = c.cap?.thickness ?? 0;
  // The cap takes the top of the stack; the body stops under it.
  const height = c.top - c.bottom - capThickness;
  const { left, right } = faceOffsets(c);
  const body: ChimneyPart = {
    solid: {
      id: c.id,
      ...frame(c, c.bottom),
      outline: [v(0, right), v(run, right), v(run, left), v(0, left)],
      depth: height,
    },
    volume: run * c.thickness * height,
  };

  let cap: ChimneyPart | undefined;
  if (c.cap) {
    const projection = c.cap.projection;
    cap = {
      solid: {
        id: `${c.id}#cap`,
        ...frame(c, c.bottom + height),
        outline: capOutline(c, run),
        depth: capThickness,
      },
      volume: (run + 2 * projection) * (c.thickness + 2 * projection) * capThickness,
    };
  }

  const pots = c.pots;
  const radius = (pots?.diameter ?? 0) / 2;
  const potHeight = pots?.height ?? 0;
  const across = (left + right) / 2;
  const centres = pots ? Array.from({ length: pots.count }, (_, i) => v((run * (i + 0.5)) / pots.count, across)) : [];
  const potsVolume = pots ? pots.count * Math.PI * radius * radius * potHeight : 0;

  return {
    body,
    ...(cap === undefined ? {} : { cap }),
    pots: { centres, radius, height: potHeight, volume: potsVolume },
    run,
    height,
    volume: body.volume + (cap?.volume ?? 0) + potsVolume,
    top: chimneyTop(c),
    bottom: chimneyBottom(c),
    footprint: wallSegmentFootprint(c, 0, run),
    bounds: chimneyBounds(c),
  };
}
