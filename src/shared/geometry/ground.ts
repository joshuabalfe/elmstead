/**
 * Where the ground is, and how each storey sits against it. Shared by the IFC writer, the plan
 * renderer and the viewer, so they cannot disagree.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import type { StoreyCollection } from "../schema/kinds.js";
import { isWallOpening } from "../schema/openings.js";
import type { BuildingModel, Storey } from "../schema/schema.js";
import { beamTop } from "./beam.js";
import { dormerWallTop } from "./dormer.js";
import { downpipeFootprint, downpipeSpec, downpipeTop } from "./downpipe.js";
import { furnishingFootprint, furnishingGeometry } from "./furnishing.js";
import { gutterFootprint, gutterSpec, gutterTop } from "./gutter.js";
import { trussTop } from "./truss.js";
import { wallHeight, wallLength, wallSegmentFootprint } from "./wall.js";

/** The ground level (mm, on the datum of storey elevation) of a building: 0 when it omits one. */
export function groundLevel(model: Pick<BuildingModel, "building">): number {
  return model.building.groundLevel ?? 0;
}

/**
 * What each storey collection adds to a storey's top (storeyTopMm) and to the building's plan
 * extent (buildingPlanExtent), which sizes the ground. Typed over every collection, so a new one
 * fails typecheck here until both decide.
 */
export const GROUND_EXTENTS = {
  walls: { top: "each wall's height", extent: "each wall's start and end" },
  openings: { top: "each wall opening's head", extent: "none: within their walls" },
  recesses: { top: "none: within their walls", extent: "none: within their walls" },
  slabs: { top: "each slab's top", extent: "each slab's outline" },
  rooms: { top: "none: rooms have no height", extent: "each room's outline" },
  stairs: { top: "the storey each climbs to", extent: "none: within the rooms and slabs" },
  railings: { top: "each railing's top", extent: "each railing's start and end" },
  beams: { top: "each beam's top", extent: "each beam's start and end" },
  trusses: { top: "each truss's top", extent: "each truss's feet and apex" },
  gutters: { top: "each gutter's top", extent: "each gutter's footprint" },
  downpipes: { top: "each downpipe's top", extent: "each downpipe's footprint" },
  furnishings: { top: "each furnishing's top", extent: "each furnishing's footprint" },
  roofs: { top: "none: drawn apart from their storey", extent: "each roof plane's outline" },
  dormers: { top: "each dormer's wall top; its roof goes with the roof", extent: "none: within the roof" },
} as const satisfies Record<StoreyCollection, { top: string; extent: string }>;

/**
 * The height (mm) any of a storey's elements reaches. A storey with no walls, such as the street
 * level, is topped by its railings and furnishings; a stair climbs to the storey above. Beams,
 * trusses, gutters and downpipes count, and so do a dormer's walls and window (its roof slab goes with the roof). Roofs
 * are left out: they are drawn apart from their storey, so the viewer treats their height on its
 * own.
 */
export function storeyTopMm(storey: Storey, byId: ReadonlyMap<string, Storey>): number {
  let top = storey.elevation + Math.max(0, ...storey.walls.map((w) => wallHeight(w)));
  for (const o of storey.openings.filter(isWallOpening))
    top = Math.max(top, storey.elevation + o.sillHeight + o.height);
  for (const slab of storey.slabs) top = Math.max(top, storey.elevation + slab.elevationOffset);
  for (const r of storey.railings ?? [])
    top = Math.max(top, storey.elevation + Math.max(r.startBase ?? 0, r.endBase ?? 0) + r.height);
  for (const b of storey.beams ?? []) top = Math.max(top, storey.elevation + beamTop(b));
  for (const t of storey.trusses ?? []) top = Math.max(top, storey.elevation + trussTop(t));
  for (const g of storey.gutters ?? []) top = Math.max(top, storey.elevation + gutterTop(g));
  for (const d of storey.downpipes ?? []) top = Math.max(top, storey.elevation + downpipeTop(d));
  for (const f of storey.furnishings ?? []) {
    const g = furnishingGeometry(f);
    top = Math.max(top, storey.elevation + g.base + g.size.height);
  }
  const planes = (storey.roofs ?? []).flatMap((r) => r.planes);
  for (const d of storey.dormers ?? []) {
    const plane = planes.find((p) => p.id === d.roofPlaneId);
    if (plane) top = Math.max(top, storey.elevation + dormerWallTop(d, plane));
  }
  for (const st of storey.stairs ?? []) top = Math.max(top, byId.get(st.toStoreyId)?.elevation ?? storey.elevation);
  return top;
}

/** Whether a storey is wholly, partly or not at all above the ground. */
export type GroundStatus = "above" | "partly" | "below";

/**
 * A storey's status against a ground level. Its floor at or above the ground makes it above
 * ground, however little rises above the floor; otherwise it is below ground when nothing on it
 * reaches higher than the ground, and partly above ground when something does.
 */
export function groundStatus(storey: Storey, ground: number, byId: ReadonlyMap<string, Storey>): GroundStatus {
  if (storey.elevation >= ground) return "above";
  return storeyTopMm(storey, byId) <= ground ? "below" : "partly";
}

/** Every storey's status in a model, by storey id. */
export function groundStatuses(model: BuildingModel): Map<string, GroundStatus> {
  const byId = new Map(model.storeys.map((s) => [s.id, s]));
  const ground = groundLevel(model);
  return new Map(model.storeys.map((s) => [s.id, groundStatus(s, ground, byId)]));
}

/** How the plan's title block says a status. */
export const GROUND_STATUS_TEXT: Record<GroundStatus, string> = {
  above: "Above ground",
  partly: "Partly above ground",
  below: "Below ground",
};

/**
 * The ground the IFC and the viewer draw: a thin slab at the ground level, wider than the building,
 * with a hole where the building stands. It is derived from the model, never authored, and written
 * to the IFC as one `IfcGeographicElement` (`TERRAIN`) with this id as its Tag.
 */
export const GROUND_ELEMENT_ID = "ground-level";
/** How far the ground reaches past the building's plan extent on every side (mm). */
export const GROUND_MARGIN = 5000;
/** The ground slab's thickness (mm); its top face is at the ground level and it extends down from there. */
export const GROUND_THICKNESS = 100;

/** Where the ground is and the plan area it covers (mm, plan x east, y north). */
export interface GroundSurface {
  /** The ground level: the height of the top face. */
  level: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** The polygons the ground covers: the extent less the building's footprint. A polygon's first ring is its outline and any others are holes. Rings are closed. */
  polygons: MultiPolygon;
}

/**
 * The plan extent of the whole building: every storey's walls, slabs, rooms, railings, beams,
 * trusses, gutters, downpipes, furnishings and roof planes, so a storey choice never changes it. Null when nothing has geometry.
 */
export function buildingPlanExtent(model: Pick<BuildingModel, "storeys">) {
  const pts = model.storeys.flatMap((s) => [
    ...s.walls.flatMap((w) => [w.start, w.end]),
    ...s.slabs.flatMap((sl) => sl.outline),
    ...s.rooms.flatMap((r) => r.outline),
    ...(s.railings ?? []).flatMap((r) => [r.start, r.end]),
    ...(s.beams ?? []).flatMap((b) => [b.start, b.end]),
    ...(s.trusses ?? []).flatMap((t) => [t.start, t.end, t.apex]),
    ...(s.gutters ?? []).flatMap((g) => gutterFootprint(gutterSpec(g))),
    ...(s.downpipes ?? []).flatMap((d) => downpipeFootprint(downpipeSpec(d))),
    ...(s.furnishings ?? []).flatMap(furnishingFootprint),
    ...(s.roofs ?? []).flatMap((r) => r.planes.flatMap((p) => p.outline)),
  ]);
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * Where the building stands: the union of every storey's walls, rooms and slabs as polygons (mm,
 * plan x east, y north) with closed rings. Ground slabs are left out, for they are the ground, not
 * the building. Empty for a model with nothing to stand. A polygon's first ring is its outline and
 * any others are holes in it, a courtyard open to the sky.
 */
export function groundFootprint(model: Pick<BuildingModel, "storeys">): MultiPolygon {
  const polygons: Polygon[] = [];
  const add = (ring: readonly { x: number; y: number }[]) => {
    if (ring.length >= 3) polygons.push([ring.map((p): [number, number] => [p.x, p.y])]);
  };
  for (const storey of model.storeys) {
    for (const w of storey.walls) {
      const length = wallLength(w);
      if (length > 0) add(wallSegmentFootprint(w, 0, length));
    }
    for (const room of storey.rooms) add(room.outline);
    for (const slab of storey.slabs) if (slab.material !== "ground") add(slab.outline);
  }
  if (!polygons.length) return [];
  const [first, ...rest] = polygons;
  return polygonClipping.union(first!, ...rest);
}

/**
 * The ground of a model: its plan extent plus a margin, less the building's footprint, at the
 * ground level. Null for a model with nothing to size it by.
 */
export function groundSurface(model: BuildingModel): GroundSurface | null {
  const extent = buildingPlanExtent(model);
  if (!extent) return null;
  const minX = extent.minX - GROUND_MARGIN;
  const maxX = extent.maxX + GROUND_MARGIN;
  const minY = extent.minY - GROUND_MARGIN;
  const maxY = extent.maxY + GROUND_MARGIN;
  const whole: Polygon = [
    [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY],
      [minX, minY],
    ],
  ];
  const footprint = groundFootprint(model);
  const polygons = footprint.length ? polygonClipping.difference(whole, ...footprint) : [whole];
  return { level: groundLevel(model), minX, maxX, minY, maxY, polygons };
}
