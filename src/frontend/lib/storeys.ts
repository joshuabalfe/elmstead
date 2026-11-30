/** Storey ordering, selection and height, apart from the viewer so they can be tested without a browser. */
import { planeTop } from "../../shared/geometry/roof.js";
import { wallHeight } from "../../shared/geometry/wall.js";
import type { Storey } from "../../shared/schema/schema.js";

/** The model's storeys, lowest first: the selector's order and a cumulative choice's order. */
export function storeysLowestFirst<S extends { elevation: number }>(model: { storeys: readonly S[] }): S[] {
  return [...model.storeys].sort((a, b) => a.elevation - b.elevation);
}

/** Whether `ids` is every storey up to one floor: the shape the selector writes to `?storeys=`. */
export function isStoreyPrefix(ids: readonly string[], ordered: readonly { id: string }[]): boolean {
  const selected = new Set(ids);
  return ordered.every((s, i) => selected.has(s.id) === i < ids.length);
}

/**
 * The height (scene m) any of a storey's elements reaches. A storey with no walls, such as the
 * street level, is topped by its railings; a stair climbs to the storey above. Roofs are left out:
 * they are drawn apart from their storey (see `drawnRoofs`), and `roofTop` is their height.
 */
export function storeyTop(storey: Storey, byId: Map<string, Storey>): number {
  let top = storey.elevation + Math.max(0, ...storey.walls.map((w) => wallHeight(w)));
  for (const o of storey.openings) top = Math.max(top, storey.elevation + o.sillHeight + o.height);
  for (const slab of storey.slabs) top = Math.max(top, storey.elevation + slab.elevationOffset);
  for (const r of storey.railings ?? [])
    top = Math.max(top, storey.elevation + Math.max(r.startBase ?? 0, r.endBase ?? 0) + r.height);
  for (const st of storey.stairs ?? []) top = Math.max(top, byId.get(st.toStoreyId)?.elevation ?? storey.elevation);
  return top / 1000;
}

/** The storey selector's notch above the topmost storey, for a model with a roof. Not a valid id, so no storey can clash. */
export const ROOF_NOTCH = "@roof";

/** Whether a model has any roof, and so a Roof notch. */
export const hasRoofs = (model: { storeys: readonly Storey[] }): boolean =>
  model.storeys.some((s) => (s.roofs ?? []).length > 0);

/**
 * The storeys whose roofs are drawn. A roof sits above its storey's ceiling, so it is drawn when its
 * storey is shown and either the Roof notch is chosen or a storey above it is shown: the main roof
 * only on the Roof notch, an outrigger's roof once the selection reaches the storey above it.
 */
export function drawnRoofs(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
) {
  const drawn = new Set<string>();
  for (const s of model.storeys) {
    if (!(s.roofs ?? []).length || !isShown(s.id)) continue;
    if (roofNotch || model.storeys.some((t) => t.elevation > s.elevation && isShown(t.id))) drawn.add(s.id);
  }
  return drawn;
}

/** The height (scene m) a storey's roofs reach, or its floor when it has none. */
export function roofTop(storey: Storey): number {
  const planes = (storey.roofs ?? []).flatMap((r) => r.planes);
  return (storey.elevation + Math.max(0, ...planes.map((p) => planeTop(p)))) / 1000;
}
