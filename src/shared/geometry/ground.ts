/**
 * Where the ground is, and how each storey sits against it. Shared by the IFC writer, the plan
 * renderer and the viewer, so they cannot disagree.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import type { StoreyCollection } from "../schema/kinds.js";
import type { BuildingModel, Storey } from "../schema/schema.js";
import { planBounds, storeyFootprint, storeyTops } from "./extent.js";
import type { GroundContext } from "./placement.js";
import { dormerTop } from "./dormer.js";
import { planeTop } from "./roof.js";
import { stairFootprints } from "./stair.js";
import { SHADOW_FADE_MARGIN_MM, SHADOW_MIN_ELEVATION } from "./sun.js";
import { wallLength, wallSegmentFootprint } from "./wall.js";

/** The ground level (mm, on the datum of storey elevation) of a building: 0 when it omits one. */
export function groundLevel(model: Pick<BuildingModel, "building">): number {
  return model.building.groundLevel ?? 0;
}

/**
 * The height (mm) any of a storey's elements reaches, from each collection's `top` in
 * STOREY_EXTENTS (extent.ts), and at least its floor. A storey with no walls, such as the street
 * level, is topped by its railings and furnishings; a stair climbs to the storey above. Roofs are
 * left out: they are drawn apart from their storey, so the viewer treats their height on its own.
 * `options.storeySpanning: false` leaves out the collections whose elements may leave the storey
 * (downpipes and chimneys), for the viewer's section plane, which must not be lifted clear of the
 * floors above by a pipe or stack that runs through them.
 */
export function storeyTopMm(
  storey: Storey,
  byId: ReadonlyMap<string, Storey>,
  options: { storeySpanning?: boolean } = {},
): number {
  const skip = options.storeySpanning === false ? new Set<StoreyCollection>(["downpipes", "chimneys"]) : undefined;
  return Math.max(storey.elevation, ...storeyTops(storey, byId, skip));
}

/**
 * The building's highest point (mm on the storey datum): every storey's top from `storeyTopMm`,
 * dormer walls included, and each roof plane's and dormer roof's highest surface. Roofs are left
 * out of `storeyTopMm` because they are drawn apart from their storey; the ground needs the ridge
 * and a shed dormer's roof, which cast the longest shadow at the sun's lowest elevation.
 */
export function buildingTopMm(model: Pick<BuildingModel, "storeys">): number {
  const byId = new Map(model.storeys.map((s) => [s.id, s]));
  let top = 0;
  for (const storey of model.storeys) {
    top = Math.max(top, storeyTopMm(storey, byId));
    const planes = (storey.roofs ?? []).flatMap((roof) => roof.planes);
    for (const plane of planes) top = Math.max(top, storey.elevation + planeTop(plane));
    for (const dormer of storey.dormers ?? []) {
      const plane = planes.find((p) => p.id === dormer.roofPlaneId);
      if (plane) top = Math.max(top, storey.elevation + dormerTop(dormer, plane));
    }
  }
  return top;
}

/**
 * How far (mm) the longest shadow reaches past the building's plan extent: its height above the
 * ground divided by the tangent of the sun's lowest elevation.
 */
export function groundShadowReachMm(model: Pick<BuildingModel, "storeys" | "building">): number {
  const height = Math.max(0, buildingTopMm(model) - groundLevel(model));
  return Math.ceil(height / Math.tan((SHADOW_MIN_ELEVATION * Math.PI) / 180));
}

/**
 * How far the ground reaches past the building's plan extent (mm). It SHALL be at least
 * `GROUND_MARGIN`, and enough to carry the longest shadow the viewer can draw, plus the margin the
 * viewer's soft shadow edge needs. Wall bodies, sills and railing posts may stand a little outside
 * the plan extent the shadow reach is measured from; the fade margin absorbs those overhangs.
 */
export function groundMargin(model: Pick<BuildingModel, "storeys" | "building">): number {
  return Math.max(GROUND_MARGIN, groundShadowReachMm(model) + SHADOW_FADE_MARGIN_MM);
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
 * with a hole where the building stands and over a sunken slab. It is derived from the model, never
 * authored, and written to the IFC as one `IfcGeographicElement` (`TERRAIN`) with this id as its Tag.
 */
export const GROUND_ELEMENT_ID = "ground-level";
/**
 * The ground a context model's hole leaves, as an IfcGeographicElement of its own: the ground has a hole where each context
 * model stands (so a lightwell or basement shows), and with the context switched off the viewer shows this piece to fill it.
 */
export const GROUND_INFILL_ELEMENT_ID = "ground-context-infill";
/** The id of the infill piece of one context group, when a model has more than one (see `groundInfillPieces`). */
export const groundInfillElementId = (group: string): string => `${GROUND_INFILL_ELEMENT_ID}:${group}`;
/** Whether an element id is a ground infill piece: the plain one, or a context group's. */
export const isGroundInfillId = (id: string): boolean =>
  id === GROUND_INFILL_ELEMENT_ID || id.startsWith(`${GROUND_INFILL_ELEMENT_ID}:`);
/** The context group an infill piece's id is for, or null for the plain piece, which is for every group. */
export const groundInfillGroup = (id: string): string | null =>
  id.startsWith(`${GROUND_INFILL_ELEMENT_ID}:`) ? id.slice(GROUND_INFILL_ELEMENT_ID.length + 1) : null;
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
  /** The polygons the ground covers: the extent less the footprint of the building and sunken slabs. A polygon's first ring is its outline and any others are holes. Rings are closed. */
  polygons: MultiPolygon;
}

/**
 * The plan extent of the whole building: every storey's footprint from STOREY_EXTENTS (extent.ts),
 * roof planes included, so a storey choice never changes it. Null when nothing has geometry.
 */
export function buildingPlanExtent(model: Pick<BuildingModel, "storeys">) {
  return planBounds(model.storeys.flatMap((s) => storeyFootprint(s)));
}

/**
 * Where the ground is cut: the union of every storey's walls, rooms and non-ground slabs, plus any
 * slab whose top is below the ground level, whatever its material, so a sunken area is not covered.
 * A ground-material slab at or above the ground level is the ground, not the building, and is left
 * out. A stair in a storey below the ground level is cut down into it, so the ground is also cut
 * over the stair's plan: it stands in an open well, not roofed over by the ground. Empty for a
 * model with nothing to stand. A polygon's first ring is its outline and any others are holes in
 * it, a courtyard open to the sky.
 */
export function groundFootprint(model: Pick<BuildingModel, "storeys" | "building">): MultiPolygon {
  const ground = groundLevel(model);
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
    for (const slab of storey.slabs) {
      if (slab.material !== "ground" || storey.elevation + slab.elevationOffset < ground) add(slab.outline);
    }
    if (storey.elevation < ground) {
      for (const stair of storey.stairs ?? []) for (const footprint of stairFootprints(stair)) add(footprint);
    }
  }
  if (!polygons.length) return [];
  const [first, ...rest] = polygons;
  return polygonClipping.union(first!, ...rest);
}

/** The ground at the context models' footprints, less this model's own: what the context holes cut out of the ground. */
export function groundInfill(model: BuildingModel, context: readonly GroundContext[]): MultiPolygon {
  if (!context.length) return [];
  const ownFootprint = groundFootprint(model);
  const holes = polygonClipping.union(context[0]!.footprint, ...context.slice(1).map((c) => c.footprint));
  return ownFootprint.length ? polygonClipping.difference(holes, ...ownFootprint) : holes;
}

/** One piece of ground infill: what the holes of some context models cut out of the ground. */
export interface GroundInfillPiece {
  /** The element id it is written under and the viewer finds it by. */
  id: string;
  polygons: MultiPolygon;
}

/**
 * The infill, in the pieces it is written in. A model whose context is in one group, or none, has one piece
 * under the plain id. Otherwise each group has one, cut by that group's context models alone, so the viewer can fill
 * the holes of the groups it hides and leave the rest. The groups come in the order they first appear. A piece
 * with nothing in it is left out.
 */
export function groundInfillPieces(model: BuildingModel, context: readonly GroundContext[]): GroundInfillPiece[] {
  const groups = [...new Set(context.map((c) => c.group))];
  const pieces =
    groups.length <= 1
      ? [{ id: GROUND_INFILL_ELEMENT_ID, polygons: groundInfill(model, context) }]
      : groups.map((group) => ({
          id: groundInfillElementId(group),
          polygons: groundInfill(
            model,
            context.filter((c) => c.group === group),
          ),
        }));
  return pieces.filter((piece) => piece.polygons.length > 0);
}

/**
 * The ground of a model: its plan extent plus a margin, less the building's footprint and any
 * sunken slab, at the ground level. Null for a model with nothing to size it by.
 */
export function groundSurface(model: BuildingModel, context: readonly GroundContext[] = []): GroundSurface | null {
  const own = buildingPlanExtent(model);
  if (!own) return null;
  // A context model stands on the same ground: it must cover it too, and have a hole where it stands.
  const extent = context.reduce(
    (e, c) =>
      c.extent
        ? {
            minX: Math.min(e.minX, c.extent.minX),
            minY: Math.min(e.minY, c.extent.minY),
            maxX: Math.max(e.maxX, c.extent.maxX),
            maxY: Math.max(e.maxY, c.extent.maxY),
          }
        : e,
    own,
  );
  const margin = groundMargin(model);
  const minX = extent.minX - margin;
  const maxX = extent.maxX + margin;
  const minY = extent.minY - margin;
  const maxY = extent.maxY + margin;
  const whole: Polygon = [
    [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY],
      [minX, minY],
    ],
  ];
  const ownFootprint = groundFootprint(model);
  const footprint = polygonClipping.union(ownFootprint, ...context.map((c) => c.footprint));
  const polygons = footprint.length ? polygonClipping.difference(whole, ...footprint) : [whole];
  return { level: groundLevel(model), minX, maxX, minY, maxY, polygons };
}
