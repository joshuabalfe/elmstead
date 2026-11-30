/** Ground floor rooms, outlined along the wall faces. */
import { face, pt, rectRoom, type Room } from "../../../src/backend/model/index.js";
import { cross, dining, front, hall, kitchenRear, kitchenSouth, partyNorth, partySouth, rear } from "./walls.js";

const southIn = face(partySouth, "north");
const northIn = face(partyNorth, "south");
const rearIn = face(rear, "east");
const frontIn = face(front, "west");

export const rooms: Room[] = [
  rectRoom("room-living", "Living room", {
    west: face(cross, "east"),
    east: frontIn,
    south: southIn,
    north: face(hall, "south"),
  }),
  rectRoom("room-dining", "Dining room", {
    west: rearIn,
    east: face(cross, "west"),
    south: southIn,
    north: face(dining, "south"),
  }),
  {
    id: "room-hall",
    name: "Hall",
    outline: [
      pt(rearIn, face(dining, "north")),
      pt(face(cross, "west"), face(dining, "north")),
      pt(face(cross, "west"), face(hall, "north")),
      pt(frontIn, face(hall, "north")),
      pt(frontIn, northIn),
      pt(rearIn, northIn),
    ],
  },
  rectRoom("room-kitchen", "Kitchen", {
    west: face(kitchenRear, "east"),
    east: face(rear, "west"),
    south: face(kitchenSouth, "north"),
    north: northIn,
  }),
];
