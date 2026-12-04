/**
 * Attic doors, all off the landing, each traced from the owner's attic plan and swinging into its
 * room. Sizes are the first floor's internal doors. The plan's radiators are not modelled.
 */
import { door, m, mm, sub, type Opening } from "../../../src/backend/model/index.js";
import { wallLength } from "../../../src/shared/geometry/wall.js";
import { internalDoor } from "../components/index.js";
import { landingFront, landingRight, roomsWall } from "./layout.js";

const internal = { width: mm(768), height: m(2.1) };
// The front attic room's door fills its short wall, leaving equal jambs.
const landingRightJamb = mm(Math.floor((wallLength(landingRight) - internal.width) / 2));

export const openings: Opening[] = [
  // The landing's front wall runs towards the party wall; its left side is the small room and the
  // shower room. Both doors hinge at their end-wall side.
  door("door-small-room-attic", landingFront, mm(1025), internalDoor, internal, { hinge: "start", side: "left" }),
  door("door-shower-attic", landingFront, mm(2300), internalDoor, internal, { hinge: "start", side: "left" }),
  // The short wall at the landing's right end runs towards the rear; its right side is the room.
  door("door-front-room-attic", landingRight, landingRightJamb, internalDoor, internal, {
    hinge: "start",
    side: "right",
  }),
  // The rear attic room's door, at the top of the rooms wall, just past the landing's right wall.
  door("door-rear-room-attic", roomsWall, sub(mm(4600), roomsWall.start.y), internalDoor, internal, {
    hinge: "start",
    side: "right",
  }),
];
