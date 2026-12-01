/**
 * First floor doors and windows. Positions traced from the floorplan (PROVISIONAL); sizes and sill
 * heights are ESTIMATES.
 */
import { add, centredOn, door, face, mid, mm, sub, window, type Opening } from "../../../src/backend/model/index.js";
import { internalDoor, sashWindow, upvcWindow } from "../components.js";
import { livingW, northIn, southIn, stairSouthY } from "../shared.js";
import { bathFront, bed2Bath, bed2Lower, cross, cupboardSouth, front, rear } from "./walls.js";

const bedDoor = { width: mm(686), height: mm(1980) }; // 2'3" × 6'6"
/** The front windows: sashes 1.1 m wide, 700 mm off the floor to a 2.2 m head (the user). */
const frontSash = { width: mm(1100), height: mm(1500), sillHeight: mm(700) };
/** Bedroom 2's window is 1.1 m wide (the user). ESTIMATE: the rear windows sit just under the lower rear eaves (photos 11 and 13), so they are shorter. */
const rearSash = { width: mm(1100), height: mm(1200), sillHeight: mm(700) };
/** The landing window, which looks out over the kitchen roof (../ground/roof.ts checks it clears). */
export const landingWindow = { width: mm(800), height: mm(1000), sillHeight: mm(900) };
const along = (startY: number, y: number) => mm(y - startY); // offset along a wall running plan north

export const openings: Opening[] = [
  // Front: one window to each front bedroom. Bedroom 1's is centred over the living room's window
  // (../ground/openings.ts), which is centred on the living room (the user).
  window(
    "window-bed1",
    front,
    centredOn(front, mid(southIn, add(southIn, livingW)), frontSash.width),
    sashWindow,
    frontSash,
  ),
  // Bedroom 3's window is over the front door, right against the north party wall (the user).
  window("window-bed3", front, sub(sub(northIn, southIn), frontSash.width), sashWindow, frontSash),

  // Rear: bedroom 2's window, from the corner against the bathroom wall (the user), and the landing window over
  // the stair. Both stop 100 mm under the rear wall's top, the lower eaves (../attic/roof.ts).
  window("window-bed2", rear, sub(northIn, face(bed2Bath, "south")), upvcWindow, rearSash),
  window(
    "window-landing",
    rear,
    centredOn(rear, mid(stairSouthY, northIn), landingWindow.width),
    upvcWindow,
    landingWindow,
  ),

  // Doors off the landing. The cross wall runs plan north, so "right" is the front (bedroom) side.
  door("door-bed1", cross, along(southIn, 2350), internalDoor, bedDoor, { hinge: "start", side: "right" }),
  door("door-bed3", cross, along(southIn, 4370), internalDoor, bedDoor, { hinge: "end", side: "right" }),
  // Bedroom 2's door, in its recess; the wall runs plan east, so "right" is bedroom 2 (plan south).
  door("door-bed2", bed2Lower, mm(100), internalDoor, bedDoor, { hinge: "end", side: "right" }),
  // Bathroom door: the wall runs plan north, so "left" is the bathroom (plan west).
  door("door-bath", bathFront, mm(sub(mm(2610), bathFront.start.y)), internalDoor, bedDoor, {
    hinge: "start",
    side: "left",
  }),
  // Airing cupboard door, opening into the bathroom (plan south of a wall running east).
  door(
    "door-cupboard",
    cupboardSouth,
    mm(140),
    internalDoor,
    { width: mm(500), height: mm(1980) },
    {
      hinge: "start",
      side: "right",
    },
  ),
];
