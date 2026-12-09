/**
 * The basement's rear patio: paving outside the Garden Room's doors, at basement floor level. It
 * runs the full width of the house (end wall to party wall) and out from the Garden Room's rear
 * wall, wrapping the extension, which projects 1.4 m further back.
 *
 * The 3.5 m depth is assumed, not measured (owner, 9 December 2026), so it is a modelled dimension,
 * not a constraint. Replace it, and add a constraint, when the patio is measured.
 *
 * The surface is `concrete` for now; the patio will be paving slabs, a later material change.
 */
import { add, mm, pt, slab, type Slab } from "../../../src/backend/model/index.js";
import { coreD, coreW, extRearX, extRightY } from "../shared.js";

/** How far the patio runs out from the Garden Room's rear wall (assumed, not measured). */
export const patioDepth = mm(3500);
/** The patio's far edge, parallel to the Garden Room's rear wall. */
export const patioOuterX = add(coreW, patioDepth);

/**
 * The paving's plan outline: the full width of the house, less the extension it wraps. The edge at
 * the Garden Room's wall is the rear wall's outside face; the notch is the extension's rear and
 * right walls' outside faces.
 */
export const patioOutline = [
  pt(coreW, mm(0)),
  pt(patioOuterX, mm(0)),
  pt(patioOuterX, coreD),
  pt(extRearX, coreD),
  pt(extRearX, extRightY),
  pt(coreW, extRightY),
];

export const patio: Slab = slab("slab-basement-patio", patioOutline, {
  thickness: mm(100),
  name: "Rear patio",
  material: "concrete",
});
