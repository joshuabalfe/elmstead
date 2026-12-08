/**
 * Where the ground lies in the scene, for everything the viewer draws on it: the IFC style's grid and
 * the blueprint's drafting grid. One function, so the two cannot disagree with each other or with the
 * ground slab, which the IFC writer puts at the same level (`groundLevel`, src/shared/geometry/ground.ts).
 */
import { groundLevel } from "../../shared/geometry/ground.js";
import type { BuildingModel } from "../../shared/schema/schema.js";

/**
 * The height of the ground's top face in scene metres: the model's `building.groundLevel` (mm on the
 * datum of storey elevation, 0 when the model gives none) over 1000. The scene is the IFC's own
 * coordinates in metres, Y up, so no offset applies. It does not depend on which storeys are shown. A
 * viewer with no model JSON beside the IFC has no ground level to read and uses the datum, 0.
 */
export function groundPlaneY(model: Pick<BuildingModel, "building"> | null): number {
  return model ? groundLevel(model) / 1000 : 0;
}
