/**
 * Derived canopy geometry. The model stores a board on one face of a wall — its run, underside,
 * projection and depth — and optionally two console corbels; everything here follows. The checks,
 * the IFC writer, the round-trip, the framing and the plan all call these functions, so they agree
 * on the hood's shape and volume.
 *
 * Lengths are in the wall's frame: `along` from the wall's start, `across` from the wall line
 * (positive to the left, as `wallPoint` takes), heights relative to the storey floor. The board and
 * the corbels embed `CANOPY_EMBED` into the wall so no face is coincident with the wall's and
 * z-fights; the volume counts the embedded strip. A console's side elevation is a vertical back
 * against the wall, a horizontal top under the board, a vertical front half the drop, and a
 * straight chamfer back to the wall at the bottom.
 */
import type { Canopy, Wall } from "../schema/schema.js";
import { faceOffsets, wallPoint } from "./wall.js";
import type { Vec } from "./vec.js";

/** How far (mm) the board and the corbels run into the wall, so they sit in it rather than against it. */
export const CANOPY_EMBED = 20;

/** A console's vertical front, as a fraction of its drop; the rest is the chamfer. */
const FRONT_FRACTION = 0.5;

export interface CanopyBoard {
  /** Along the wall, from its start. */
  along: [number, number];
  /** Across the wall line, left positive: the embedded back to the projecting front. */
  across: [number, number];
  /** The underside, relative to the storey floor. */
  bottom: number;
  /** The top, `bottom + depth`. */
  top: number;
}

export interface CanopyCorbel {
  /** Along the wall, from its start. */
  along: [number, number];
  /** The side elevation in (across, up), closed: back, top, front, chamfer. */
  profile: Vec[];
  /** Its area, mm². */
  area: number;
}

export interface CanopyGeometry {
  /** The face the hood stands on. */
  side: "left" | "right";
  board: CanopyBoard;
  /** Two consoles, one inset from each end, or none. */
  corbels: CanopyCorbel[];
  /** The board's plan rectangle (the corbels lie within it), in plan mm. */
  footprint: Vec[];
  /** The board's top, relative to the storey floor. */
  top: number;
  /** The lowest point: a corbel's underside, or the board's underside without corbels. */
  bottom: number;
  /** The board box plus the two console prisms, mm³. */
  volume: number;
}

/** The face's offset from the wall line, and the sign pointing out from it. */
function faceOf(w: Wall, side: "left" | "right"): { face: number; out: number } {
  const { left, right } = faceOffsets(w);
  return side === "left" ? { face: left, out: 1 } : { face: right, out: -1 };
}

/** A console's side elevation area: the full rectangle less the chamfer's triangle. */
const corbelArea = (projection: number, drop: number): number =>
  (projection + CANOPY_EMBED) * drop * (1 - FRONT_FRACTION / 2);

/** The hood's derived geometry in the wall's frame, with its plan footprint and volume. */
export function canopyGeometry(w: Wall, c: Canopy): CanopyGeometry {
  const { face, out } = faceOf(w, c.face);
  const back = face - out * CANOPY_EMBED;
  const front = face + out * c.projection;
  const x0 = c.offsetAlongWall;
  const x1 = c.offsetAlongWall + c.width;
  const top = c.bottom + c.depth;
  const board: CanopyBoard = {
    along: [x0, x1],
    across: [Math.min(back, front), Math.max(back, front)],
    bottom: c.bottom,
    top,
  };
  const corbels: CanopyCorbel[] = [];
  if (c.corbels) {
    const { width, drop, projection, inset } = c.corbels;
    const outC = face + out * projection;
    const frontBottom = c.bottom - drop * FRONT_FRACTION;
    for (const cx0 of [x0 + inset, x1 - inset - width]) {
      corbels.push({
        along: [cx0, cx0 + width],
        profile: [
          { x: back, y: c.bottom - drop },
          { x: back, y: c.bottom },
          { x: outC, y: c.bottom },
          { x: outC, y: frontBottom },
        ],
        area: corbelArea(projection, drop),
      });
    }
  }
  const footprint = [wallPoint(w, x0, back), wallPoint(w, x1, back), wallPoint(w, x1, front), wallPoint(w, x0, front)];
  const volume =
    c.width * (c.projection + CANOPY_EMBED) * c.depth +
    (c.corbels ? 2 * corbelArea(c.corbels.projection, c.corbels.drop) * c.corbels.width : 0);
  return {
    side: c.face,
    board,
    corbels,
    footprint,
    top,
    bottom: c.corbels ? c.bottom - c.corbels.drop : c.bottom,
    volume,
  };
}

/** The board's plan rectangle, for the plan sheet and the storey's footprint. */
export const canopyFootprint = (w: Wall, c: Canopy): Vec[] => canopyGeometry(w, c).footprint;
/** The board's top, relative to the storey floor. */
export const canopyTop = (c: Canopy): number => c.bottom + c.depth;
/** The lowest point: a corbel's underside, or the board's underside without corbels. */
export const canopyBottom = (c: Canopy): number => (c.corbels ? c.bottom - c.corbels.drop : c.bottom);
