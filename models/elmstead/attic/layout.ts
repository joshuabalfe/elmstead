/**
 * Elmstead attic layout, traced from the owner's attic plan: knee walls in front of the eaves on
 * both slopes, a gabled dormer in each knee wall, a landing at the head of the attic stair, a
 * shower room and three attic rooms. The drawing is not to scale (about 7.1 mm per px across and
 * 8.2 mm per px front to back), so every position here is traced and provisional, rounded to
 * 25 mm, except where it is snapped to the stair well or the stair spine below. The owner gave the
 * knee walls' 900 mm height, running straight along each slope with the dormers' front walls in
 * line with them, the dormers' 2 m windows, each the dormer's width, their gabled roofs, and the
 * rooms' flat 2.4 m ceiling.
 *
 * The rooms have a flat ceiling at atticFloor.ceilingHeight and follow the roof's underside below
 * it, so a partition that runs front to back (across the slope) has a profile: up from its knee
 * wall's height to the ceiling, flat, then down again towards the rear eaves. Partitions that run
 * along the slope stand at the lower of the ceiling and the roof underside at their face.
 */
import { add, divRound, mm, pt, scale, sub, wall, type Mm, type Wall } from "../../../src/backend/model/index.js";
import {
  atticFloor,
  atticFrontEaves,
  atticRearEaves,
  atticRidgeX,
  atticSlopes,
  coreW,
  partT,
  rearT,
  studT,
} from "../shared.js";
import { bayFrontLeftY, bayFrontRightY, partyIn, endIn, stairArrivalX, stairRightY } from "../first/walls.js";
import { spineY } from "../ground/walls.js";

const ceiling = atticFloor.ceilingHeight;

const { front: frontSlope, rear: rearSlope } = atticSlopes;
/** The roof's underside at a plan x, above the attic floor: up from each eaves to the ridge. */
export const undersideAt = (x: number): number =>
  x <= atticRidgeX
    ? atticFrontEaves.height + ((x - atticFrontEaves.x) * frontSlope.rise) / frontSlope.run
    : atticRearEaves.height + ((atticRearEaves.x - x) * rearSlope.rise) / rearSlope.run;
/** The plan x on a slope at which the underside is at `height` above the attic floor. */
export const slopeXAt = (height: number, slope: "front" | "rear"): number =>
  slope === "front"
    ? atticFrontEaves.x + ((height - atticFrontEaves.height) * frontSlope.run) / frontSlope.rise
    : atticRearEaves.x - ((height - atticRearEaves.height) * rearSlope.run) / rearSlope.rise;
/** The room height at a plan x: the ceiling, or the roof underside where that is lower. */
const headAt = (x: number): Mm => mm(Math.floor(Math.min(ceiling, undersideAt(x))));

// Where the underside meets the ceiling on each slope.
const ceilingFrontX = slopeXAt(ceiling, "front");
const ceilingRearX = slopeXAt(ceiling, "rear");

/**
 * A profile for a wall running towards the rear (+x) from x0 to x1: the room height at each end
 * and wherever the ceiling meets the slope in between. `flatTo` holds the ceiling height up to a
 * plan x (inside a dormer), then drops to the underside over `dropTo`.
 */
function acrossSlope(x0: number, x1: number, flat?: { to: number; dropTo: number }): Wall["profile"] {
  const xs = new Set<number>([x0, x1]);
  for (const x of [ceilingFrontX, ceilingRearX]) if (x > x0 && x < x1) xs.add(Math.round(x));
  let points = [...xs].sort((a, b) => a - b).map((x) => ({ x, up: headAt(x) }));
  if (flat) {
    points = points.filter((p) => p.x > flat.dropTo || p.x === x0);
    points.splice(1, 0, { x: flat.to, up: ceiling }, { x: flat.dropTo, up: headAt(flat.dropTo) });
    points[0] = { x: x0, up: ceiling };
  }
  return points.map((p) => ({ along: mm(p.x - x0), up: p.up }));
}

// ── Traced positions ─────────────────────────────────────────────────────────
// Knee walls: the faces towards the eaves, where the roof underside is at the knee walls' height
// (owner: about 900 mm in both large rooms). The dormers' front walls stand on the same lines, so
// each knee wall runs straight along its slope, the rear one as far as the stair well.
export const kneeHeight = mm(900);
export const kneeFrontX = mm(Math.round(slopeXAt(kneeHeight, "front")));
export const kneeRearX = mm(Math.round(slopeXAt(kneeHeight, "rear")));
export const kneeT = studT;
// The inner face of the short wall along the rear that carries the wall plate (./walls.ts).
export const rearPlateIn = sub(coreW, rearT);
const kneeFrontIn = add(kneeFrontX, kneeT);

// The front dormer is centred over the first-floor bay and the rear dormer is in line with it
// (owner). Each is as wide as its 2 m window (owner): the window fills the front wall between the
// cheeks.
export const dormerWindowWidth = mm(2000);
export const dormerCheekT = studT;
export const dormerWidth = add(dormerWindowWidth, scale(dormerCheekT, 2));
export const frontDormerCentreY = divRound(add(bayFrontLeftY, bayFrontRightY), 2);
const rearDormerCentreY = frontDormerCentreY; // the rear dormer is in line with the front one (owner)
export const frontDormerRightY = sub(frontDormerCentreY, divRound(dormerWidth, 2));
export const frontDormerLeftY = add(frontDormerRightY, dormerWidth);
export const rearDormerRightY = sub(rearDormerCentreY, divRound(dormerWidth, 2));
export const rearDormerLeftY = add(rearDormerRightY, dormerWidth);
// Each dormer's front wall fills the gap in its knee wall; its outer face, in plan from its slope's
// eaves line (the front one at the parapet's inner face):
export const frontDormerFromEaves = sub(kneeFrontX, atticFrontEaves.x);
export const rearDormerFromEaves = sub(atticRearEaves.x, kneeRearX);
const frontDormerIn = add(kneeFrontX, dormerCheekT);

// The wall between the small attic room and the front attic room runs into the front dormer, its
// centreline halfway across the dormer (owner), so each room has half its window.
export const smallRoomRightY = sub(frontDormerCentreY, divRound(partT, 2)); // front-room face
export const smallRoomRightFaceY = add(smallRoomRightY, partT);

// The landing's front wall, with the shower-room and small-room doors in it.
export const landingFrontX = mm(3700);
export const landingFrontFaceX = add(landingFrontX, partT);
// The short wall at the landing's right end, with the front attic room's door.
export const landingRightY = mm(4350); // front-room face
export const landingRightFaceY = add(landingRightY, partT);
// The wall between the two large attic rooms.
export const roomsWallX = mm(4725);
export const roomsWallFaceX = add(roomsWallX, partT);
// The shower room's right wall.
export const showerRightY = mm(5750); // small-room face (owner: 250 mm nearer the party wall than traced)
export const showerRightFaceY = add(showerRightY, partT);
// The landing's left wall stands over the stair spine, and the shower room's rear wall on the
// attic well's front edge.
export const landingLeftY = spineY;
export const landingLeftFaceY = add(spineY, partT);
export const showerRearFaceX = stairArrivalX;
export const showerRearX = sub(stairArrivalX, partT);
// The wall along the well's right edge, from the rooms wall to the rear eaves.
export const wellRightY = stairRightY;
export const wellRightFaceY = sub(stairRightY, partT);

// ── Walls ────────────────────────────────────────────────────────────────────
const kneeFrontH = headAt(kneeFrontX);
const kneeRearH = headAt(kneeRearX);

// Knee walls, either side of each dormer; the dormer's own front wall fills the gap.
export const kneeFrontRight = wall(
  "wall-knee-front-right-attic",
  pt(kneeFrontX, endIn),
  pt(kneeFrontX, frontDormerRightY),
  {
    thickness: kneeT,
    height: kneeFrontH,
    justification: "right",
  },
);
export const kneeFrontLeft = wall(
  "wall-knee-front-left-attic",
  pt(kneeFrontX, frontDormerLeftY),
  pt(kneeFrontX, partyIn),
  {
    thickness: kneeT,
    height: kneeFrontH,
    justification: "right",
  },
);
export const kneeRearRight = wall("wall-knee-rear-right-attic", pt(kneeRearX, endIn), pt(kneeRearX, rearDormerRightY), {
  thickness: kneeT,
  height: kneeRearH,
  justification: "left",
});
export const kneeRearLeft = wall(
  "wall-knee-rear-left-attic",
  pt(kneeRearX, rearDormerLeftY),
  pt(kneeRearX, wellRightFaceY),
  {
    thickness: kneeT,
    height: kneeRearH,
    justification: "left",
  },
);

// Into the front dormer: at the ceiling as far as the dormer's back, then under the roof.
export interface DormerBack {
  /** Plan x of the dormer's back face on the host's top surface. */
  topX: number;
  /** Plan x where the host's cut edge meets its underside. */
  undersideX: number;
}
export const smallRoomRight = (back: DormerBack): Wall =>
  wall("wall-small-room-right-attic", pt(frontDormerIn, smallRoomRightY), pt(landingFrontFaceX, smallRoomRightY), {
    thickness: partT,
    profile: acrossSlope(frontDormerIn, landingFrontFaceX, {
      to: Math.round(back.topX),
      dropTo: Math.round(back.undersideX),
    }),
    justification: "left",
  });

export const landingFront = wall(
  "wall-landing-front-attic",
  pt(landingFrontX, smallRoomRightFaceY),
  pt(landingFrontX, landingLeftFaceY),
  {
    thickness: partT,
    height: headAt(landingFrontX),
    justification: "right",
  },
);
export const landingRight = wall(
  "wall-landing-right-attic",
  pt(landingFrontFaceX, landingRightFaceY),
  pt(roomsWallX, landingRightFaceY),
  {
    thickness: partT,
    height: headAt(roomsWallX),
    justification: "right",
  },
);
export const roomsWall = wall("wall-attic-rooms", pt(roomsWallX, endIn), pt(roomsWallX, wellRightFaceY), {
  thickness: partT,
  height: headAt(roomsWallFaceX),
  justification: "right",
});
export const showerRight = wall(
  "wall-shower-right-attic",
  pt(kneeFrontIn, showerRightFaceY),
  pt(landingFrontX, showerRightFaceY),
  {
    thickness: partT,
    profile: acrossSlope(kneeFrontIn, landingFrontX),
    justification: "right",
  },
);
export const landingLeft = wall(
  "wall-landing-left-attic",
  pt(landingFrontFaceX, landingLeftY),
  pt(showerRearX, landingLeftY),
  {
    thickness: partT,
    profile: acrossSlope(landingFrontFaceX, showerRearX),
    justification: "left",
  },
);
export const showerRear = wall(
  "wall-shower-rear-attic",
  pt(showerRearFaceX, landingLeftY),
  pt(showerRearFaceX, partyIn),
  {
    thickness: partT,
    height: headAt(showerRearFaceX),
    justification: "left",
  },
);
// Runs on past the rear knee wall to the rear plate wall, closing the well off from the eaves space.
export const wellRight = wall("wall-well-right-attic", pt(roomsWallX, wellRightY), pt(rearPlateIn, wellRightY), {
  thickness: partT,
  profile: acrossSlope(roomsWallX, rearPlateIn),
  justification: "right",
});
