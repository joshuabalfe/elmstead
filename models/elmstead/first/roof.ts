/**
 * The front bay's roof: a small hipped roof over the canted bay, three planes rising from the bay
 * walls' tops back to the front wall's outer face (x = 0), one over each side. They share one pitch,
 * so each hip runs from an outer corner of the bay to the front wall, meeting it a side's length
 * along from where that side starts: the corner's distance from the front and from its side are then
 * equal, so the two planes meet there at the same height (the roof check confirms it, within 1 mm,
 * after rounding to whole millimetres).
 *
 *   front wall (x = 0)   bayLeftY  hipLeft     hipRight  bayRightY
 *                            +--------+-----------+--------+
 *                             \  left  \  front  /  right /
 *                              +--------+-------+--------+   x = bayOutX
 *
 * The pitch and thickness are provisional (lead over timber, shallow), pending the owner's view.
 */
import { add, deg, mm, pt, roof, roofPlane, sub, type Mm, type Point } from "../../../src/backend/model/index.js";
import { bayFrontLeftY, bayFrontRightY, bayLeftY, bayOutX, bayRightY, wallH } from "./walls.js";

/** Provisional: a shallow hipped bay roof. */
const bayRoofPitch = deg(30);
const bayRoofThickness = mm(100);
/** The bay's walls stop 150 mm under the room's ceiling (./walls.ts); the roof rests on them. */
const bayEaves = sub(wallH, mm(150));

const sideLength = (from: Point, to: Point): Mm => mm(Math.round(Math.hypot(to.x - from.x, to.y - from.y)));

const wallLeft = pt(mm(0), bayLeftY);
const outerLeft = pt(bayOutX, bayFrontLeftY);
const outerRight = pt(bayOutX, bayFrontRightY);
const wallRight = pt(mm(0), bayRightY);
// Where each hip meets the front wall: a side's length along it, inwards from that side's start.
const hipLeft = pt(mm(0), sub(bayLeftY, sideLength(wallLeft, outerLeft)));
const hipRight = pt(mm(0), add(bayRightY, sideLength(wallRight, outerRight)));

const plane = (id: string, outline: Point[], eaves: { start: Point; end: Point }) =>
  roofPlane(id, outline, { eaves, eavesHeight: bayEaves, pitch: bayRoofPitch, thickness: bayRoofThickness });

// Each eaves line runs so that its left is inside the bay, where the plane rises.
export const bayRoof = roof(
  "roof-bay",
  [
    plane("roof-bay-front", [outerLeft, outerRight, hipRight, hipLeft], { start: outerLeft, end: outerRight }),
    plane("roof-bay-left", [wallLeft, outerLeft, hipLeft], { start: wallLeft, end: outerLeft }),
    plane("roof-bay-right", [outerRight, wallRight, hipRight], { start: outerRight, end: wallRight }),
  ],
  { name: "Bay roof" },
);
