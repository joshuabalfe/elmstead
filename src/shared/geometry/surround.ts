/**
 * Derived surround geometry. The model stores the inner rectangle a proud band frames on one face
 * of a wall, the band's width and how far it stands proud; everything here follows. The checks, the
 * IFC writer, the round-trip, the framing and the plan all call these functions, so they agree on
 * the band's shape and volume.
 *
 * Lengths are in the wall's frame: `along` from the wall's start, `across` from the wall line
 * (positive to the left, as `wallPoint` takes), heights relative to the storey floor. The band
 * embeds `SURROUND_EMBED` into the wall so no face is coincident with the wall's and z-fights; the
 * volume counts the embedded strip. The boxes do not overlap: the jambs stop at the head's
 * underside and the head (and a bottom band, when the inner rectangle starts above the floor) spans
 * the outer run, so the corner squares belong to the head once and the volume is a plain sum.
 */
import type { Surround, Wall } from "../schema/schema.js";
import { faceOffsets, wallPoint } from "./wall.js";
import type { Vec } from "./vec.js";

/** How far (mm) the band runs into the wall, so it sits in it rather than against it. */
export const SURROUND_EMBED = 20;

export interface SurroundBox {
  /** Along the wall, from its start. */
  along: [number, number];
  /** Across the wall line, left positive: the embedded back to the proud front. */
  across: [number, number];
  /** The box's bottom and top, relative to the storey floor. */
  up: [number, number];
}

export interface SurroundGeometry {
  /** The face the band stands on. */
  side: "left" | "right";
  /** Two jambs, the head, and a bottom band only when the inner rectangle starts above the floor. */
  boxes: SurroundBox[];
  /** The band's outer rectangle in plan mm, for the sheet and the storey's footprint. */
  footprint: Vec[];
  /** The head's top, relative to the storey floor. */
  top: number;
  /** The bottom band's underside, or the inner rectangle's bottom when there is none. */
  bottom: number;
  /** The sum of the boxes' volumes, mm³. */
  volume: number;
}

/** The face's offset from the wall line, and the sign pointing out from it. */
function faceOf(w: Wall, side: "left" | "right"): { face: number; out: number } {
  const { left, right } = faceOffsets(w);
  return side === "left" ? { face: left, out: 1 } : { face: right, out: -1 };
}

/** The band's boxes, outer footprint, heights and volume in the wall's frame. */
export function surroundGeometry(w: Wall, s: Surround): SurroundGeometry {
  const { face, out } = faceOf(w, s.face);
  const back = face - out * SURROUND_EMBED;
  const front = face + out * s.proud;
  const across: [number, number] = [Math.min(back, front), Math.max(back, front)];
  const x0 = s.offsetAlongWall - s.bandWidth;
  const x1 = s.offsetAlongWall + s.width + s.bandWidth;
  const sill = s.sillHeight;
  const head = sill + s.height;
  const boxes: SurroundBox[] = [
    { along: [x0, s.offsetAlongWall], across, up: [sill, head] },
    { along: [s.offsetAlongWall + s.width, x1], across, up: [sill, head] },
    { along: [x0, x1], across, up: [head, head + s.bandWidth] },
  ];
  if (sill > 0) boxes.push({ along: [x0, x1], across, up: [sill - s.bandWidth, sill] });
  const depth = s.proud + SURROUND_EMBED;
  const volume = boxes.reduce((sum, b) => sum + (b.along[1] - b.along[0]) * (b.up[1] - b.up[0]) * depth, 0);
  const footprint = [wallPoint(w, x0, back), wallPoint(w, x1, back), wallPoint(w, x1, front), wallPoint(w, x0, front)];
  return {
    side: s.face,
    boxes,
    footprint,
    top: head + s.bandWidth,
    bottom: sill > 0 ? sill - s.bandWidth : sill,
    volume,
  };
}

/** The band's outer plan rectangle, for the plan sheet and the storey's footprint. */
export const surroundFootprint = (w: Wall, s: Surround): Vec[] => surroundGeometry(w, s).footprint;
/** The head's top, relative to the storey floor. */
export const surroundTop = (s: Surround): number => s.sillHeight + s.height + s.bandWidth;
/** The bottom band's underside, or the inner rectangle's bottom when there is none. */
export const surroundBottom = (s: Surround): number => (s.sillHeight > 0 ? s.sillHeight - s.bandWidth : s.sillHeight);
