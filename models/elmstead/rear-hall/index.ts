/**
 * Elmstead's rear hall: the half landing between the basement and the ground floor, at the
 * building's ground level (−600 mm, four steps below the lobby; owner). The basement's ten-step
 * winder stair climbs to it from the east strip of the extension, and the straight hall's four steps
 * climb from it to the ground floor.
 *
 *   walls.ts     the extension's outside walls, moved down from the ground floor
 *   openings.ts  the rear-hall window
 *   rooms.ts     the rear hall and the lower straight hall
 *   stair.ts     the four steps up to the ground floor
 *   layout.ts    the plan positions the stairs, room and ground slab share
 *
 * It is ordered before the street storey, which shares its elevation, so the basement stair sees the
 * rear hall as the next storey up.
 */
import { slab, type Storey } from "../../../src/backend/model/index.js";
import { groundSlabT, rearHallFloor } from "../shared.js";
import { openings } from "./openings.js";
import { rearHallOutline, rooms } from "./rooms.js";
import { stairs } from "./stair.js";
import { walls } from "./walls.js";

export const rearHall: Storey = {
  id: "storey-rear-hall",
  name: "Rear hall",
  elevation: rearHallFloor.elevation,
  walls,
  openings,
  slabs: [slab("slab-rear-hall", rearHallOutline, { thickness: groundSlabT, name: "Rear hall floor" })],
  rooms,
  stairs,
};
