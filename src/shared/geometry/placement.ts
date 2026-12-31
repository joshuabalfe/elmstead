/**
 * Where a context model stands in the model that refers to it (openspec change
 * elm-79-add-context-models): its own plan origin at `at`, turned counter-clockwise by `rotation`, its
 * datum `elevation` higher. The ground, the plan and the viewer all place it with these, so they agree.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import type { BuildingModel, ContextModel } from "../schema/schema.js";
import { buildingPlanExtent, groundFootprint } from "./ground.js";
import type { Bounds } from "./polygon.js";
import { toVec, v, type Vec } from "./vec.js";
import { wallHeight, wallLength, wallSegmentFootprint } from "./wall.js";

/** The group of a context entry with no `group`. */
export const OTHER_CONTEXT_GROUP = "Other";

/**
 * A context group's identifier, which names it in the URL (`?contextOff=`) and in the IFC: its name in lower
 * case, with each run of characters other than letters and digits made one `-` and none left at the ends.
 * A reference with no group is in "Other".
 */
export function contextGroupId(group: string | undefined): string {
  return (group ?? OTHER_CONTEXT_GROUP)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

/** A plan point of the referenced model, as it stands in the referencing model's plan (mm). */
export function placePoint(reference: Pick<ContextModel, "at" | "rotation">, p: { x: number; y: number }): Vec {
  const a = (reference.rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return v(reference.at.x + p.x * cos - p.y * sin, reference.at.y + p.x * sin + p.y * cos);
}

/** What a context model adds to the ground of the model that refers to it, in that model's plan. */
export interface GroundContext {
  /** Where its building stands and its sunken areas: the ground is cut there. */
  footprint: MultiPolygon;
  /** Its building's plan extent, which the ground must cover; null when it has none. */
  extent: Bounds | null;
  /**
   * Where a fading model's building stands, which has no hole in the ground (see `footprint`) but is still outlined by the ground line, the line fading as
   * the model does; the fade's line, `from` then `to`, in the referencing model's plan. Only a model that fades without cutting the ground has them.
   */
  outline?: MultiPolygon;
  fade?: { from: { x: number; y: number }; to: { x: number; y: number } };
  /** The identifier of the context group it is in (`contextGroupId`): the viewer shows and hides the group's ground with it. */
  group: string;
}

/** The ground a context model adds: its own cut footprint and extent, placed by the reference. */
export function placedGround(reference: ContextModel, model: BuildingModel): GroundContext {
  const place = ([x, y]: [number, number]): [number, number] => {
    const p = placePoint(reference, { x, y });
    return [p.x, p.y];
  };
  const own = buildingPlanExtent(model);
  const corners = own
    ? [
        placePoint(reference, { x: own.minX, y: own.minY }),
        placePoint(reference, { x: own.maxX, y: own.minY }),
        placePoint(reference, { x: own.maxX, y: own.maxY }),
        placePoint(reference, { x: own.minX, y: own.maxY }),
      ]
    : [];
  const placed = groundFootprint(model).map((polygon) => polygon.map((ring) => ring.map(place)));
  const faded = reference.fade && !reference.fade.cutGround;
  return {
    group: contextGroupId(reference.group),
    // A fading house leaves the ground whole, unless its fade asks to cut it: a hole would stand in the open where the house has
    // faded out, but one with a basement or a lightwell may need it.
    footprint: faded ? [] : placed,
    ...(faded && reference.fade ? { outline: placed, fade: { from: reference.fade.from, to: reference.fade.to } } : {}),
    extent: corners.length
      ? {
          minX: Math.min(...corners.map((c) => c.x)),
          minY: Math.min(...corners.map((c) => c.y)),
          maxX: Math.max(...corners.map((c) => c.x)),
          maxY: Math.max(...corners.map((c) => c.y)),
        }
      : null,
  };
}

/** A context model as the plan draws it: the reference and the model it names, loaded. */
export interface PlanContext {
  reference: ContextModel;
  model: BuildingModel;
}

/** What one context model shows at a plan's cut: its pieces, placed in the referencing model's plan (mm). */
export interface ContextPieces {
  id: string;
  name: string;
  /** One closed footprint for each wall and slab the cut passes through; none when it misses them all. */
  pieces: Vec[][];
}

/**
 * The walls and slabs of each context model that the plan's cut, at height `cutZ` on the referencing model's datum,
 * passes through: a wall whose base is below the cut and whose top is above it, and a slab whose body holds it.
 * Each is a footprint placed by its reference. A context model the cut misses entirely comes back with no pieces.
 */
export function contextPieces(contexts: readonly PlanContext[], cutZ: number): ContextPieces[] {
  return contexts.map(({ reference, model }) => {
    const raise = reference.elevation ?? 0;
    const place = (p: Vec) => placePoint(reference, p);
    const pieces: Vec[][] = [];
    for (const storey of model.storeys) {
      const base = storey.elevation + raise;
      for (const w of storey.walls)
        if (wallLength(w) > 0 && base < cutZ && cutZ < base + wallHeight(w))
          pieces.push(wallSegmentFootprint(w, 0, wallLength(w)).map(place));
      for (const sl of storey.slabs) {
        const top = base + sl.elevationOffset;
        if (top - sl.thickness < cutZ && cutZ < top) pieces.push(sl.outline.map((p) => place(toVec(p))));
      }
    }
    return { id: reference.id, name: reference.name, pieces };
  });
}

/** How far the plan sheet grows to hold a context model's footprint that lies beyond the drawing extent (mm). */
export const CONTEXT_BAND = 2000;

/** What the plan draws of a context model: footprints clipped to the extent plus the band, and the edges they were cut at. */
export interface ContextDrawn extends ContextPieces {
  /** The union of the pieces, as closed rings (outer rings and holes), for the outline. */
  rings: Vec[][];
  /** The sides of the band a piece was cut at, each with the span along it that the clipped pieces cover. */
  breaks: { from: Vec; to: Vec }[];
}

/**
 * Clip each context model's pieces to the drawing extent grown by at most `CONTEXT_BAND` on each side, and work out
 * the outline and the break lines. The extent itself, which the overall dimensions run along, is not changed: the
 * caller grows the sheet to hold what comes back.
 */
export function clipContext(pieces: readonly ContextPieces[], extent: Bounds): ContextDrawn[] {
  const all = pieces.flatMap((c) => c.pieces.flat());
  const grow = (limit: number, beyond: number) => Math.min(CONTEXT_BAND, Math.max(0, beyond - limit));
  const band: Bounds = {
    minX: extent.minX - (all.length ? grow(0, extent.minX - Math.min(...all.map((p) => p.x))) : 0),
    maxX: extent.maxX + (all.length ? grow(0, Math.max(...all.map((p) => p.x)) - extent.maxX) : 0),
    minY: extent.minY - (all.length ? grow(0, extent.minY - Math.min(...all.map((p) => p.y))) : 0),
    maxY: extent.maxY + (all.length ? grow(0, Math.max(...all.map((p) => p.y)) - extent.maxY) : 0),
  };
  const rect: [number, number][] = [
    [band.minX, band.minY],
    [band.maxX, band.minY],
    [band.maxX, band.maxY],
    [band.minX, band.maxY],
    [band.minX, band.minY],
  ];
  const eps = 1e-6;
  return pieces.map((c) => {
    const clipped = c.pieces.flatMap((piece) => {
      const ring = [...piece.map((p): [number, number] => [p.x, p.y]), [piece[0]!.x, piece[0]!.y] as [number, number]];
      return polygonClipping
        .intersection([ring], [rect])
        .map((polygon) => polygon[0]!.slice(0, -1).map(([x, y]) => v(x!, y!)));
    });
    const closed = (ring: readonly Vec[]): [number, number][] => [
      ...ring.map((p): [number, number] => [p.x, p.y]),
      [ring[0]!.x, ring[0]!.y],
    ];
    const [first, ...rest] = clipped.map((ring): Polygon => [closed(ring)]);
    const union = first ? polygonClipping.union(first, ...rest) : [];
    const rings = union.flatMap((polygon) => polygon.map((ring) => ring.slice(0, -1).map(([x, y]) => v(x!, y!))));
    // A side was cut where something reached past it: the clipped pieces then lie on that side of the rectangle.
    const breaks: { from: Vec; to: Vec }[] = [];
    const along = (onSide: (p: Vec) => boolean, axis: (p: Vec) => number, at: (a: number) => Vec) => {
      const on = clipped.flat().filter(onSide);
      if (on.length) breaks.push({ from: at(Math.min(...on.map(axis))), to: at(Math.max(...on.map(axis))) });
    };
    const beyond = (pred: (p: Vec) => boolean) => c.pieces.some((piece) => piece.some(pred));
    if (beyond((p) => p.x < band.minX - eps))
      along(
        (p) => Math.abs(p.x - band.minX) < eps,
        (p) => p.y,
        (a) => v(band.minX, a),
      );
    if (beyond((p) => p.x > band.maxX + eps))
      along(
        (p) => Math.abs(p.x - band.maxX) < eps,
        (p) => p.y,
        (a) => v(band.maxX, a),
      );
    if (beyond((p) => p.y < band.minY - eps))
      along(
        (p) => Math.abs(p.y - band.minY) < eps,
        (p) => p.x,
        (a) => v(a, band.minY),
      );
    if (beyond((p) => p.y > band.maxY + eps))
      along(
        (p) => Math.abs(p.y - band.maxY) < eps,
        (p) => p.x,
        (a) => v(a, band.maxY),
      );
    return { ...c, pieces: clipped, rings, breaks };
  });
}
