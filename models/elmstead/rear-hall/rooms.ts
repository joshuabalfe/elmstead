/**
 * The rear hall's room: the floor under the main half landing, where both lower stairs arrive, and
 * the strip west of it where the four steps land. The ten-step stair's footprint is the whole north
 * band of the landing; it extends west under the main lower flight, outside the room.
 */
import { face, pt, type Room } from "../../../src/backend/model/index.js";
import { bathLeft, spine, spineEndX } from "../ground/walls.js";
import { stairBandSouthY, stairBottomX, stepsBottomX } from "./layout.js";
import { extRearIn, extRightNorth } from "./walls.js";

const hallSouthY = face(bathLeft, "north"); // the bathroom's left wall, the straight hall's south edge
const hallNorthY = face(spine, "south"); //   the stair spine, the straight hall's north edge

/** The rear hall's floor: the lower hall and the landing under the half landing, south of the stair. */
export const rearHallOutline = [
  pt(stepsBottomX, hallSouthY),
  pt(spineEndX, hallSouthY),
  pt(spineEndX, extRightNorth),
  pt(extRearIn, extRightNorth),
  pt(extRearIn, stairBandSouthY),
  // Under the spine's old line, from the basement stair's foot: the spine stops there on the floor above.
  pt(stairBottomX, stairBandSouthY),
  pt(stairBottomX, hallNorthY),
  pt(stepsBottomX, hallNorthY),
];

export const rooms: Room[] = [{ id: "room-rear-hall", name: "Rear hall", outline: rearHallOutline }];
