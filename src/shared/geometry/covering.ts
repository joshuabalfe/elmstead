import { COVERING_THICKNESS, type Recess, type Slab, type Wall, type WallOpening } from "../schema/schema.js";
import { archGeometry, archHeadBandOutline, archOpeningOutline, outlineArea, type ArchGeometry } from "./arch.js";
import { openingExtent } from "./opening.js";
import { area, convexOverlap } from "./polygon.js";
import { dot, perpLeft, toVec, v, vsub, type Vec } from "./vec.js";
import {
  faceOffsets,
  wallDirection,
  wallLength,
  wallPoint,
  wallSegmentFootprint,
  wallSideProfile,
  wallTopAt,
} from "./wall.js";

/**
 * A wall's covering: a finish lying outside one face (the schema's `covering`), as thick as it says,
 * and open wherever an opening or a recess reaches that face. The IFC writer, the round-trip check
 * and the checks take its shape from here.
 */

/** What follows a wall's id in the Tag of its covering, so the IFC, the round trip and the viewer name it the same way. */
export const COVERING_TAG_SUFFIX = "#covering";

/** The Tag of a wall's covering. */
export const coveringTag = (wallId: string): string => `${wallId}${COVERING_TAG_SUFFIX}`;

/** The element an item's Tag names: a covering's Tag names its wall, any other Tag itself. */
export const ownerOfTag = <T extends string | undefined>(tag: T): T =>
  (typeof tag === "string" && tag.endsWith(COVERING_TAG_SUFFIX) ? tag.slice(0, -COVERING_TAG_SUFFIX.length) : tag) as T;

/** The covering's thickness in mm: the wall's own, or the default. */
export const coveringThickness = (w: Wall): number => w.covering?.thickness ?? COVERING_THICKNESS;

/** Where the covering's body sits across the wall: from `from` to `to`, positive to the left of the start→end line. */
export function coveringSpan(w: Wall): { from: number; to: number } {
  const { left, right } = faceOffsets(w);
  const t = coveringThickness(w);
  return w.covering?.face === "right" ? { from: right - t, to: right } : { from: left, to: left + t };
}

/**
 * How far a covering runs down below its wall's base: the thickness of the floor slab under the
 * storey, whose edge would otherwise show as a band between the covering above and the one below.
 */
export const coveringDrop = (slabs: readonly Slab[]): number =>
  Math.max(0, ...slabs.filter((s) => (s.material ?? "concrete") === "concrete").map((s) => s.thickness));

/** A rectangle cut out of the covering's face, in (along, up) mm; an arched opening carries its arc. */
interface Cut {
  from: number;
  to: number;
  bottom: number;
  top: number;
  /** The arched head, when the opening is an arched window: the hole's top follows it, not `top`. */
  arch?: ArchGeometry;
}

/** The cuts the wall's openings and its recesses on the covered face make in the covering. */
function cuts(w: Wall, openings: readonly WallOpening[], recesses: readonly Recess[]): Cut[] {
  const face = w.covering!.face;
  const out: Cut[] = [];
  for (const o of openings) {
    const [from, to] = openingExtent(w, o, face);
    out.push({
      from,
      to,
      bottom: o.sillHeight,
      top: o.sillHeight + o.height,
      ...(o.kind === "window" && o.arch ? { arch: archGeometry(o.width, o.height, o.arch.rise) } : {}),
    });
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
  drop = 0,
): { outer: Vec[]; holes: Vec[][] } {
  const side = wallSideProfile(w);
  const [first, last, ...top] = side as [Vec, Vec, ...Vec[]];
  const start = v(first.x, -drop);
  const end = v(last.x, -drop);
  const all = cuts(w, openings, recesses).sort((a, b) => a.from - b.from);
  // A cut that reaches the covering's base is a notch in it; any other is a hole.
  const notches = all.filter((c) => c.bottom <= -drop);
  const holes = all
    .filter((c) => c.bottom > -drop)
    .map((c) =>
      c.arch
        ? archOpeningOutline(c.arch).map((p) => v(c.from + p.x, c.bottom + p.y))
        : [v(c.from, c.bottom), v(c.to, c.bottom), v(c.to, c.top), v(c.from, c.top)],
    );
  const base: Vec[] = [start];
  for (const n of notches) base.push(v(n.from, -drop), v(n.from, n.top), v(n.to, n.top), v(n.to, -drop));
  base.push(end);
  return { outer: [...base, ...top], holes };
}

/** The covering's face area in mm²: the outline's, less its holes. */
export function coveringArea(w: Wall, openings: readonly WallOpening[], recesses: readonly Recess[], drop = 0): number {
  const { outer, holes } = coveringProfile(w, openings, recesses, drop);
  return area(outer) - holes.reduce((sum, h) => sum + area(h), 0);
}

/** A box in wall coordinates: along the wall, across it (positive to the left) and up, each as [from, to] in mm. */
export interface CoveringBox {
  along: [number, number];
  across: [number, number];
  up: [number, number];
}

const boxVolume = (b: CoveringBox): number =>
  (b.along[1] - b.along[0]) * (b.across[1] - b.across[0]) * (b.up[1] - b.up[0]);

/** The longest an end face is carried over by a covering, mm. */
const MAX_FLUSH_REACH = 800;
/** Below this sine of the angle between two walls, they count as parallel. */
const PARALLEL_TOLERANCE = 1e-6;

/**
 * How far wall `o` reaches beyond wall `w`'s end, along `w`, when `o`'s end face lies in the plane of
 * `w`'s covered face (`plane`, an offset across `w`): the stretch of the facade `o` shows. 0 if it
 * does not reach that plane, or if `o` runs parallel to `w`: then it is a side face of `o` that lies
 * in the plane, a bare wall carrying the facade on in line, not an end face to carry the covering over.
 */
function flushReach(w: Wall, o: Wall, plane: number, end: 0 | 1): number {
  const dir = wallDirection(w);
  const left = perpLeft(dir);
  if (Math.abs(dot(wallDirection(o), left)) < PARALLEL_TOLERANCE) return 0;
  const start = toVec(w.start);
  const points = wallSegmentFootprint(o, 0, wallLength(o)).map((p) => {
    const d = vsub(p, start);
    return { along: dot(d, dir), across: dot(d, left) };
  });
  const across = points.map((p) => p.across);
  const reachesPlane = Math.min(...across) <= plane + 1 && Math.max(...across) >= plane - 1;
  const onPlane = points.some((p) => Math.abs(p.across - plane) <= 1);
  if (!reachesPlane || !onPlane) return 0;
  const length = wallLength(w);
  const alongs = points.filter((p) => Math.abs(p.across - plane) <= 1).map((p) => p.along);
  const reach = end === 0 ? -Math.min(...alongs) : Math.max(...alongs) - length;
  return Math.min(Math.max(0, reach), MAX_FLUSH_REACH);
}

/** How far a window or door return runs into the opening from the covered face, as far as the frame's edge: a little short of mid-wall. */
export const returnDepth = (w: Wall): number => Math.max(20, w.thickness / 2 - 40);

/**
 * The plan footprint of `o`'s covering where it carries over `target`'s end face when that face is
 * flush with `o`'s covered face plane, one per end of `o` that reaches it.
 */
function carriedOverPlans(o: Wall, target: Wall): Vec[][] {
  if (!o.covering) return [];
  const length = wallLength(o);
  const { left, right } = faceOffsets(o);
  const plane = o.covering.face === "right" ? right : left;
  const t = coveringThickness(o);
  const across: [number, number] = o.covering.face === "right" ? [right - t, right] : [left, left + t];
  const plans: Vec[][] = [];
  for (const end of [0, 1] as const) {
    const reach = flushReach(o, target, plane, end);
    if (reach <= 1) continue;
    const along: [number, number] = end === 0 ? [-reach, 0] : [length, length + reach];
    plans.push([
      wallPoint(o, along[0], across[0]),
      wallPoint(o, along[1], across[0]),
      wallPoint(o, along[1], across[1]),
      wallPoint(o, along[0], across[1]),
    ]);
  }
  return plans;
}

/**
 * The covering's pieces beyond its face. Returns line the opening's jambs, head and sill from the
 * covered face inward, as thick as the covering (a splayed opening on the covered face has none: its
 * jambs slant). A wrap covers the end face of a wall that ends free at a corner, as thick as the
 * covering, so the corner is not left bare; it is left out where another wall of the storey stands.
 * Where the end meets a bare wall whose end face is flush with the covered face, the covering runs on
 * across that face, unless a third wall stands in front of it.
 */
export function coveringBoxes(
  w: Wall,
  openings: readonly WallOpening[],
  others: readonly Wall[] = [],
  drop = 0,
): CoveringBox[] {
  const cover = w.covering!;
  const t = coveringThickness(w);
  const { left, right } = faceOffsets(w);
  const d = returnDepth(w);
  const across: [number, number] = cover.face === "right" ? [right, right + d] : [left - d, left];
  const boxes: CoveringBox[] = [];
  for (const o of openings) {
    if (o.kind === "window" && o.reveal !== undefined && o.reveal.face === cover.face) continue;
    const [from, to] = openingExtent(w, o, cover.face);
    const bottom = o.sillHeight;
    const top = o.sillHeight + o.height;
    const arched = o.kind === "window" && o.arch !== undefined;
    // An arched head's jambs rise only to the springing; the curved head return lines the arc above.
    const jambTop = o.kind === "window" && o.arch ? top - o.arch.rise : top;
    boxes.push({ along: [from, from + t], across, up: [bottom, jambTop] });
    boxes.push({ along: [to - t, to], across, up: [bottom, jambTop] });
    if (!arched) boxes.push({ along: [from + t, to - t], across, up: [top - t, top] });
    if (bottom > 0) boxes.push({ along: [from + t, to - t], across, up: [bottom, bottom + t] });
  }
  const length = wallLength(w);
  const wrapAcross: [number, number] = cover.face === "right" ? [right - t, left] : [right, left + t];
  for (const end of [0, 1] as const) {
    const height = wallTopAt(w, end === 0 ? 0 : length);
    if (height <= 0) continue;
    const along: [number, number] = end === 0 ? [-t, 0] : [length, length + t];
    const plan = [
      wallPoint(w, along[0], wrapAcross[0]),
      wallPoint(w, along[1], wrapAcross[0]),
      wallPoint(w, along[1], wrapAcross[1]),
      wallPoint(w, along[0], wrapAcross[1]),
    ];
    const blocking = others.filter(
      (o) => o.id !== w.id && convexOverlap(plan, wallSegmentFootprint(o, 0, wallLength(o))),
    );
    if (!blocking.length) {
      // Another covered wall's face plane may already own this end face: it carries its covering
      // over the face, in front of this wall's edge, so this covering must not wrap over it too.
      const coveredByOther = others.some(
        (o) => o.id !== w.id && carriedOverPlans(o, w).some((p) => convexOverlap(plan, p)),
      );
      if (!coveredByOther) boxes.push({ along, across: wrapAcross, up: [-drop, height] });
      continue;
    }
    // The end meets another wall. If that wall's end face is flush with the covered face, the facade
    // runs on across it: carry the covering over that face, as far as the wall reaches.
    const plane = cover.face === "right" ? right : left;
    // A covered wall may still have its end face carried over: the wall whose covered face lies in
    // that plane owns the corner return, not the other wall's end wrap.
    const reach = Math.max(0, ...blocking.map((o) => flushReach(w, o, plane, end)));
    if (reach <= 1) continue;
    const carried: CoveringBox = {
      along: end === 0 ? [-reach, 0] : [length, length + reach],
      across: cover.face === "right" ? [right - t, right] : [left, left + t],
      up: [-drop, height],
    };
    // A wall standing in front of that end face hides it, so there is no facade to carry on across;
    // the strip would only sit inside that wall.
    const strip = [
      wallPoint(w, carried.along[0], carried.across[0]),
      wallPoint(w, carried.along[1], carried.across[0]),
      wallPoint(w, carried.along[1], carried.across[1]),
      wallPoint(w, carried.along[0], carried.across[1]),
    ];
    const hidden = others.some(
      (o) => o.id !== w.id && convexOverlap(strip, wallSegmentFootprint(o, 0, wallLength(o)), 1),
    );
    if (!hidden) boxes.push(carried);
  }
  return boxes;
}

/** An arched opening's curved head return: its elevation outline (along, up) and the depth it runs across. */
export interface CoveringArchHead {
  outline: Vec[];
  across: [number, number];
}

/**
 * The curved head returns of a covered wall's arched openings: the band of covering thickness under the
 * arc, between the jambs, lining the head reveal along the curve. The straight head box in coveringBoxes
 * is left out for an arched opening; this replaces it.
 */
export function coveringArchHeads(w: Wall, openings: readonly WallOpening[], drop = 0): CoveringArchHead[] {
  const cover = w.covering!;
  const t = coveringThickness(w);
  const { left, right } = faceOffsets(w);
  const d = returnDepth(w);
  const across: [number, number] = cover.face === "right" ? [right, right + d] : [left - d, left];
  const out: CoveringArchHead[] = [];
  for (const o of openings) {
    if (o.kind !== "window" || !o.arch || o.sillHeight <= -drop) continue;
    const [from] = openingExtent(w, o, cover.face);
    const a = archGeometry(o.width, o.height, o.arch.rise);
    const outline = archHeadBandOutline(a, t, o.width - t, t).map((p) => v(from + p.x, o.sillHeight + p.y));
    out.push({ outline, across });
  }
  return out;
}

/** The covering's volume in mm³: its face and its returns and wraps. */
export const coveringVolume = (
  w: Wall,
  openings: readonly WallOpening[],
  recesses: readonly Recess[],
  others: readonly Wall[] = [],
  drop = 0,
): number =>
  coveringArea(w, openings, recesses, drop) * coveringThickness(w) +
  coveringBoxes(w, openings, others, drop).reduce((sum, b) => sum + boxVolume(b), 0) +
  coveringArchHeads(w, openings, drop).reduce(
    (sum, h) => sum + outlineArea(h.outline) * (h.across[1] - h.across[0]),
    0,
  );
