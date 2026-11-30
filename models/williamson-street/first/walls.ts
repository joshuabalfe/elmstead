/**
 * First floor walls, over the main house only (the kitchen outrigger is single-storey). Bedrooms 1
 * and 3 at the front; bedroom 2, the bathroom and the stair at the rear; the landing between.
 * Positions traced from the floorplan, room sizes from the listing: PROVISIONAL.
 */
import { add, mm, pt, sub, wall, type Mm, type Point } from "../../../src/backend/model/index.js";
import { rearCeilingX, rearEavesHeight, rearUndersideAt, ridgeHeight, ridgeX } from "./roof.js";
import {
  ceilingH,
  crossX,
  cupboardT,
  frontIn,
  frontOut,
  frontT,
  northIn,
  northOut,
  partT,
  partyT,
  rearIn,
  rearT,
  southIn,
} from "../shared.js";

const h = ceilingH;
const ext = (id: string, start: Point, end: Point, thickness: Mm) =>
  wall(id, start, end, { thickness, height: h, justification: "left" });
const part = (id: string, start: Point, end: Point, thickness: Mm = partT) =>
  wall(id, start, end, { thickness, height: h });
const half = (t: Mm) => mm(t / 2);

// ── Room sizes (listing, PROVISIONAL) ───────────────────────────────────────────────────────
export const bed1W = mm(2800); // bedroom 1, 3.58 × 2.8 m
export const bed2W = mm(2180); // bedroom 2, 3.43 × 2.18 m
export const bathW = mm(1420); // bathroom, 2.44 × 1.42 m
export const bathD = mm(2440);
/** Bedroom 2's door sits in a recess 280 mm deep off the landing (traced). */
export const bed2RecessD = mm(280);
/** Airing cupboard in the bathroom's front-north corner, housing the boiler (traced, ESTIMATE size). */
export const cupboardD = mm(700);
export const cupboardW = mm(600);

// ── Derived lines ───────────────────────────────────────────────────────────────────────────
export const bed1Bed3Y = add(add(southIn, bed1W), half(partT));
export const bed2WallY = add(add(southIn, bed2W), half(partT)); // bedroom 2 / bathroom
export const bathNorthY = add(add(add(southIn, bed2W), partT), add(bathW, half(partT))); // bathroom / stair
export const bathFrontX = add(add(rearIn, bathD), half(partT));
export const bed2LowerY = sub(bed2WallY, bed2RecessD); // bedroom 2 / landing, beside the recess
const crossWest = sub(crossX, half(partT));
const bathFrontWest = sub(bathFrontX, half(partT));
const bathFrontEast = add(bathFrontX, half(partT));
const bathNorthSouth = sub(bathNorthY, half(partT));
export const cupboardWestX = sub(bathFrontWest, add(cupboardD, half(cupboardT)));
export const cupboardSouthY = sub(bathNorthSouth, add(cupboardW, half(cupboardT)));

// ── External walls ──────────────────────────────────────────────────────────────────────────
/**
 * The party walls are the roof's gable ends: their top edge follows its underside, from the rear
 * wall's lower eaves up to the ridge, nearer the front, and down to the front wall at ceiling height
 * (./roof.ts). The south wall runs rear to front and the north wall front to rear, so their profiles
 * are mirrored.
 */
const rearToFront = [
  { along: mm(0), up: rearEavesHeight },
  { along: ridgeX, up: ridgeHeight },
  { along: frontOut, up: h },
];
const frontToRear = [
  { along: mm(0), up: h },
  { along: sub(frontOut, ridgeX), up: ridgeHeight },
  { along: frontOut, up: rearEavesHeight },
];
const party = (id: string, start: Point, end: Point, profile: typeof rearToFront) =>
  wall(id, start, end, { thickness: partyT, profile, justification: "left" });
export const partySouth = party("wall-first-party-south", pt(mm(0), mm(0)), pt(frontOut, mm(0)), rearToFront);
export const front = ext("wall-first-front", pt(frontOut, southIn), pt(frontOut, northIn), frontT);
export const partyNorth = party("wall-first-party-north", pt(frontOut, northOut), pt(mm(0), northOut), frontToRear);
/** The rear wall stops at the rear slope's lower eaves (./roof.ts). */
export const rear = wall("wall-first-rear", pt(mm(0), northIn), pt(mm(0), southIn), {
  thickness: rearT,
  height: rearEavesHeight,
  justification: "left",
});

/**
 * A partition running plan east from the rear wall's inner face, under the rear slope: its top
 * follows the slope's underside until that reaches the ceiling height, then stays level.
 */
const underRearSlope = (id: string, start: Point, end: Point) => {
  const length = end.x - start.x;
  // Rounded up, so the wall reaches the ceiling height only where the slope is already above it.
  const flatFrom = Math.max(0, Math.min(length, Math.ceil(rearCeilingX - start.x)));
  const profile = [
    { along: mm(0), up: rearUndersideAt(start.x) },
    ...(flatFrom > 0 && flatFrom < length ? [{ along: mm(flatFrom), up: h }] : []),
    { along: mm(length), up: flatFrom < length ? h : rearUndersideAt(end.x) },
  ];
  return wall(id, start, end, { thickness: partT, profile });
};

// ── Internal walls ──────────────────────────────────────────────────────────────────────────
/** Front bedrooms / landing and rear rooms, the full width. */
export const cross = part("wall-first-cross", pt(crossX, southIn), pt(crossX, northIn));
const crossEast = add(crossX, half(partT));
export const bed1Bed3 = part("wall-first-bed1-bed3", pt(crossEast, bed1Bed3Y), pt(frontIn, bed1Bed3Y));
/** Bedroom 2 / bathroom, from the rear wall to the bathroom's front wall. */
export const bed2Bath = underRearSlope("wall-first-bed2-bath", pt(rearIn, bed2WallY), pt(bathFrontWest, bed2WallY));
/** Bathroom front wall, onto the landing; it also closes bedroom 2's recess. */
export const bathFront = part(
  "wall-first-bath-front",
  pt(bathFrontX, sub(bed2LowerY, half(partT))),
  pt(bathFrontX, add(bathNorthY, half(partT))),
);
/** Bathroom / stairwell, from the rear wall to the bathroom's front wall. */
export const bathNorth = underRearSlope("wall-first-bath-north", pt(rearIn, bathNorthY), pt(bathFrontWest, bathNorthY));
/** Bedroom 2 / landing, from the recess to the cross wall: holds bedroom 2's door. */
export const bed2Lower = part("wall-first-bed2-landing", pt(bathFrontEast, bed2LowerY), pt(crossWest, bed2LowerY));
/** Airing cupboard: two stud walls in the bathroom's front-north corner. */
export const cupboardWest = part(
  "wall-first-cupboard-west",
  pt(cupboardWestX, add(cupboardSouthY, half(cupboardT))),
  pt(cupboardWestX, bathNorthSouth),
  cupboardT,
);
export const cupboardSouth = part(
  "wall-first-cupboard-south",
  pt(sub(cupboardWestX, half(cupboardT)), cupboardSouthY),
  pt(bathFrontWest, cupboardSouthY),
  cupboardT,
);

export const walls = [
  partySouth,
  front,
  partyNorth,
  rear,
  cross,
  bed1Bed3,
  bed2Bath,
  bathFront,
  bathNorth,
  bed2Lower,
  cupboardWest,
  cupboardSouth,
];
