/**
 * What the camera frames: the plan extent and height of the shown storeys, apart from three.js so
 * the rule, including a drawn roof's overhang, can be tested without a browser. All in millimetres,
 * plan x east and plan y north.
 */
import { furnishingFootprint } from "../../shared/geometry/furnishing.js";
import { beamBottom, beamFootprint, beamTop } from "../../shared/geometry/beam.js";
import { dormerWallTop } from "../../shared/geometry/dormer.js";
import { downpipeBottom, downpipeFootprint, downpipeTop } from "../../shared/geometry/downpipe.js";
import { gutterBottom, gutterFootprint, gutterTop } from "../../shared/geometry/gutter.js";
import { trussBottom, trussFootprint, trussTop } from "../../shared/geometry/truss.js";
import { wallHeight } from "../../shared/geometry/wall.js";
import type { Storey } from "../../shared/schema/schema.js";
import { drawnRoofs, roofTop } from "./storeys.js";

export interface PlanExtent {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * The plan extent of the shown storeys' walls, slabs, rooms, railings, structure, drainage, furnishings and, only when
 * their roofs are drawn, roof planes (a hidden roof's overhang must not widen the frame). Null when
 * nothing shown has geometry.
 */
export function shownPlanExtent(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): PlanExtent | null {
  const roofed = drawnRoofs(model, isShown, roofNotch);
  const pts = model.storeys
    .filter((s) => isShown(s.id))
    .flatMap((s) => [
      ...s.walls.flatMap((w) => [w.start, w.end]),
      ...s.slabs.flatMap((sl) => sl.outline),
      ...s.rooms.flatMap((r) => r.outline),
      ...(s.railings ?? []).flatMap((r) => [r.start, r.end]),
      ...(s.beams ?? []).flatMap(beamFootprint),
      ...(s.trusses ?? []).flatMap(trussFootprint),
      ...(s.gutters ?? []).flatMap(gutterFootprint),
      ...(s.downpipes ?? []).flatMap(downpipeFootprint),
      ...(s.furnishings ?? []).flatMap(furnishingFootprint),
      ...(roofed.has(s.id) ? (s.roofs ?? []).flatMap((r) => r.planes.flatMap((p) => p.outline)) : []),
    ]);
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * The height range of the shown storeys: from the lowest slab underside to the tallest wall, slab
 * or drawn roof. Null when no storey is shown.
 */
export function shownHeightRange(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): { bottom: number; top: number } | null {
  const shown = model.storeys.filter((s) => isShown(s.id));
  if (!shown.length) return null;
  const roofed = drawnRoofs(model, isShown, roofNotch);
  const tops = shown.flatMap((s) => [
    s.elevation,
    ...s.walls.map((w) => s.elevation + wallHeight(w)),
    ...s.slabs.map((sl) => s.elevation + sl.elevationOffset),
    ...(s.beams ?? []).map((b) => s.elevation + beamTop(b)),
    ...(s.trusses ?? []).map((t) => s.elevation + trussTop(t)),
    ...(s.gutters ?? []).map((g) => s.elevation + gutterTop(g)),
    ...(s.downpipes ?? []).map((d) => s.elevation + downpipeTop(d)),
    ...(roofed.has(s.id) ? [roofTop(s) * 1000] : []),
    // A dormer's walls and window are storey elements; its roof slab comes with the roof.
    ...(s.dormers ?? []).flatMap((d) => {
      const plane = (s.roofs ?? []).flatMap((r) => r.planes).find((p) => p.id === d.roofPlaneId);
      return plane ? [s.elevation + dormerWallTop(d, plane)] : [];
    }),
  ]);
  const bottoms = shown.flatMap((s) => [
    s.elevation,
    ...s.slabs.map((sl) => s.elevation + sl.elevationOffset - sl.thickness),
    ...(s.beams ?? []).map((b) => s.elevation + beamBottom(b)),
    ...(s.trusses ?? []).map((t) => s.elevation + trussBottom(t)),
    ...(s.gutters ?? []).map((g) => s.elevation + gutterBottom(g)),
    ...(s.downpipes ?? []).map((d) => s.elevation + downpipeBottom(d)),
  ]);
  return { bottom: Math.min(...bottoms), top: Math.max(...tops) };
}
