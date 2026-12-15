/**
 * Basement doors and windows: which component (../components), which wall, where along it, its
 * size, and which way doors swing. Internal doors follow the house's 768 mm standard; the entrance,
 * the garden room's patio pair and the reduced-height back door are glazed (../components/doors.ts).
 * Window sizes are typical (1.2 m on a 900 mm sill) except Bedroom 2's, which the owner measured.
 * The back door's "Reduced Height" is taken as 1.8 m. Positions are traced; widths chosen, not
 * measured, except the patio pair's 1.6 m from the owner.
 */
import {
  add,
  alongWall,
  centredOn,
  door,
  m,
  mid,
  mm,
  sub,
  wallLength,
  window,
  type Opening,
} from "../../../src/backend/model/index.js";
import { basementFrontDoor, glazedBackDoor, internalDoor, patioDoor, standardWindow } from "../components/index.js";
import { central, rear, extRight, leftBedRear, showerLeft, front, rearIn, stairwellSouth } from "./walls.js";

const doorH = m(2.1);
const internal = { width: mm(768), height: doorH };
const standard = { height: m(1.2), sillHeight: mm(900) };
const windowW = mm(1200);
const gardenDoor = { width: mm(800), height: doorH };
const backDoor = { width: mm(800), height: mm(1800) };

/**
 * The patio pair's plan y centres, each door 800 wide; they meet at 3150. The pair is 1.6 m wide
 * (owner, 10 December 2026): the extra 100 mm over the traced 1.5 m is all on the extension side,
 * so the opening's south edge keeps its position.
 */
const gardenDoorRightY = mm(2750);
const gardenDoorLeftY = mm(3550);

/**
 * The patio door pair's plan centre and overall width, which the garden steps from the patio face
 * exactly: the flight is the pair's width, lined up with the doors across the paving.
 */
export const patioDoorPair = {
  centreY: mid(gardenDoorRightY, gardenDoorLeftY),
  width: add(gardenDoor.width, gardenDoor.width),
};

export const openings: Opening[] = [
  // Opens in, hinged at the party-wall end.
  door(
    "door-hallway-basement",
    front,
    mm(150),
    basementFrontDoor,
    { width: mm(900), height: doorH },
    { opensInto: "east", hingeAt: "north" },
  ),
  window("window-guest-left-basement", front, centredOn(front, mm(5650), windowW), standardWindow, {
    ...standard,
    width: windowW,
  }),
  // Bedroom 2's window is 1650 wide (owner), set close to the divide wall it shares with Bedroom 1.
  window("window-guest-right-basement", front, centredOn(front, mm(3300), mm(1650)), standardWindow, {
    ...standard,
    width: mm(1650),
  }),

  // Opens into the garden room. Centred at the same height as Bedroom 2's door so the two face each other directly across the corridor.
  door("door-garden-basement", central, centredOn(central, mm(3700), internal.width), internalDoor, internal, {
    opensInto: "east",
    hingeAt: "north",
  }),
  // Both bedrooms open off the hallway through the corridor's front edge wall (leftBedRear), into
  // the bedroom. Bedroom 2's door is in its rear-left leg.
  door(
    "door-guest-left-basement",
    leftBedRear,
    centredOn(leftBedRear, mm(5500), internal.width),
    internalDoor,
    internal,
    { opensInto: "west", hingeAt: "south" },
  ),
  door(
    "door-guest-right-basement",
    leftBedRear,
    centredOn(leftBedRear, mm(3700), internal.width),
    internalDoor,
    internal,
    { opensInto: "west", hingeAt: "south" },
  ),
  // Opens into the shower room.
  door("door-shower-basement", showerLeft, centredOn(showerLeft, mm(4100), internal.width), internalDoor, internal, {
    opensInto: "south",
    hingeAt: "west",
  }),

  // A pair of doors to the outside, opening in.
  door("door-garden-right-basement", rear, centredOn(rear, gardenDoorRightY, gardenDoor.width), patioDoor, gardenDoor, {
    opensInto: "west",
    hingeAt: "south",
  }),
  door("door-garden-left-basement", rear, centredOn(rear, gardenDoorLeftY, gardenDoor.width), patioDoor, gardenDoor, {
    opensInto: "west",
    hingeAt: "north",
  }),

  // The reduced-height back door, in the extension's exposed side wall, 300 mm from the rear wall's
  // inner face, opening in.
  door(
    "door-back-basement",
    extRight,
    sub(sub(wallLength(extRight), mm(300)), backDoor.width),
    glazedBackDoor,
    backDoor,
    { opensInto: "north", hingeAt: "east" },
  ),

  // The door between the stair's well and the garden room, set 200 mm west of the rear wall's inner
  // face to leave a jamb. It opens into the garden room, folding back towards the wall.
  door(
    "door-stair-bottom-basement",
    stairwellSouth,
    add(alongWall(stairwellSouth, rearIn), mm(200)),
    internalDoor,
    internal,
    { opensInto: "south", hingeAt: "east" },
  ),
];
