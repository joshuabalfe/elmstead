/**
 * Where a context model stands in the model that refers to it (openspec change
 * elm-79-add-context-models): its own plan origin at `at`, turned counter-clockwise by `rotation`, its
 * datum `elevation` higher. The ground, the plan and the viewer all place it with these, so they agree.
 */
import type { MultiPolygon } from "polygon-clipping";
import type { BuildingModel, ContextModel } from "../schema/schema.js";
import { buildingPlanExtent, groundFootprint } from "./ground.js";
import type { Bounds } from "./polygon.js";
import { v, type Vec } from "./vec.js";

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
  return {
    footprint: groundFootprint(model).map((polygon) => polygon.map((ring) => ring.map(place))),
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
