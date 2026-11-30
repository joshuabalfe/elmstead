/**
 * First floor: three bedrooms, bathroom and landing over the main house, with the main roof over
 * them (./roof.ts).
 *
 * The floor is three slab pieces around the stairwell, because a slab outline is a simple polygon:
 * the main floor, and two bands over the rear and north party walls where the well meets them, so
 * the ground walls' tops still join this floor's walls.
 */
import { mm, pt, type Polygon, type Storey } from "../../../src/backend/model/index.js";
import {
  firstElevation,
  firstFloorStructure,
  frontOut,
  northIn,
  northOut,
  rearIn,
  stairSouthY,
  stairTopX,
} from "../shared.js";
import { openings } from "./openings.js";
import { roofs } from "./roof.js";
import { rooms } from "./rooms.js";
import { walls } from "./walls.js";

const piece = (id: string, name: string, outline: Polygon) => ({
  id,
  name,
  outline,
  thickness: firstFloorStructure,
  elevationOffset: mm(0),
});

export const first: Storey = {
  id: "storey-first",
  name: "First floor",
  elevation: firstElevation,
  walls,
  openings,
  slabs: [
    piece("slab-first", "First floor", [
      pt(mm(0), mm(0)),
      pt(frontOut, mm(0)),
      pt(frontOut, northOut),
      pt(stairTopX, northOut),
      pt(stairTopX, stairSouthY),
      pt(mm(0), stairSouthY),
    ]),
    piece("slab-first-north-band", "First floor, over the north party wall", [
      pt(mm(0), northIn),
      pt(stairTopX, northIn),
      pt(stairTopX, northOut),
      pt(mm(0), northOut),
    ]),
    piece("slab-first-rear-band", "First floor, over the rear wall", [
      pt(mm(0), stairSouthY),
      pt(rearIn, stairSouthY),
      pt(rearIn, northIn),
      pt(mm(0), northIn),
    ]),
  ],
  rooms,
  stairs: [],
  roofs,
};
