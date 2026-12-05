/**
 * Attic doors, all off the landing, each traced from the owner's attic plan and swinging into its
 * room. Sizes are the first floor's internal doors. The plan's radiators are not modelled.
 */
import { door, m, mm, sub, type Opening } from "../../../src/backend/model/index.js";
import { wallLength } from "../../../src/shared/geometry/wall.js";
import { internalDoor } from "../components/index.js";
import { landingFront, landingLeftY, landingRight, roomsWall, showerRightY } from "./layout.js";

const internal = { width: mm(768), height: m(2.1) };
// The shower room's, the small room's and the rear room's doors stand this far from each room's
// south corner (owner). The plan is drawn to true north, so south is towards the party wall: the
// far end of each of these walls, which all run from the end wall towards the party wall.
const nib = mm(100);
/** The offset that puts a door's far jamb `nib` short of a point `to` along its wall. */
const before = (to: number) => mm(Math.round(to - nib - internal.width));
// The front attic room's door fills its short wall, leaving equal jambs.
const landingRightJamb = mm(Math.floor((wallLength(landingRight) - internal.width) / 2));

export const openings: Opening[] = [
  // The landing's front wall runs towards the party wall; its left side is the small room and the
  // shower room. Each door hinges at its room's south corner.
  door("door-small-room-attic", landingFront, before(sub(showerRightY, landingFront.start.y)), internalDoor, internal, {
    hinge: "end",
    side: "left",
  }),
  // The landing's left wall meets this wall's landing face short of its end, so the shower door's
  // nib is measured from that wall's face, clear of it on both sides.
  door("door-shower-attic", landingFront, before(sub(landingLeftY, landingFront.start.y)), internalDoor, internal, {
    hinge: "end",
    side: "left",
  }),
  // The short wall at the landing's right end runs towards the rear; its right side is the room.
  door("door-front-room-attic", landingRight, landingRightJamb, internalDoor, internal, {
    hinge: "start",
    side: "right",
  }),
  // The rear attic room's door, off the landing by the room's south corner at the stair well.
  door("door-rear-room-attic", roomsWall, before(wallLength(roomsWall)), internalDoor, internal, {
    hinge: "end",
    side: "right",
  }),
];
