/**
 * First floor doors and windows. Positions traced from the floorplan (PROVISIONAL); sizes and sill
 * heights are ESTIMATES.
 */
import { centredOn, door, face, mid, mm, sub, window, type Opening } from "../../../src/backend/model/index.js";
import { internalDoor, upvcWindow } from "../components.js";
import { northIn, southIn, stairSouthY } from "../shared.js";
import { bathFront, bed1Bed3Y, bed2Bath, bed2Lower, cross, cupboardSouth, front, rear } from "./walls.js";

const bedDoor = { width: mm(686), height: mm(1980) }; // 2'3" × 6'6"
/** The bedroom windows are 1 m wide (the user); heights and sills are ESTIMATES. */
const sash = { width: mm(1000), height: mm(1300), sillHeight: mm(800) };
/** ESTIMATE: the rear windows sit just under the lower rear eaves (photos 11 and 13), so they are shorter. */
const rearSash = { width: mm(1000), height: mm(1200), sillHeight: mm(700) };
/** The landing window, which looks out over the kitchen roof (../ground/roof.ts checks it clears). */
export const landingWindow = { width: mm(800), height: mm(1000), sillHeight: mm(900) };
const along = (startY: number, y: number) => mm(y - startY); // offset along a wall running plan north

export const openings: Opening[] = [
  // Front: one window to each front bedroom, centred on the room.
  window("window-bed1", front, centredOn(front, mid(southIn, mm(bed1Bed3Y - 50)), sash.width), upvcWindow, sash),
  window("window-bed3", front, centredOn(front, mid(mm(bed1Bed3Y + 50), northIn), sash.width), upvcWindow, sash),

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
