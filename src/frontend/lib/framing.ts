/**
 * What the camera frames: the plan extent and height of the shown storeys, apart from three.js so
 * the rule, including a drawn roof's overhang, can be tested without a browser. All in millimetres,
 * plan x east and plan y north. Each collection is measured by STOREY_EXTENTS
 * (shared/geometry/extent.ts), as the ground is; the camera adds one rule of its own: a storey's
 * roofs count only while they are drawn.
 */
import { planBounds, storeyBottoms, storeyFootprint } from "../../shared/geometry/extent.js";
import { storeyTopMm } from "../../shared/geometry/ground.js";
import { v } from "../../shared/geometry/vec.js";
import { planStreetLabel, streetExtent, streetLabelCorners } from "../../shared/render/street.js";
import type { StoreyCollection } from "../../shared/schema/kinds.js";
import type { BuildingModel, Storey, Street } from "../../shared/schema/schema.js";
import { drawnRoofs, roofTop } from "./storeys.js";

export interface PlanExtent {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** A storey whose roofs are not drawn leaves their outline out: a hidden roof's overhang must not widen the frame. */
const ROOFS: ReadonlySet<StoreyCollection> = new Set(["roofs"]);

/**
 * The plan extent of the shown storeys' footprints, roof planes only while drawn, grown to include
 * the text rectangle of each street whose plan label is admitted for the model-wide extent while
 * street names are drawn (`streets`, off with `?streets=0`). Null when nothing shown has geometry.
 */
export function shownPlanExtent(
  model: Pick<BuildingModel, "storeys"> & {
    streets?: readonly Street[] | undefined;
    site?: { northAngle?: number | undefined } | undefined;
  },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
  streets = true,
): PlanExtent | null {
  const roofed = drawnRoofs(model, isShown, roofNotch);
  const base = planBounds(
    model.storeys.filter((s) => isShown(s.id)).flatMap((s) => storeyFootprint(s, roofed.has(s.id) ? undefined : ROOFS)),
  );
  if (!base || !streets || !model.streets?.length) return base;
  const whole = streetExtent(model);
  const turn = model.site?.northAngle ?? 0;
  const extra = model.streets.flatMap((street) => {
    const label = planStreetLabel(street, whole, turn);
    return label ? streetLabelCorners(label) : [];
  });
  if (!extra.length) return base;
  return planBounds([
    v(base.minX, base.minY),
    v(base.maxX, base.minY),
    v(base.maxX, base.maxY),
    v(base.minX, base.maxY),
    ...extra,
  ])!;
}

/**
 * The height range of the shown storeys: from the lowest of their floors and undersides to the
 * highest point any of their elements reaches (storeyTopMm) or a drawn roof. Null when no storey is
 * shown.
 */
export function shownHeightRange(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): { bottom: number; top: number } | null {
  const shown = model.storeys.filter((s) => isShown(s.id));
  if (!shown.length) return null;
  const roofed = drawnRoofs(model, isShown, roofNotch);
  const byId = new Map(model.storeys.map((s) => [s.id, s]));
  // Roofs are drawn apart from their storey, so they count only while drawn.
  const tops = shown.flatMap((s) => [storeyTopMm(s, byId), ...(roofed.has(s.id) ? [roofTop(s) * 1000] : [])]);
  const bottoms = shown.flatMap((s) => [s.elevation, ...storeyBottoms(s)]);
  return { bottom: Math.min(...bottoms), top: Math.max(...tops) };
}
