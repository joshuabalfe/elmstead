/**
 * Ground floor doors and windows. Positions are traced from the floorplan (PROVISIONAL); every size
 * and sill height is an ESTIMATE from the photos, since neither the listing nor the plan gives one.
 */
import { centredOn, door, doorway, mid, mm, window, type Opening } from "../../../src/backend/model/index.js";
import { externalDoor, internalDoor, sashWindow, upvcWindow } from "../components.js";
import { kitchenSouthIn, northIn, southIn } from "../shared.js";
import { cross, diningWallY, front, hall, hallWallY, kitchenRear, kitchenSouth, livingW, rear } from "./walls.js";

const frontDoor = { width: mm(800), height: mm(2000) };
const intDoor = { width: mm(762), height: mm(1980) }; // 2'6" × 6'6", usual in an old terrace
const backDoor = { width: mm(762), height: mm(2000) };
/** The living room window: a sash 1.1 m wide, 700 mm off the floor to a 2.2 m head (the user). */
const frontSash = { width: mm(1100), height: mm(1500), sillHeight: mm(700) };

const hallMidY = mid(mm(hallWallY + 50), northIn);
const livingMidY = mid(southIn, mm(southIn + livingW));
const diningMidY = mid(southIn, mm(diningWallY - 50));

export const openings: Opening[] = [
  // Front door, centred on the hall, hinged on the north (party-wall) side, opening in.
  door("door-front", front, centredOn(front, hallMidY, frontDoor.width), externalDoor, frontDoor, {
    opensInto: "west",
    hingeAt: "north",
  }),
  window("window-living", front, centredOn(front, livingMidY, frontSash.width), sashWindow, frontSash),

  // Living room door from the hall, near the cross wall, hinged on its front jamb, opening into the living room.
  door("door-living", hall, mm(700), internalDoor, intDoor, { opensInto: "south", hingeAt: "east" }),

  // The arch between living and dining rooms (round-headed in the photos; modelled square to its crown).
  doorway("doorway-living-dining", cross, centredOn(cross, mm(2150), mm(1500)), { width: mm(1500), height: mm(2300) }),

  // Dining room window in the rear wall, centred on the room, 1.1 m wide (the user).
  window("window-dining", rear, centredOn(rear, diningMidY, mm(1100)), upvcWindow, {
    width: mm(1100),
    height: mm(1400),
    sillHeight: mm(700),
  }),

  // Kitchen door through the rear wall, from the rear hall beside the foot of the stair.
  // Hinged on its south jamb, opening into the kitchen (the rear wall's outside, plan west).
  door("door-kitchen", rear, centredOn(rear, mm(diningWallY + 50 + 80 + 381), intDoor.width), internalDoor, intDoor, {
    opensInto: "west",
    hingeAt: "south",
  }),

  // Kitchen: window over the sink in the rear wall, back door to the yard in the south wall.
  window("window-kitchen", kitchenRear, centredOn(kitchenRear, mm(kitchenSouthIn + 1250), mm(1400)), upvcWindow, {
    width: mm(1400),
    height: mm(1050),
    sillHeight: mm(1050),
  }),
  door("door-back", kitchenSouth, centredOn(kitchenSouth, mm(-605), backDoor.width), externalDoor, backDoor, {
    opensInto: "north",
    hingeAt: "east",
  }),
];
