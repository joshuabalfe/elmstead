/**
 * The rear hall's room: the floor under the main half landing, where both lower stairs arrive, and
 * the strip west of it where the four steps land. The ten-step stair is a notch cut out of the
 * landing's north-east corner.
 */
import { face, pt, type Room } from "../../../src/backend/model/index.js";
import { bathLeft, spine, spineEndX } from "../ground/walls.js";
import { stairBandSouthY, stairBottomX, stepsBottomX } from "./layout.js";
import { extRearIn, extRightNorth, partyIn } from "./walls.js";

const hallSouthY = face(bathLeft, "north"); // the bathroom's left wall, the straight hall's south edge
const hallNorthY = face(spine, "south"); //   the stair spine, the straight hall's north edge

/** The rear hall's floor: the lower hall, then under the half landing, less the north-east stair. */
export const rearHallOutline = [
  pt(stepsBottomX, hallSouthY),
  pt(spineEndX, hallSouthY),
  pt(spineEndX, extRightNorth),
  pt(extRearIn, extRightNorth),
  pt(extRearIn, stairBandSouthY),
  pt(stairBottomX, stairBandSouthY),
  pt(stairBottomX, partyIn),
  pt(spineEndX, partyIn),
  pt(spineEndX, hallNorthY),
  pt(stepsBottomX, hallNorthY),
];

export const rooms: Room[] = [{ id: "room-rear-hall", name: "Rear hall", outline: rearHallOutline }];
