/**
 * Diff mode's colours and its plan drawing, apart from the viewer so they can be tested without a
 * browser. The scheme is GitHub's: a pale fill with a dark accent of the same hue, context plain.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import type { DiffStatus, ModelDiff } from "../../shared/diff/index.js";
import type { Overlay } from "../../shared/render/plan.js";
import type { Node } from "../../shared/render/svg.js";
import type { BuildingModel, Point, Storey } from "../../shared/schema/schema.js";

/**
 * Each status's colours: `fill` for an element, `accent` for its outline and plan wall pieces, and
 * `floor` for a slab or room fill in the plan drawing. A whole floor in an element's fill is far
 * more prominent than a window symbol in it, so floors take GitHub's subtler line-background tint,
 * as a diff line's background is subtler than its changed words.
 */
export const DIFF_COLOURS: Record<DiffStatus, { fill: string; accent: string; floor: string }> = {
  added: { fill: "#aceebb", accent: "#1a7f37", floor: "#e6ffec" },
  changed: { fill: "#fae17d", accent: "#9a6700", floor: "#fff8c5" },
  removed: { fill: "#ffcecb", accent: "#cf222e", floor: "#ffebe9" },
};

/** The planes of the roof with this id in a model; none when it has no such roof. */
const planesOf = (m: BuildingModel, roofId: string) =>
  m.storeys.flatMap((s) => s.roofs ?? []).find((r) => r.id === roofId)?.planes ?? [];

/** Each listed element's status, for the categories shown (the changes panel can hide each). */
export type StatusById = Map<string, DiffStatus>;

/**
 * Each listed element's status by id, which the viewer matches against IFC Tags. A roof is compared
 * as a whole, but its IfcRoof has no geometry, so with `models` given each of its planes takes the
 * roof's status too: the revision's planes for an added roof, the base's for a removed one (drawn as
 * ghosts), and for a changed roof only its added or changed planes, as its other planes are as they were. A plane a changed roof lost in the revision is removed, so it is drawn as a ghost
 * too, while the removed category is shown. A stair's segments have the same gap; giving them their
 * stair's status is a follow-up.
 */
export function statusById(
  diff: ModelDiff,
  shown: Record<DiffStatus, boolean> = { added: true, changed: true, removed: true },
  models?: { base: BuildingModel; revision: BuildingModel },
): StatusById {
  const out: StatusById = new Map();
  for (const status of ["added", "changed", "removed"] as const) {
    if (!shown[status]) continue;
    const from = status === "removed" ? models?.base : models?.revision;
    for (const e of diff[status]) {
      out.set(e.id, status);
      if (e.kind !== "roof" || !from) continue;
      const roof = from.storeys.flatMap((s) => s.roofs ?? []).find((r) => r.id === e.id);
      // A changed roof colours only the planes that differ from the base's: its other planes are as they were.
      const was = status === "changed" ? planesOf(models!.base, e.id) : undefined;
      for (const plane of roof?.planes ?? []) {
        const before = was?.find((p) => p.id === plane.id);
        if (!was || !before || JSON.stringify(before) !== JSON.stringify(plane)) out.set(plane.id, status);
      }
    }
  }
  // A changed roof's planes that only the base has: removed, drawn as ghosts.
  if (models && shown.removed)
    for (const e of diff.changed) {
      if (e.kind !== "roof") continue;
      const kept = new Set(planesOf(models.revision, e.id).map((p) => p.id));
      for (const plane of planesOf(models.base, e.id)) if (!kept.has(plane.id)) out.set(plane.id, "removed");
    }
  return out;
}

const idOf = (n: Node): string | undefined => (typeof n.attrs["data-id"] === "string" ? n.attrs["data-id"] : undefined);
const painted = (paint: unknown): boolean => paint !== undefined && paint !== "none";

/**
 * An element's drawing in its status's colours. Wall pieces take the accent, as plan walls are solid
 * poché and a pale wall would vanish against the floor. Window symbols and door gaps take the fill,
 * with their strokes in the accent.
 */
function paint(n: Node, status: DiffStatus): Node {
  const c = DIFF_COLOURS[status];
  if (n.tag === "g") return { ...n, children: n.children.map((k) => paint(k, status)) };
  if (n.tag === "polygon" || n.tag === "polyline") {
    const wall = n.attrs.class === "wall";
    return {
      ...n,
      attrs: {
        ...n.attrs,
        ...(painted(n.attrs.fill) ? { fill: wall ? c.accent : c.fill } : {}),
        ...(!wall && painted(n.attrs.stroke) ? { stroke: c.accent } : {}),
      },
    };
  }
  if (n.tag === "line") return { ...n, attrs: { ...n.attrs, stroke: c.accent } };
  return n;
}

/** The wall-top drawing with each added and changed wall, window symbol and door gap in its colours. */
export function recolourPlan(o: Overlay, status: StatusById): Overlay {
  const visit = (n: Node): Node => {
    const s = status.get(idOf(n) ?? "");
    if (s === "added" || s === "changed") return paint(n, s);
    return n.tag === "g" ? { ...n, children: n.children.map(visit) } : n;
  };
  return { ...o, nodes: o.nodes.map(visit) };
}

/**
 * The floor a revision built and the floor it took away on a storey: the union of its slab and room
 * outlines less the base's, and the other way round, in plan mm. Comparing the whole storey's floor
 * rather than each room means floor that only changes room, as in a knock-through, is no change.
 * Only each piece's outer ring is kept: the viewer's fills have no holes.
 */
export function floorChange(base: Storey, revision: Storey): { added: Point[][]; removed: Point[][] } {
  const floor = (s: Storey): Polygon[] =>
    [...s.slabs, ...s.rooms].map((e) => [e.outline.map((p): [number, number] => [p.x, p.y])]);
  const union = (ps: Polygon[]): MultiPolygon => (ps.length ? polygonClipping.union(ps[0]!, ...ps.slice(1)) : []);
  const [was, now] = [union(floor(base)), union(floor(revision))];
  const rings = (m: MultiPolygon): Point[][] =>
    m.map((poly) => poly[0]!.slice(0, -1).map(([x, y]) => ({ x, y }) as Point));
  return { added: rings(polygonClipping.difference(now, was)), removed: rings(polygonClipping.difference(was, now)) };
}

/** The floor tints' ids, which `floorPieces` gives each added and removed piece. */
export const floorPieceStatus = (id: string): DiffStatus | undefined =>
  id.startsWith("floor-added-") ? "added" : id.startsWith("floor-removed-") ? "removed" : undefined;

/** Each piece of a floor change as a room-shaped outline, to draw with the plan's floor drawing. */
export function floorPieces(change: {
  added: Point[][];
  removed: Point[][];
}): { id: string; name: string; outline: Point[] }[] {
  return (["added", "removed"] as const).flatMap((s) =>
    change[s].map((outline, i) => ({ id: `floor-${s}-${i}`, name: "", outline })),
  );
}

/** A drawing of floor pieces (see floorPieces) in their floor tint; null when there are none. */
export function diffFloor(o: Overlay): Overlay | null {
  const nodes = o.nodes.flatMap((n): Node[] => {
    const s = floorPieceStatus(idOf(n) ?? "");
    return n.tag === "polygon" && s ? [{ ...n, attrs: { ...n.attrs, fill: DIFF_COLOURS[s].floor } }] : [];
  });
  return nodes.length ? { ...o, nodes } : null;
}

/**
 * A changed room's or slab's outline colour: a bright yellow, as the dark amber accent all but
 * vanishes against the charcoal walls the outline runs along. An added one keeps its green accent.
 * Wide, as the walls drawn over it hide the half outside the room.
 */
export const CHANGED_OUTLINE = "#ffd33d";

/** The floor drawing's added and changed slabs and rooms as outlines (see CHANGED_OUTLINE); null when there are none. */
export function floorOutlines(o: Overlay, status: StatusById): Overlay | null {
  const nodes = o.nodes.flatMap((n): Node[] => {
    const s = status.get(idOf(n) ?? "");
    const stroke = s === "changed" ? CHANGED_OUTLINE : s === "added" ? DIFF_COLOURS.added.accent : undefined;
    return n.tag === "polygon" && stroke
      ? [{ ...n, attrs: { ...n.attrs, fill: "none", stroke, "stroke-width": 5 } }]
      : [];
  });
  return nodes.length ? { ...o, nodes } : null;
}

/** Just the floor drawing's door swings, to draw above the diff fills. */
export function doorSwings(o: Overlay): Overlay {
  return { ...o, nodes: o.nodes.filter((n) => n.tag === "g") };
}

/**
 * The removed walls, window symbols and door gaps from a drawing of the base storey: the removed
 * fill with a dashed outline in the accent; null when the storey lost none.
 */
export function removedPlan(o: Overlay, status: StatusById): Overlay | null {
  const c = DIFF_COLOURS.removed;
  const dashed = (n: Node): Node => {
    if (n.tag === "g") return { ...n, children: n.children.map(dashed) };
    if (n.tag === "polygon" || n.tag === "polyline")
      return {
        ...n,
        attrs: {
          ...n.attrs,
          fill: painted(n.attrs.fill) ? c.fill : "none",
          stroke: c.accent,
          "stroke-width": 1.5,
          "stroke-dasharray": "5 3",
        },
      };
    if (n.tag === "line") return { ...n, attrs: { ...n.attrs, stroke: c.accent } };
    return n;
  };
  const nodes = o.nodes.filter((n) => status.get(idOf(n) ?? "") === "removed").map(dashed);
  return nodes.length ? { ...o, nodes } : null;
}
