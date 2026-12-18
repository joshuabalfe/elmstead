/**
 * The part of a changed element that changed: the plan region its revision covers that its base did not
 * (gained) and the region its base covered that the revision does not (lost), for the elements whose only
 * change is their footprint or outline. The viewer draws just these in Diff mode. Pure, so the CLI and
 * the viewer share it. `diffModels` and its lists are untouched.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import { wallLength, wallSegmentFootprint } from "../geometry/wall.js";
import { idNodes, type IdNode } from "../schema/ids.js";
import type { BuildingModel, Point } from "../schema/schema.js";

/** A polygon in plan mm: its outer ring first, then any holes. No ring repeats its first point. */
export type Region = Point[][];

export interface ElementParts {
  gained: Region[];
  lost: Region[];
}

/** Each element's parts by id, in the revision's model order. An element with no parts is not listed. */
export type Parts = Record<string, ElementParts>;

/** A comparable element: its footprint ring in plan mm, and the rest of its JSON, which must be equal. */
interface Footprint {
  ring: { x: number; y: number }[];
  rest: string;
}

const without = (o: object, keys: string[]): string =>
  JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))));

/** The footprint of a node the diff can place in plan, or undefined for any other. */
function footprints(n: IdNode): Map<string, Footprint> {
  const out = new Map<string, Footprint>();
  switch (n.kind) {
    case "wall": {
      const w = n.element;
      if (wallLength(w) > 0)
        out.set(w.id, { ring: wallSegmentFootprint(w, 0, wallLength(w)), rest: without(w, ["start", "end"]) });
      break;
    }
    case "slab":
    case "room":
      out.set(n.element.id, { ring: n.element.outline, rest: without(n.element, ["outline"]) });
      break;
    case "roof":
      for (const p of n.element.planes) out.set(p.id, { ring: p.outline, rest: without(p, ["outline"]) });
      break;
  }
  return out;
}

function allFootprints(model: BuildingModel): Map<string, Footprint> {
  const out = new Map<string, Footprint>();
  for (const n of idNodes(model)) for (const [id, f] of footprints(n)) if (!out.has(id)) out.set(id, f);
  return out;
}

const toPolygon = (ring: { x: number; y: number }[]): Polygon => [ring.map((p): [number, number] => [p.x, p.y])];
const toRegions = (m: MultiPolygon): Region[] =>
  m.map((poly) => poly.map((r) => r.slice(0, -1).map(([x, y]) => ({ x, y }) as Point)));

/**
 * The parts of every changed wall, slab, room and roof plane whose only change is its footprint: its
 * start and end for a wall, its outline otherwise. An element changed in any other field, or whose
 * footprint is the same, has none and is drawn whole. Roof planes are compared by plane id within a
 * changed roof, so an unchanged plane has none.
 */
export function changedParts(base: BuildingModel, revision: BuildingModel): Parts {
  const before = allFootprints(base);
  const out: Parts = {};
  for (const [id, now] of allFootprints(revision)) {
    const was = before.get(id);
    if (!was || was.rest !== now.rest) continue;
    const gained = toRegions(polygonClipping.difference(toPolygon(now.ring), toPolygon(was.ring)));
    const lost = toRegions(polygonClipping.difference(toPolygon(was.ring), toPolygon(now.ring)));
    if (gained.length || lost.length) out[id] = { gained, lost };
  }
  return out;
}
