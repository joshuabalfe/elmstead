/**
 * The kitchen outrigger's roof: a single lean-to slope (user), high against the north party wall and
 * falling to the outrigger's south wall onto the yard. Its eaves sit on the south wall at the ceiling
 * height, so the kitchen's walls keep their height there; the west wall's top follows the slope
 * (./walls.ts).
 *
 *          north party wall                    south wall (yard)
 *               +---------__________
 *               |                   ‾‾‾‾‾‾‾‾‾‾‾---------+  eaves at ceiling height
 *
 * The slope's high end must stay under the first-floor landing window, which looks out over it from
 * the main rear wall (../first/openings.ts); the check below fails the build if it does not.
 *
 * ESTIMATES: the pitch (a shallow lean-to, as is usual for an outrigger) and the thickness. No gutter
 * overhang is modelled.
 */
import { deg, mm, pt, riseOver, roof, roofPlane, slopeLength } from "../../../src/backend/model/index.js";
import { landingWindow } from "../first/openings.js";
import { ceilingH, firstElevation, groundElevation, kitchenOut, kitchenSouthOut, northIn } from "../shared.js";

/** ESTIMATE: a shallow lean-to. */
export const kitchenPitch = deg(15);
/** ESTIMATE: rafters, battens and slate. */
export const kitchenRoofT = mm(150);
export const kitchenEavesHeight = ceilingH;

/** The slope's underside above the ground floor at plan y, rounded down so a wall under it stays clear. */
export const kitchenUndersideAt = (y: number) =>
  mm(Math.floor(kitchenEavesHeight + riseOver(y - kitchenSouthOut, kitchenPitch)));

/**
 * The slope's top surface above the ground floor at plan y, rounded down. The roof's thickness is
 * measured square to the slope, so measured vertically it is t / cos(pitch) deep: the same
 * expression as slopeLength, though the thickness is not a plan run.
 */
export const kitchenTopAt = (y: number) =>
  mm(Math.floor(kitchenUndersideAt(y) + slopeLength(kitchenRoofT, kitchenPitch)));

/**
 * Its eaves run plan east along the south wall's outer face, so it rises to plan north. It stops at
 * the north party wall's inner face, and the party wall rises to its top surface (./walls.ts).
 */
export const kitchenPlane = roofPlane(
  "roof-kitchen-slope",
  [pt(kitchenOut, kitchenSouthOut), pt(mm(0), kitchenSouthOut), pt(mm(0), northIn), pt(kitchenOut, northIn)],
  {
    eaves: { start: pt(kitchenOut, kitchenSouthOut), end: pt(mm(0), kitchenSouthOut) },
    eavesHeight: kitchenEavesHeight,
    pitch: kitchenPitch,
    thickness: kitchenRoofT,
  },
);

export const roofs = [roof("roof-kitchen", [kitchenPlane], { name: "Kitchen roof" })];

// The roof's top at the north party wall, its highest, must stay under the landing window's sill
// (../first/openings.ts), which looks out over it. Both heights are above the ground floor.
const landingSill = firstElevation - groundElevation + landingWindow.sillHeight;
if (kitchenTopAt(northIn) >= landingSill)
  throw new Error(`kitchen roof's top (${kitchenTopAt(northIn)}) reaches the landing window's sill (${landingSill})`);
