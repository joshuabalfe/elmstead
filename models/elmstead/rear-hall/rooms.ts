/** The rear hall's room, the L of the lower straight hall and the extension's west strip. */
import { face, pt, type Room } from "../../../src/backend/model/index.js";
import { coreW } from "../shared.js";
import { bathLeft, spine } from "../ground/walls.js";
import { stepsBottomX, stairStripWestX } from "./layout.js";
import { extRightNorth, partyIn } from "./walls.js";

const hallSouthY = face(bathLeft, "north"); // the bathroom's left wall, the straight hall's south edge
const hallNorthY = face(spine, "south"); //   the stair spine, the straight hall's north edge

/** The rear hall's floor: the lower hall where the four steps land, then the extension's west strip. */
export const rearHallOutline = [
  pt(stepsBottomX, hallSouthY),
  pt(coreW, hallSouthY),
  pt(coreW, extRightNorth),
  pt(stairStripWestX, extRightNorth),
  pt(stairStripWestX, partyIn),
  pt(coreW, partyIn),
  pt(coreW, hallNorthY),
  pt(stepsBottomX, hallNorthY),
];

export const rooms: Room[] = [{ id: "room-rear-hall", name: "Rear hall", outline: rearHallOutline }];
