import { COVERING_THICKNESS, type Recess, type Wall, type WallOpening } from "../schema/schema.js";
import { openingExtent } from "./opening.js";
import { area } from "./polygon.js";
import { v, type Vec } from "./vec.js";
import { faceOffsets, wallSideProfile } from "./wall.js";

/**
 * A wall's covering: a finish lying outside one face (the schema's `covering`), as thick as it says,
 * and open wherever an opening or a recess reaches that face. The IFC writer, the round-trip check
 * and the checks take its shape from here.
 */

/** The covering's thickness in mm: the wall's own, or the default. */
export const coveringThickness = (w: Wall): number => w.covering?.thickness ?? COVERING_THICKNESS;

/** Where the covering's body sits across the wall: from `from` to `to`, positive to the left of the start→end line. */
export function coveringSpan(w: Wall): { from: number; to: number } {
  const { left, right } = faceOffsets(w);
  const t = coveringThickness(w);
  return w.covering?.face === "right" ? { from: right - t, to: right } : { from: left, to: left + t };
}

/** A rectangle cut out of the covering's face, in (along, up) mm. */
interface Cut {
  from: number;
  to: number;
  bottom: number;
  top: number;
}

/** The cuts the wall's openings and its recesses on the covered face make in the covering. */
function cuts(w: Wall, openings: readonly WallOpening[], recesses: readonly Recess[]): Cut[] {
  const face = w.covering!.face;
  const out: Cut[] = [];
  for (const o of openings) {
    const [from, to] = openingExtent(w, o, face);
    out.push({ from, to, bottom: o.sillHeight, top: o.sillHeight + o.height });
  }
  for (const r of recesses) {
    if (r.face !== face) continue;
    out.push({
      from: r.offsetAlongWall,
      to: r.offsetAlongWall + r.width,
      bottom: r.sillHeight,
      top: r.sillHeight + r.height,
    });
  }
  return out;
}

/**
 * The covering's face as an outline with holes, in (along, up): the wall's side elevation, notched
 * from below where a door or doorway reaches the floor and with a hole for every other opening.
 */
export function coveringProfile(
  w: Wall,
  openings: readonly WallOpening[],
  recesses: readonly Recess[],
): { outer: Vec[]; holes: Vec[][] } {
  const side = wallSideProfile(w);
  const [start, end, ...top] = side as [Vec, Vec, ...Vec[]];
  const all = cuts(w, openings, recesses).sort((a, b) => a.from - b.from);
  const notches = all.filter((c) => c.bottom <= 0);
  const holes = all
    .filter((c) => c.bottom > 0)
    .map((c) => [v(c.from, c.bottom), v(c.to, c.bottom), v(c.to, c.top), v(c.from, c.top)]);
  const base: Vec[] = [start];
  for (const n of notches) base.push(v(n.from, 0), v(n.from, n.top), v(n.to, n.top), v(n.to, 0));
  base.push(end);
  return { outer: [...base, ...top], holes };
}

/** The covering's face area in mm²: the outline's, less its holes. */
export function coveringArea(w: Wall, openings: readonly WallOpening[], recesses: readonly Recess[]): number {
  const { outer, holes } = coveringProfile(w, openings, recesses);
  return area(outer) - holes.reduce((sum, h) => sum + area(h), 0);
}

/** The covering's volume in mm³. */
export const coveringVolume = (w: Wall, openings: readonly WallOpening[], recesses: readonly Recess[]): number =>
  coveringArea(w, openings, recesses) * coveringThickness(w);
