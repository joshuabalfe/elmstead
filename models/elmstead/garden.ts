/**
 * Elmstead's rear garden: an outdoor level behind the patio, 14 m deep and the width of the house,
 * with a wing at its extension corner that reaches back to the extension's rear wall (a slight L).
 *
 * Provisional. The owner's garden is about 600 mm below street level at the house end and climbs
 * gradually to street level at the far end, roughly 14 m away, and steps will rise from the patio
 * to it (owner, 9 December 2026). This first pass is not that incline: at the owner's request the
 * garden is a flat plane at −1000 mm, 1 m below the ground floor and 400 mm below the provisional
 * street. Neither the incline nor the steps are modelled yet; replace the plane when the garden is
 * surveyed.
 *
 * The garden's near edge runs along the patio's far edge, except at the extension corner, where
 * the wing reaches the extension's rear wall, set back 300 mm from the extension's right wall so
 * the paving turns the corner behind it (owner, 10 December 2026). The basement's reduced-height
 * back door opens in the rear wall the wing meets; it moves in a separate change, so for now it
 * opens beneath this level.
 *
 * The garden is a storey of its own, ordered between the basement and the rear hall, so its level
 * is real everywhere: plan style draws each storey's floor at that storey's elevation, the IFC
 * exports the level, and the coming patio steps have a storey to climb to (a stair must name one).
 * Its slab is the storey's floor, so it has no elevationOffset. The garden's width is assumed to
 * match the patio's (0..coreD), not measured, and its 100 mm thickness copies the patio's.
 *
 * `material: "ground"` makes it external ground; because its top is below the building's ground
 * level, the derived ground is cut over it, so the drop shows in the IFC and the 3D viewer. The
 * plan draws its own sheet at the storey's elevation.
 */
import { add, m, mm, pt, slab, type Slab, type Storey } from "../../src/backend/model/index.js";
import { gardenWingEdgeY, patioOuterX } from "./basement/patio.js";
import { coreD, extRearX, gardenTop } from "./shared.js";

/** How far the garden runs out from the patio's far edge (owner: roughly 14 m, not measured). */
export const gardenDepth = m(14);
/** The garden's far edge, parallel to the patio's. */
export const gardenOuterX = add(patioOuterX, gardenDepth);

/**
 * The garden's plan outline: from the patio's far edge out 14 m, and at the extension corner the
 * wing reaches back to the extension's rear wall. The wing stops about 300 mm short of the
 * extension's right wall, leaving the paving strip there (see ../basement/patio.ts), and its edges
 * follow the extension's rear wall's outside face.
 */
export const gardenOutline = [
  pt(patioOuterX, mm(0)),
  pt(gardenOuterX, mm(0)),
  pt(gardenOuterX, coreD),
  pt(extRearX, coreD),
  pt(extRearX, gardenWingEdgeY),
  pt(patioOuterX, gardenWingEdgeY),
];

export const gardenSlab: Slab = slab("slab-rear-garden", gardenOutline, {
  thickness: mm(100),
  name: "Rear garden",
  material: "ground",
});

export const garden: Storey = {
  id: "storey-garden",
  name: "Rear garden",
  elevation: gardenTop,
  walls: [],
  openings: [],
  slabs: [gardenSlab],
  rooms: [],
};
