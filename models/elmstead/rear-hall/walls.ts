/**
 * The rear hall's walls, at the building's ground level (−600 mm, four steps below the lobby). The
 * extension's three walls move here from the ground floor: they run from this storey's floor to the
 * main half landing's top, so they close the 150 mm band beside its slab as the ground floor's did.
 *
 * The rear hall's west and south sides are open to the lower straight hall and the basement stair
 * well; only the extension's outside walls are built here.
 */
import { face, pt, sub, wall } from "../../../src/backend/model/index.js";
import {
  coreD,
  coreW,
  externalRuns,
  externalWall,
  mainHalfLanding,
  rearExteriorCovering,
  rearHallFloor,
} from "../shared.js";

/** Up to the main half landing's top, so this storey's walls meet that storey's. */
export const wallH = sub(mainHalfLanding.elevation, rearHallFloor.elevation);

export const partyExt = wall("wall-party-extension", externalRuns.party.start, pt(coreW, coreD), {
  thickness: externalRuns.party.thickness,
  height: wallH,
  justification: externalRuns.party.justification,
});
export const extRear = externalWall("wall-extension-rear", externalRuns.extRear, wallH, rearExteriorCovering);
export const extRight = externalWall("wall-extension-right", externalRuns.extRight, wallH, rearExteriorCovering);

export const partyIn = face(partyExt, "south");
export const extRearIn = face(extRear, "west");
export const extRightNorth = face(extRight, "north");

export const walls = [partyExt, extRear, extRight];
