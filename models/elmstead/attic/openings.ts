/**
 * Attic doors, all off the landing, each traced from the owner's attic plan and swinging into its
 * room, then two roof windows. Door sizes are the first floor's internal doors. The plan's radiators
 * are not modelled.
 */
import {
  door,
  m,
  mm,
  roofWindow,
  slopeLength,
  sub,
  wallLength,
  type Opening,
} from "../../../src/backend/model/index.js";
import { internalDoor, roofWindow as roofWindowType } from "../components/index.js";
import { atticFrontEaves, atticRoofPitch, coreD, coreW } from "../shared.js";
import {
  kneeFrontX,
  kneeT,
  landingFront,
  landingFrontX,
  landingLeftY,
  landingRight,
  roomsWall,
  showerRightFaceY,
  showerRightY,
  wellRightY,
} from "./layout.js";
import { partyIn, stairArrivalX, stairLeftY } from "../first/walls.js";
import { front, rear } from "./roof.js";

const internal = { width: mm(768), height: m(2.1) };
// The shower room's, the small room's and the rear room's doors stand this far from each room's
// south corner (owner). The plan is drawn to true north, so south is towards the party wall: the
// far end of each of these walls, which all run from the end wall towards the party wall.
const nib = mm(100);
/** The offset that puts a door's far jamb `nib` short of a point `to` along its wall. */
const before = (to: number) => mm(Math.round(to - nib - internal.width));
// The front attic room's door fills its short wall, leaving equal jambs.
const landingRightJamb = mm(Math.floor((wallLength(landingRight) - internal.width) / 2));

// Two Velux roof windows (owner: one in the shower room, one above the stair). Both are provisional:
// the owner has not given the size (a common Velux MK04, 780 × 980) or the positions. A roof window
// is placed on its plane's slope: `alongEaves` from the eaves line's start and `upSlope` from the
// eaves line, both measured on the slope. Plan x relates to the slope by the plane's pitch.
const velux = { width: mm(780), height: mm(980) };

// The shower room runs from the front knee wall to the landing's front wall, wholly under the front
// slope. Its window is centred across the room and front to back (owner: fairly central, about eye
// line), where the roof's underside is about 2 m above the floor.
const showerCentreY = (showerRightFaceY + partyIn) / 2;
const showerCentreX = (kneeFrontX + kneeT + landingFrontX) / 2;
export const showerRoofWindow = roofWindow(
  "roof-window-shower-attic",
  front,
  {
    // The front plane's eaves run from the party wall (y = coreD) towards the end wall.
    alongEaves: mm(Math.round(coreD - showerCentreY - velux.width / 2)),
    upSlope: mm(Math.round(slopeLength(showerCentreX - atticFrontEaves.x, atticRoofPitch.front) - velux.height / 2)),
  },
  roofWindowType,
  velux,
  { name: "Shower room roof window" },
);

// The attic stair's well is open to the rear slope: the window is centred across the well and half
// way along it, between the rear eaves and the well's front edge.
const wellCentreY = (wellRightY + stairLeftY) / 2;
const wellCentreX = (coreW + stairArrivalX) / 2;
export const stairRoofWindow = roofWindow(
  "roof-window-stair-attic",
  rear,
  {
    // The rear plane's eaves run along x = coreW from the end wall (y = 0).
    alongEaves: mm(Math.round(wellCentreY - velux.width / 2)),
    upSlope: mm(Math.round(slopeLength(coreW - wellCentreX, atticRoofPitch.rear) - velux.height / 2)),
  },
  roofWindowType,
  velux,
  { name: "Stair roof window" },
);

export const openings: Opening[] = [
  // The small room's and the shower room's doors, in the landing's front wall, open into their rooms
  // and hinge at each room's south corner, which is plan north (the swing's compass words name plan
  // axes; see the nib note above).
  door("door-small-room-attic", landingFront, before(sub(showerRightY, landingFront.start.y)), internalDoor, internal, {
    opensInto: "west",
    hingeAt: "north",
  }),
  // The landing's left wall meets this wall's landing face short of its end, so the shower door's
  // nib is measured from that wall's face, clear of it on both sides.
  door("door-shower-attic", landingFront, before(sub(landingLeftY, landingFront.start.y)), internalDoor, internal, {
    opensInto: "west",
    hingeAt: "north",
  }),
  // The short wall at the landing's right end: the door opens into the front room.
  door("door-front-room-attic", landingRight, landingRightJamb, internalDoor, internal, {
    opensInto: "south",
    hingeAt: "west",
  }),
  // The rear attic room's door, off the landing by the room's south corner (plan north) at the stair
  // well.
  door("door-rear-room-attic", roomsWall, before(wallLength(roomsWall)), internalDoor, internal, {
    opensInto: "east",
    hingeAt: "north",
  }),
  showerRoofWindow,
  stairRoofWindow,
];
