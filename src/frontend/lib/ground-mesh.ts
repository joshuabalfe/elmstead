/**
 * The ground mesh's size and place, apart from three.js so they can be tested without a browser.
 * All in millimetres, plan x east and plan y north, heights up from the building's zero.
 */
import polygonClipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import { groundLevel } from "../../shared/geometry/ground.js";
import { wallLength, wallSegmentFootprint } from "../../shared/geometry/wall.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { shownPlanExtent } from "./framing.js";

/** How far the mesh reaches past the building's plan extent on every side. */
export const GROUND_MARGIN = 2000;
/** How far the mesh's top face lies below the ground level, clear of a slab whose top is at that level. */
export const GROUND_GAP = 2;
/** The mesh's thickness: enough for its edge to read in an elevation view. */
export const GROUND_THICKNESS = 4;
/** How see-through the mesh is outside the building, where nothing is behind it that needs to be seen. */
export const GROUND_OPACITY = 0.55;
/** How see-through it is inside the building's footprint, so a storey below the ground (a basement) shows through. */
export const GROUND_INNER_OPACITY = 0.2;

export interface GroundBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Height of the top face. */
  top: number;
  /** Height of the underside. */
  bottom: number;
  /** The ground level the mesh stands for. */
  level: number;
}

/**
 * Where the ground mesh lies: the plan extent of the whole building (every storey and roof, so a
 * storey choice never moves it) and a margin, at the model's ground level. Null for a model with
 * no geometry to size it by.
 */
export function groundMeshBounds(model: BuildingModel): GroundBounds | null {
  const extent = shownPlanExtent(model, () => true, true);
  if (!extent) return null;
  const level = groundLevel(model);
  const top = level - GROUND_GAP;
  return {
    minX: extent.minX - GROUND_MARGIN,
    maxX: extent.maxX + GROUND_MARGIN,
    minY: extent.minY - GROUND_MARGIN,
    maxY: extent.maxY + GROUND_MARGIN,
    top,
    bottom: top - GROUND_THICKNESS,
    level,
  };
}

/**
 * Where the building stands: the union of every storey's walls, rooms and slabs, as polygons (mm,
 * plan x east, y north) whose rings are closed. Ground slabs are left out, for they are the ground,
 * not the building. Empty for a model with nothing to stand. A polygon's first ring is its outline
 * and any others are holes in it, a courtyard open to the sky.
 */
export function groundFootprint(model: BuildingModel): MultiPolygon {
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
