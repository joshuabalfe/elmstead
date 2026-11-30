/**
 * Attic walls: the two party walls, the main roof's gable ends (./roof.ts). Each rises from the
 * attic floor where the rear slope passes up through it, to the ridge, and down to the front eaves
 * at the attic floor. Behind that point the slope is below the attic floor, and the first floor's
 * party walls carry it (../first/walls.ts). The south wall runs rear to front and the north wall
 * front to rear, so their profiles are mirrored.
 */
import { mm, pt, sub, wall, type Point } from "../../../src/backend/model/index.js";
import { frontOut, northOut, partyT } from "../shared.js";
import { atticFloorRearX, ridgeHeight, ridgeX } from "./roof.js";

const length = sub(frontOut, atticFloorRearX);
const rearToFront = [
  { along: mm(0), up: mm(0) },
  { along: sub(ridgeX, atticFloorRearX), up: ridgeHeight },
  { along: length, up: mm(0) },
];
const frontToRear = [
  { along: mm(0), up: mm(0) },
  { along: sub(frontOut, ridgeX), up: ridgeHeight },
  { along: length, up: mm(0) },
];
const gable = (id: string, start: Point, end: Point, profile: typeof rearToFront) =>
  wall(id, start, end, { thickness: partyT, profile, justification: "left" });

export const partySouth = gable("wall-attic-party-south", pt(atticFloorRearX, mm(0)), pt(frontOut, mm(0)), rearToFront);
export const partyNorth = gable(
  "wall-attic-party-north",
  pt(frontOut, northOut),
  pt(atticFloorRearX, northOut),
  frontToRear,
);

export const walls = [partySouth, partyNorth];
