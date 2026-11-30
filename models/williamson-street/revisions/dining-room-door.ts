/**
 * Williamson Street, dining room door. The user says the agent's floorplan is wrong here: there is
 * no door from the hall into the living room. The only door off the hall into the main rooms is
 * into the dining room, round the corner where the hall turns towards the rear.
 *
 *   +--------+---------------+-------------------+
 *   |Kitchen | stair▸ hall   ⌐   hall            |
 *   |        |------D--------+---------x---------+ front door
 *   +--------+ Dining  [arch]  Living room       |
 *            +-------------------------------------+
 *
 *   x  door-living goes: the hall wall is solid
 *   D  door-dining is added in the dining-room/hall wall, beside the cross wall
 *
 * The new door's position and size are ESTIMATES: a 762 mm door, its east jamb 100 mm from the
 * cross wall, hinged on that jamb and opening into the dining room.
 */
import { addTo, door, mm, remove, revise, sub } from "../../../src/backend/model/index.js";
import { internalDoor } from "../components.js";
import base from "../index.js";
import { dining } from "../ground/walls.js";

const width = mm(762);
const height = mm(1980);
/** The wall runs plan east, from the rear wall to the cross wall. */
const wallLen = sub(dining.end.x, dining.start.x);
const fromCrossWall = mm(100); // clear of the cross wall's face, room for the architrave

export default revise(base, [
  remove("door-living"),
  addTo("storey-ground", {
    openings: [
      // The wall runs plan east, so "right" is the dining room (plan south) and "end" the cross-wall jamb.
      door(
        "door-dining",
        dining,
        sub(sub(wallLen, fromCrossWall), width),
        internalDoor,
        { width, height },
        {
          hinge: "end",
          side: "right",
        },
      ),
    ],
  }),
]);
