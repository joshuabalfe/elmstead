/**
 * Basement walls, traced from the owner's basement plan (first pass). The external walls stack on
 * the shared runs; the central partition keeps the ground floor's living/bedroom position. Traced
 * positions are rounded to 25 mm. The L wall around the foot of the rear-hall stair is new: it
 * encloses the stairwell from the garden room and is not on the traced plan.
 *
 * Left for the eye check: the front wall's stone piers and the end-wall thickening by the shower
 * room (both read as chimney breasts on the drawing). The stair flight in the extension belongs to
 * a later pass; the well is left open here.
 */
import { add, face, mm, pt, sub, wall } from "../../../src/backend/model/index.js";
import {
  basementFloor,
  breastProjection,
  coreD,
  coreW,
  externalRuns,
  externalWall,
  extRightY,
  partT,
  greyExteriorCovering,
  rearHallFloor,
} from "../shared.js";
import { bathLeft, partitionX, spine } from "../ground/walls.js";
import { stairBottomX } from "../rear-hall/layout.js";

export const wallH = basementFloor.ceilingHeight;
/** The extension's walls stop at the rear-hall floor above them. */
const extensionH = sub(rearHallFloor.elevation, basementFloor.elevation);

// ── External walls, on the shared runs ───────────────────────────────────────
// The party wall is split where the rear hall's floor meets it: the core part carries the ground
// floor's slab, while the extension part stops at the rear-hall floor, which the storey above carries.
export const party = wall("wall-party-basement", pt(coreW, coreD), externalRuns.party.end, {
  thickness: externalRuns.party.thickness,
  height: wallH,
  justification: externalRuns.party.justification,
});
export const partyExt = wall("wall-party-extension-basement", externalRuns.party.start, pt(coreW, coreD), {
  thickness: externalRuns.party.thickness,
  height: extensionH,
  justification: externalRuns.party.justification,
});
export const end = externalWall("wall-end-basement", externalRuns.end, wallH, greyExteriorCovering);
export const endIn = face(end, "north");
export const partyIn = face(party, "south");
export const front = externalWall("wall-front-basement", externalRuns.front, wallH);
export const frontIn = face(front, "east");
export const rear = externalWall("wall-rear-basement", externalRuns.rear, wallH, greyExteriorCovering);
export const rearIn = face(rear, "west");
export const extRear = externalWall(
  "wall-extension-rear-basement",
  externalRuns.extRear,
  extensionH,
  greyExteriorCovering,
);
export const extRight = externalWall(
  "wall-extension-right-basement",
  externalRuns.extRight,
  extensionH,
  greyExteriorCovering,
);

// ── The basement stair's well ────────────────────────────────────────────────
/**
 * The L wall around the foot of the basement stair. It begins at the corner of the extension where
 * the extension meets the house's rear wall, and runs north-east along the extension's south face
 * line (real-world; up-right on the north-up plan) to the bottom of the stair, then south-east
 * (down-right) to the party wall. The garden room is cut back behind it; a door in the first arm
 * (./openings.ts) links the room to the stair. Both arms rise to the ground slab's underside, which
 * spans the well here, except where the second arm passes under the four rear-hall steps
 * (../rear-hall/stair.ts): there it stops at the rear-hall floor, so the steps sit on it (owner).
 */
export const stairwellSouth = wall(
  "wall-stairwell-south-basement",
  pt(coreW, extRightY),
  pt(stairBottomX, extRightY),
  { thickness: partT, height: wallH, justification: "right" }, // body north, into the well
);
const stepsHallSouthY = face(bathLeft, "north"); // the four steps' hall, between the bathroom wall
const stepsHallNorthY = face(spine, "south"); //    and the stair spine
const stairwellWestOpts = { thickness: partT, justification: "left" } as const; // body west, along the stair
export const stairwellWest = wall(
  "wall-stairwell-west-basement",
  pt(stairBottomX, extRightY),
  pt(stairBottomX, stepsHallSouthY),
  { ...stairwellWestOpts, height: wallH },
);
const stairwellWestUnderSteps = wall(
  "wall-stairwell-west-under-steps-basement",
  pt(stairBottomX, stepsHallSouthY),
  pt(stairBottomX, stepsHallNorthY),
  { ...stairwellWestOpts, height: extensionH },
);
const stairwellWestLanding = wall(
  "wall-stairwell-west-landing-basement",
  pt(stairBottomX, stepsHallNorthY),
  pt(stairBottomX, partyIn),
  { ...stairwellWestOpts, height: wallH },
);

// ── Traced plan positions ────────────────────────────────────────────────────
export const hallRightY = mm(7000); //     hallway right wall, left guest bedroom's left wall
// The small (left, first) guest bedroom is 3100 wide x 2440 deep mm (owner): its rear wall line is
// 450 + 3100 + 175 = 3725, and the bedroom divide sits one depth below the hallway right wall's
// face (6825 - 2440 - 175 = 4210). The right bedroom and the shower room keep their traced front
// wall at 3000, so the left bedroom is wider than the right and the corridor steps at the divide.
export const leftBedRearX = mm(3725);
// The shower room is 1500 wide x 2500 deep mm (owner): its front wall is the central partition's
// front face (4650) minus 1500 = 3150; its left wall is the right breast's face (600) plus 2500 =
// 3100.
export const showerFrontX = mm(3150); //    right guest bedroom's rear wall, the shower room's front wall
export const bedroomDivideY = mm(4210); // wall between the two guest bedrooms
export const showerLeftY = mm(3100); //   shower room's left wall

const inner = { thickness: partT, height: wallH };

// ── Internal walls ───────────────────────────────────────────────────────────
// Central partition, stacking on the ground floor's living/bedroom partition: same face line
// (partitionX) and same body side (towards the rear), so the two walls align vertically. The garden
// room is behind it.
export const central = wall("wall-central-basement", pt(partitionX, partyIn), pt(partitionX, endIn), {
  ...inner,
  justification: "left",
});
const centralFront = face(central, "west");

// Hallway right wall runs plan west→east with the body on its right (into the left bedroom). It
// stops at the left bedroom's rear wall so the corridor passes the first corner openly, not blocked
// by it.
export const hallRight = wall("wall-hall-right-basement", pt(frontIn, hallRightY), pt(leftBedRearX, hallRightY), {
  ...inner,
  justification: "right",
});
// The corridor's front edge wall runs straight down past both bedrooms to the shower. Bedroom 2 is
// L-shaped: its rear-left leg reaches this wall, so its door sits flush with the corridor.
export const leftBedRear = wall(
  "wall-left-bed-rear-basement",
  pt(leftBedRearX, hallRightY),
  pt(leftBedRearX, add(showerLeftY, partT)),
  { ...inner, justification: "right" },
);
export const bedroomDivide = wall(
  "wall-bedroom-divide-basement",
  pt(frontIn, bedroomDivideY),
  pt(leftBedRearX, bedroomDivideY),
  { ...inner, justification: "left" },
);
// The end wall is thickened masonry along its whole length, like the ground floor bedroom's
// breastBedroom: a breast on the end wall's inner face, uniform from front wall to rear wall, that
// stands out to the same face as the ground floor's (../shared.ts).
export const breastRight = wall("wall-breast-right-basement", pt(frontIn, endIn), pt(rearIn, endIn), {
  thickness: breastProjection,
  height: wallH,
  justification: "left",
});
export const showerFront = wall(
  "wall-shower-front-basement",
  pt(showerFrontX, add(showerLeftY, partT)),
  pt(showerFrontX, face(breastRight, "north")),
  { ...inner, justification: "right" },
);
export const showerLeft = wall(
  "wall-shower-left-basement",
  pt(showerFrontX, showerLeftY),
  pt(centralFront, showerLeftY),
  { ...inner, justification: "left" },
);

export const walls = [
  party,
  partyExt,
  end,
  front,
  rear,
  extRear,
  extRight,
  stairwellSouth,
  stairwellWest,
  stairwellWestUnderSteps,
  stairwellWestLanding,
  central,
  hallRight,
  leftBedRear,
  bedroomDivide,
  showerFront,
  showerLeft,
  breastRight,
];
