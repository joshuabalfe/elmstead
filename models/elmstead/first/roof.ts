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
 * For the gutter, each outer edge runs out past its eaves by the gutter overhang (../shared.ts). The
 * eaves lines stay on the walls' tops, so the slope continues down past them. Pushing two edges out
 * by the same distance keeps their corner on the hip line, so the hips simply extend outwards.
 *
 * The pitch and thickness are provisional (lead over timber, shallow), pending the owner's view.
 */
import { add, deg, mm, pt, roof, roofPlane, sub, type Mm, type Point } from "../../../src/backend/model/index.js";
import { gutterOverhang } from "../shared.js";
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

// ── Gutter overhang: each outer edge pushed out, away from the bay ──────────────────────────────
type Line = { at: { x: number; y: number }; dir: { x: number; y: number } };

/** The line through a→b moved `by` to its right (looking from a to b): outside the bay, for these edges. */
function pushedRight(a: Point, b: Point, by: number): Line {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l = Math.hypot(dx, dy);
  return { at: { x: a.x + (dy / l) * by, y: a.y - (dx / l) * by }, dir: { x: dx, y: dy } };
}

/** Where two lines cross, to the nearest millimetre. */
function crossing(p: Line, q: Line): Point {
  const det = p.dir.x * q.dir.y - p.dir.y * q.dir.x;
  const t = ((q.at.x - p.at.x) * q.dir.y - (q.at.y - p.at.y) * q.dir.x) / det;
  return pt(mm(Math.round(p.at.x + p.dir.x * t)), mm(Math.round(p.at.y + p.dir.y * t)));
}

const frontWallLine: Line = { at: { x: 0, y: 0 }, dir: { x: 0, y: 1 } };
const leftEdge = pushedRight(wallLeft, outerLeft, gutterOverhang);
const frontEdge = pushedRight(outerLeft, outerRight, gutterOverhang);
const rightEdge = pushedRight(outerRight, wallRight, gutterOverhang);
const wallLeftOut = crossing(leftEdge, frontWallLine);
const outerLeftOut = crossing(leftEdge, frontEdge);
const outerRightOut = crossing(frontEdge, rightEdge);
const wallRightOut = crossing(rightEdge, frontWallLine);

const plane = (id: string, outline: Point[], eaves: { start: Point; end: Point }) =>
  roofPlane(id, outline, { eaves, eavesHeight: bayEaves, pitch: bayRoofPitch, thickness: bayRoofThickness });

// Each eaves line runs so that its left is inside the bay, where the plane rises. The outlines run
// out to the pushed-out edges; the eaves lines stay on the walls.
export const bayRoof = roof(
  "roof-bay",
  [
    plane("roof-bay-front", [outerLeftOut, outerRightOut, hipRight, hipLeft], { start: outerLeft, end: outerRight }),
    plane("roof-bay-left", [wallLeftOut, outerLeftOut, hipLeft], { start: wallLeft, end: outerLeft }),
    plane("roof-bay-right", [outerRightOut, wallRightOut, hipRight], { start: outerRight, end: wallRight }),
  ],
  { name: "Bay roof" },
);
