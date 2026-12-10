/**
 * The basement's rear patio: paving outside the Garden Room's doors, at basement floor level. It
 * runs from the end wall to the extension's right wall and out from the Garden Room's rear wall.
 * Behind the extension it turns the corner into the strip the garden's wing leaves clear, so the
 * paving wraps the extension's rear corner by 300 mm; the wing reaches the extension's rear wall
 * beyond that strip (see ../garden.ts).
 *
 * The 5 m depth, from the Garden Room's rear wall to the retaining wall, is the owner's
 * measurement (10 December 2026), recorded as `patio-depth` in ../constraints.ts.
 *
 * The surface is paving slabs, drawn in the plan, IFC and viewer's paving colour.
 */
import { add, m, mm, pt, slab, sub, wall, type Slab, type Wall } from "../../../src/backend/model/index.js";
import {
  basementFloor,
  coreW,
  extRearX,
  extRightY,
  gardenDepth,
  gardenTop,
  plotBoundaryY,
  streetFloor,
} from "../shared.js";

/** How deep the patio is, from the Garden Room's rear wall to the retaining wall (owner, 10 December 2026). */
export const patioDepth = m(5);
/** The garden-side retaining walls' thickness; provisional, the extension's brickwork. */
const retainingT = mm(175);
/** The paving's far edge: the retaining wall's line, its thickness beyond the patio's clear depth. */
export const patioOuterX = add(add(coreW, patioDepth), retainingT);
/**
 * The plot boundary's plan y where the patio ends. The boundary tapers in from the house's rear
 * corner (see ../shared.ts), so the patio's end-wall-side edge runs from (coreW, 0) to here and
 * the garden carries the same line on.
 */
export const patioTaperY = plotBoundaryY(patioOuterX, add(patioOuterX, gardenDepth));

/** How far the garden's wing stops short of the extension's right wall (owner: about 300 mm, modelled). */
export const gardenWingInset = mm(300);
/** The wing's south edge: the line of the patio's strip behind the extension and of the wing's wall. */
export const gardenWingEdgeY = add(extRightY, gardenWingInset);

/**
 * The paving's plan outline: the Garden Room's rear wall out to the paving's far edge, the end wall
 * across to the extension's right wall, and the strip behind the extension's rear wall that the
 * garden's wing leaves clear. The end-wall-side edge follows the tapered plot boundary.
 */
export const patioOutline = [
  pt(coreW, mm(0)),
  pt(patioOuterX, patioTaperY),
  pt(patioOuterX, gardenWingEdgeY),
  pt(extRearX, gardenWingEdgeY),
  pt(extRearX, extRightY),
  pt(coreW, extRightY),
];

export const patio: Slab = slab("slab-basement-patio", patioOutline, {
  thickness: mm(100),
  name: "Rear patio",
  material: "paving",
});

// ── Retaining walls ─────────────────────────────────────────────────────────
/** The end-wall-side boundary wall's thickness (owner, 10 December 2026); the patio and garden walls share it. */
export const endWallT = mm(350);
/** How far the boundary wall rises above the ground on its outside (owner, 10 December 2026). */
const endWallRise = m(2.1);
/** The boundary wall's top: 2.1 m above the outside ground. The garden's wall carries the top part. */
export const endWallTop = add(streetFloor.elevation, endWallRise);

/**
 * The retaining walls around the patio, rising from the paving to the ground they hold back: the
 * garden's level on the two sides the garden faces, and, on the end-wall side, a 350 mm boundary
 * wall 2.1 m above the outside ground level (owner, 10 December 2026). Each wall's line is the face
 * away from the patio, so its body stands on the paving inside the patio and the garden or ground
 * meets its back face. The end wall follows the tapered plot boundary, so the garden-side wall
 * starts at the same boundary corner: its body laps the end wall's at the junction rather than
 * leaving the garden edge open. The end wall stops at the garden's level like the other retaining
 * walls, and the garden's boundary wall carries it on above (see ../garden.ts). The steps from
 * the patio to the garden will open a gap in the garden-side wall when they are modelled.
 */
export const patioRetainingWalls: Wall[] = [
  wall("wall-patio-retaining-end", pt(coreW, mm(0)), pt(patioOuterX, patioTaperY), {
    thickness: endWallT,
    height: sub(gardenTop, basementFloor.elevation),
    justification: "left",
  }),
  wall("wall-patio-retaining-garden", pt(patioOuterX, patioTaperY), pt(patioOuterX, gardenWingEdgeY), {
    thickness: retainingT,
    height: sub(gardenTop, basementFloor.elevation),
    justification: "left",
  }),
  wall("wall-patio-retaining-wing", pt(extRearX, gardenWingEdgeY), pt(sub(patioOuterX, retainingT), gardenWingEdgeY), {
    thickness: retainingT,
    height: sub(gardenTop, basementFloor.elevation),
    justification: "right",
  }),
];
