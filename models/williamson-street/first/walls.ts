/**
 * First floor walls, over the main house only (the kitchen outrigger is single-storey). Bedrooms 1
 * and 3 at the front; bedroom 2, the bathroom and the stair at the rear; the landing between.
 * Positions traced from the floorplan, room sizes from the listing: PROVISIONAL.
 */
import { add, mm, pt, sub, wall, type Mm, type Point } from "../../../src/backend/model/index.js";
import { atticFloorRearX, rearCeilingX, rearEavesAboveFirst, rearUndersideAboveFirst } from "../attic/roof.js";
import {
  atticFloorH,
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
const part = (id: string, start: Point, end: Point, thickness: Mm = partT) =>
  wall(id, start, end, { thickness, height: h });
const half = (t: Mm) => mm(t / 2);

// ── Room sizes (listing, PROVISIONAL) ───────────────────────────────────────────────────────
export const bed1W = mm(2800); // bedroom 1, 3.58 × 2.8 m
export const bed2W = mm(2180); // bedroom 2, 3.43 × 2.18 m
export const bathW = mm(1420); // bathroom, 2.44 × 1.42 m
export const bathD = mm(2440);
/**
 * Bedroom 2's door sits in a recess off the landing. Its depth is the short return of the bathroom's
 * front wall into bedroom 2, 420 mm (the user, from the building; the floorplan traced 280).
 */
export const bed2RecessD = mm(420);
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
 * The external walls rise past the ceiling to the attic floor, where the roof and the attic's
 * gables take over (../attic/). At the rear, the roof's rear slope comes down below the attic floor
 * (../attic/roof.ts), so the party walls' tops follow its underside from the rear wall's lower eaves
 * up to where it passes through the attic floor, then run level. The south wall runs rear to front
 * and the north wall front to rear, so their profiles are mirrored.
 */
const rearToFront = [
  { along: mm(0), up: rearEavesAboveFirst },
  { along: atticFloorRearX, up: atticFloorH },
  { along: frontOut, up: atticFloorH },
];
const frontToRear = [
  { along: mm(0), up: atticFloorH },
  { along: sub(frontOut, atticFloorRearX), up: atticFloorH },
  { along: frontOut, up: rearEavesAboveFirst },
];
const party = (id: string, start: Point, end: Point, profile: typeof rearToFront) =>
  wall(id, start, end, { thickness: partyT, profile, justification: "left" });
export const partySouth = party("wall-first-party-south", pt(mm(0), mm(0)), pt(frontOut, mm(0)), rearToFront);
/** The front wall carries the roof's front eaves, at the attic floor. */
export const front = wall("wall-first-front", pt(frontOut, southIn), pt(frontOut, northIn), {
  thickness: frontT,
  height: atticFloorH,
  justification: "left",
});
export const partyNorth = party("wall-first-party-north", pt(frontOut, northOut), pt(mm(0), northOut), frontToRear);
/** The rear wall stops at the rear slope's lower eaves (../attic/roof.ts). */
export const rear = wall("wall-first-rear", pt(mm(0), northIn), pt(mm(0), southIn), {
  thickness: rearT,
  height: rearEavesAboveFirst,
  justification: "left",
});

/**
 * A partition running plan east from the rear wall's inner face, under the rear slope: its top
 * follows the slope's underside until that reaches the ceiling height, then stays level.
 */
export const underRearSlope = (id: string, start: Point, end: Point, thickness: Mm = partT) => {
  const length = end.x - start.x;
  // Rounded up, so the wall reaches the ceiling height only where the slope is already above it.
  const flatFrom = Math.max(0, Math.min(length, Math.ceil(rearCeilingX - start.x)));
  const profile = [
    { along: mm(0), up: rearUndersideAboveFirst(start.x) },
    ...(flatFrom > 0 && flatFrom < length ? [{ along: mm(flatFrom), up: h }] : []),
    { along: mm(length), up: flatFrom < length ? h : rearUndersideAboveFirst(end.x) },
  ];
  return wall(id, start, end, { thickness, profile });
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
