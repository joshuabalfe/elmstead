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
import { hostId, hostOf } from "./hosts.js";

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
  /** The kind and storey the footprint is on, so a replacement is matched only with its like. */
  where: string;
}

const without = (o: object, keys: string[]): string =>
  JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))));

/** The footprint of a node the diff can place in plan, or undefined for any other. */
function footprints(n: IdNode): Map<string, Footprint> {
  const out = new Map<string, Footprint>();
  const where = "storey" in n ? n.storey : "";
  switch (n.kind) {
    case "wall": {
      const w = n.element;
      if (wallLength(w) > 0)
        out.set(w.id, {
          ring: wallSegmentFootprint(w, 0, wallLength(w)),
          rest: without(w, ["start", "end"]),
          where: `wall ${where}`,
        });
      break;
    }
    case "slab":
    case "room":
      out.set(n.element.id, {
        ring: n.element.outline,
        rest: without(n.element, ["outline"]),
        where: `${n.kind} ${where}`,
      });
      break;
    case "roof":
      for (const p of n.element.planes)
        out.set(p.id, { ring: p.outline, rest: without(p, ["outline"]), where: `plane ${where}` });
      break;
  }
  return out;
}

/**
 * The ids of the hosts (in either model) with an element in their body (a recess in a wall) that was added,
 * removed or changed: by the host's own id, a wall's or a roof plane's, as the footprints are keyed.
 */
function hostsWithBodyChanges(base: BuildingModel, revision: BuildingModel): Set<string> {
  const inBodies = (m: BuildingModel) =>
    new Map(
      idNodes(m).flatMap((n) => {
        const host = hostOf(n);
        return host?.part === "body"
          ? [[n.element.id, { json: JSON.stringify(n.element), host: hostId(host) }] as const]
          : [];
      }),
    );
  const [was, now] = [inBodies(base), inBodies(revision)];
  const out = new Set<string>();
  for (const id of new Set([...was.keys(), ...now.keys()])) {
    const [a, b] = [was.get(id), now.get(id)];
    if (a?.json === b?.json) continue;
    if (a) out.add(a.host);
    if (b) out.add(b.host);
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
  const after = allFootprints(revision);
  const bodyChanged = hostsWithBodyChanges(base, revision);
  const out: Parts = {};
  for (const [id, now] of after) {
    const was = before.get(id);
    // Moved to another storey, or an element in its body (a recess) changed, which only its body can show: drawn whole.
    if (!was || was.rest !== now.rest || was.where !== now.where || bodyChanged.has(id)) continue;
    const gained = polygonClipping.difference(toPolygon(now.ring), toPolygon(was.ring));
    const lost = polygonClipping.difference(toPolygon(was.ring), toPolygon(now.ring));
    if (!gained.length && !lost.length) continue;
    // What a different element of the same kind and storey covers in the other model was not lost or
    // gained but handed over (a wall split in two, a floor that grew into its neighbour): that element
    // carries the colour, and the two would draw one over the other.
    const minus = (m: MultiPolygon, others: Map<string, Footprint>): Region[] => {
      const covers = [...others]
        .filter(([i, o]) => i !== id && o.where === now.where)
        .map(([, o]) => toPolygon(o.ring));
      return toRegions(covers.length && m.length ? polygonClipping.difference(m, ...covers) : m);
    };
    out[id] = { gained: minus(gained, before), lost: minus(lost, after) };
  }
  return out;
}
