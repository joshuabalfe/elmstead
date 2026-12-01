/** First floor rooms, outlined along the wall faces. The landing wraps the stairwell, which is open. */
import { face, pt, rectRoom, type Room } from "../../../src/backend/model/index.js";
import { stairSouthY, stairTopX } from "../shared.js";
import {
  bathFront,
  bathNorth,
  bed1Bed3,
  bed2Bath,
  bed2Lower,
  cross,
  cupboardSouth,
  cupboardWest,
  front,
  partyNorth,
  partySouth,
  rear,
} from "./walls.js";

const southIn = face(partySouth, "north");
const northIn = face(partyNorth, "south");
const rearIn = face(rear, "east");
const frontIn = face(front, "west");
const crossW = face(cross, "west");
const crossE = face(cross, "east");
const bathW = face(bathFront, "west");
const bathE = face(bathFront, "east");

export const rooms: Room[] = [
  rectRoom("room-bed1", "Bedroom 1", { west: crossE, east: frontIn, south: southIn, north: face(bed1Bed3, "south") }),
  rectRoom("room-bed3", "Bedroom 3", { west: crossE, east: frontIn, south: face(bed1Bed3, "north"), north: northIn }),
  {
    id: "room-bed2",
    name: "Bedroom 2",
    outline: [
      pt(rearIn, southIn),
      pt(crossW, southIn),
      pt(crossW, face(bed2Lower, "south")),
      pt(bathW, face(bed2Lower, "south")),
      pt(bathW, face(bed2Bath, "south")),
      pt(rearIn, face(bed2Bath, "south")),
    ],
  },
  {
    id: "room-bathroom",
    name: "Bathroom",
    outline: [
      pt(rearIn, face(bed2Bath, "north")),
      pt(bathW, face(bed2Bath, "north")),
      pt(bathW, face(cupboardSouth, "south")),
      pt(face(cupboardWest, "west"), face(cupboardSouth, "south")),
      pt(face(cupboardWest, "west"), face(bathNorth, "south")),
      pt(rearIn, face(bathNorth, "south")),
    ],
  },
  rectRoom("room-airing-cupboard", "Airing cupboard", {
    west: face(cupboardWest, "east"),
    east: bathW,
    south: face(cupboardSouth, "north"),
    north: face(bathNorth, "south"),
  }),
  {
    id: "room-landing",
    name: "Landing",
    // Wraps the front and south of the stairwell, which the first floor's slab leaves open.
    outline: [
      pt(bathE, face(bed2Lower, "north")),
      pt(crossW, face(bed2Lower, "north")),
      pt(crossW, northIn),
      pt(stairTopX, northIn),
      pt(stairTopX, stairSouthY),
      pt(rearIn, stairSouthY),
      pt(rearIn, face(bathNorth, "north")),
      pt(bathE, face(bathNorth, "north")),
    ],
  },
];
