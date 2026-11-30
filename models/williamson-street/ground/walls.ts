/**
 * Ground floor walls. The front room (living) and rear room (dining) are open to each other through
 * an arch in the cross wall; the hall runs front to back on the north side, past the stair, to the
 * kitchen in the single-storey outrigger.
 */
import { add, mm, pt, sub, wall, type Mm, type Point } from "../../../src/backend/model/index.js";
import {
  ceilingH,
  crossX,
  frontIn,
  frontOut,
  frontT,
  kitchenOut,
  kitchenSouthOut,
  kitchenT,
  northIn,
  northOut,
  partT,
  partyT,
  rearIn,
  rearRoomD,
  rearT,
  southIn,
} from "../shared.js";
import { kitchenEavesHeight, kitchenTopAt, kitchenUndersideAt } from "./roof.js";

const h = ceilingH;
const ext = (id: string, start: Point, end: Point, thickness: Mm) =>
  wall(id, start, end, { thickness, height: h, justification: "left" });
const part = (id: string, start: Point, end: Point) => wall(id, start, end, { thickness: partT, height: h });

/** Living room width 3.7 m (listing), so the hall is 1.03 m. */
export const livingW = mm(3700);
/** Dining room width 2.82 m (listing). */
export const diningW = mm(2820);

export const hallWallY = add(add(southIn, livingW), mm(50)); // centreline, 100 mm
export const diningWallY = add(add(southIn, diningW), mm(50)); // centreline, 100 mm

// External walls, counter-clockwise with the body on the left (inside).
export const partySouth = ext("wall-party-south", pt(mm(0), mm(0)), pt(frontOut, mm(0)), partyT);
export const front = ext("wall-front", pt(frontOut, southIn), pt(frontOut, northIn), frontT);
export const partyNorth = ext("wall-party-north", pt(frontOut, northOut), pt(mm(0), northOut), partyT);
export const rear = ext("wall-rear", pt(mm(0), northIn), pt(mm(0), southIn), rearT);

// Kitchen outrigger: the party wall carries on along the north side; the rear and south walls face the yard.
// Its lean-to roof (./roof.ts) falls from the north wall to the south wall, so the north wall rises
// beside the roof's high edge, flush with its top surface; the rear (west) wall's top follows the
// slope's underside; and the south wall is the eaves, at ceiling height.
export const kitchenNorth = wall("wall-kitchen-north", pt(mm(0), northOut), pt(kitchenOut, northOut), {
  thickness: partyT,
  height: kitchenTopAt(northIn),
  justification: "left",
});
export const kitchenRear = wall("wall-kitchen-rear", pt(kitchenOut, northIn), pt(kitchenOut, kitchenSouthOut), {
  thickness: kitchenT,
  profile: [
    { along: mm(0), up: kitchenUndersideAt(northIn) },
    { along: sub(northIn, kitchenSouthOut), up: kitchenEavesHeight },
  ],
  justification: "left",
});
export const kitchenSouth = ext(
  "wall-kitchen-south",
  pt(kitchenOut, kitchenSouthOut),
  pt(mm(0), kitchenSouthOut),
  kitchenT,
);

// Internal walls.
/** Front room / rear room, from the south party wall to the hall wall's far face. */
export const cross = part("wall-cross", pt(crossX, southIn), pt(crossX, add(hallWallY, mm(50))));
const crossEast = add(crossX, mm(50));
const crossWest = sub(crossX, mm(50));
/** Living room / hall, from the cross wall to the front wall. */
export const hall = part("wall-hall", pt(crossEast, hallWallY), pt(frontIn, hallWallY));
/** Dining room / rear hall, from the rear wall to the cross wall. */
export const dining = part("wall-dining-hall", pt(rearIn, diningWallY), pt(crossWest, diningWallY));

export const walls = [
  partySouth,
  front,
  partyNorth,
  rear,
  kitchenNorth,
  kitchenRear,
  kitchenSouth,
  cross,
  hall,
  dining,
];

// Sanity: the cross wall's west face is the rear room's depth from the rear wall.
if (crossWest !== add(rearIn, rearRoomD)) throw new Error("cross wall is not at the rear room's depth");
