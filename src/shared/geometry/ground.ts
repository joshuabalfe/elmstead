/**
 * Where the ground is, and how each storey sits against it. Shared by the IFC writer, the plan
 * renderer and the viewer, so they cannot disagree.
 */
import { isWallOpening } from "../schema/openings.js";
import type { BuildingModel, Storey } from "../schema/schema.js";
import { furnishingGeometry } from "./furnishing.js";
import { wallHeight } from "./wall.js";

/** The ground level (mm, on the datum of storey elevation) of a building: 0 when it omits one. */
export function groundLevel(model: Pick<BuildingModel, "building">): number {
  return model.building.groundLevel ?? 0;
}

/**
 * The height (mm) any of a storey's elements reaches. A storey with no walls, such as the street
 * level, is topped by its railings and furnishings; a stair climbs to the storey above. Roofs are
 * left out: they are drawn apart from their storey, so the viewer treats their height on its own.
 */
export function storeyTopMm(storey: Storey, byId: ReadonlyMap<string, Storey>): number {
  let top = storey.elevation + Math.max(0, ...storey.walls.map((w) => wallHeight(w)));
  for (const o of storey.openings.filter(isWallOpening))
    top = Math.max(top, storey.elevation + o.sillHeight + o.height);
  for (const slab of storey.slabs) top = Math.max(top, storey.elevation + slab.elevationOffset);
  for (const r of storey.railings ?? [])
    top = Math.max(top, storey.elevation + Math.max(r.startBase ?? 0, r.endBase ?? 0) + r.height);
  for (const f of storey.furnishings ?? []) {
    const g = furnishingGeometry(f);
    top = Math.max(top, storey.elevation + g.base + g.size.height);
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
