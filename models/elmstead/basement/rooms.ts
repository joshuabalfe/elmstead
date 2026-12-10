/** Basement rooms, outlined along the faces of the walls around them (./walls.ts). */
import { face, pt, rectRoom, sub, type Room } from "../../../src/backend/model/index.js";
import { coreW, extRightY, partT } from "../shared.js";
import { stairBottomX } from "../rear-hall/layout.js";
import {
  bedroomDivide,
  breastRight,
  central,
  rearIn,
  extRear,
  extRight,
  hallRight,
  leftBedRear,
  partyIn,
  showerLeft,
  showerFront,
  frontIn,
  stairwellSouth,
  stairwellWest,
} from "./walls.js";

const extRearIn = face(extRear, "west");
const extRightNorth = face(extRight, "north");

export const rooms: Room[] = [
  // The long hallway: a simple L — in from the entrance, a right turn, then straight down to the
  // shower door. Its rear edge is the central partition's front face; its front edge is the left
  // bedroom's rear wall line, carried straight down past the divide.
  {
    id: "room-hallway-basement",
    name: "Hallway",
    outline: [
      pt(frontIn, partyIn),
      pt(face(central, "west"), partyIn),
      pt(face(central, "west"), face(showerLeft, "north")),
      pt(face(leftBedRear, "east"), face(showerLeft, "north")),
      pt(face(leftBedRear, "east"), face(hallRight, "north")),
      pt(frontIn, face(hallRight, "north")),
    ],
  },
  rectRoom("room-guest-left-basement", "Guest Bedroom 1", {
    west: frontIn,
    east: face(leftBedRear, "west"),
    south: face(bedroomDivide, "north"),
    north: face(hallRight, "south"),
  }),
  // Bedroom 2 is L-shaped: its front leg runs beside the shower room, and its rear-left leg reaches
  // the corridor's front edge wall so the door opens flush with the corridor.
  {
    id: "room-guest-right-basement",
    name: "Guest Bedroom 2",
    outline: [
      pt(frontIn, face(breastRight, "north")),
      pt(face(showerFront, "west"), face(breastRight, "north")),
      pt(face(showerFront, "west"), face(showerLeft, "north")),
      pt(face(leftBedRear, "west"), face(showerLeft, "north")),
      pt(face(leftBedRear, "west"), face(bedroomDivide, "south")),
      pt(frontIn, face(bedroomDivide, "south")),
    ],
  },
  rectRoom("room-shower-basement", "Shower Room", {
    west: face(showerFront, "east"),
    east: face(central, "west"),
    south: face(breastRight, "north"),
    north: face(showerLeft, "south"),
  }),
  // The L wall around the stair's foot (./walls.ts) cuts the room's north-east corner away along the
  // extension's south face line and the stair's west edge, leaving the fill clear of the well and its
  // doorway.
  {
    id: "room-garden-basement",
    name: "Garden Room",
    outline: [
      pt(face(central, "east"), face(breastRight, "north")),
      pt(rearIn, face(breastRight, "north")),
      pt(rearIn, extRightY),
      pt(sub(stairBottomX, partT), extRightY),
      pt(sub(stairBottomX, partT), partyIn),
      pt(face(central, "east"), partyIn),
    ],
  },
  // The stair's well, enclosed by the L wall and open east into the rear hall. It is modelled as a
  // room so the door in the L wall counts as an internal door and gets the panelled leaf.
  rectRoom("room-stairwell-basement", "Stair well", {
    west: face(stairwellWest, "east"),
    east: coreW,
    south: face(stairwellSouth, "north"),
    north: partyIn,
  }),
  // The extension: the reduced-height back door in its side wall and the stair's top. The stairwell's
  // L wall (./walls.ts) crosses the room's north band; the room outline follows the extension it
  // fills, stopping at the extRight wall's inner face so the door gap stays clear.
  rectRoom("room-rear-hall-basement", "Rear hall", {
    west: coreW,
    east: extRearIn,
    south: extRightNorth,
    north: partyIn,
  }),
];
