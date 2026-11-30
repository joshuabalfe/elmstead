/**
 * The main roof: a dual-pitch roof on the attic, its ridge parallel to the street (plan north–south),
 * sloping down to the front (plan east) and the rear (plan west). The party walls are its gable ends,
 * shared with the neighbours. Its heights are relative to the attic floor.
 *
 * The rear roofline is lower than the front. The listing photos show it: from the garden (photo 13)
 * the rear slope comes down to just over the first-floor windows, lower than the neighbours', and
 * inside, bedroom 2's ceiling (photo 11) and the bathroom's (photo 16) are flat at the front and
 * slope down to the rear wall. So the front slope rests on the front wall at the attic floor, and
 * the rear slope on the shorter rear wall, below the attic floor: it passes down through the attic
 * floor's level and gives the rear rooms their sloped ceilings. The ridge is close to the middle,
 * front to back: the user puts it about 1 m forward of centre at most, so the rear slope is longer
 * and a little shallower than the front.
 *
 *          rear (x = 0)                      ridge     front (x = frontOut)
 *                                             /\
 *          attic floor ------- +------------/----\-----+  front eaves at the attic floor
 *                 first floor /  rear, shallower         ▏
 *              rear eaves    +   and lower               ▏
 *
 * ESTIMATES: the front pitch, the rear eaves height (from the photos), the ridge's offset (the
 * user's upper bound), and the thickness. No gutter overhang is modelled.
 */
import { deg, mm, pt, roof, roofPlane } from "../../../src/backend/model/index.js";
import { atticFloorH, ceilingH, frontOut, northOut } from "../shared.js";

const rad = (d: number) => (d * Math.PI) / 180;

/** ESTIMATE: the front slope, a slate roof of a Pembroke terrace, typically 35–45°. */
export const frontPitch = deg(40);
/** ESTIMATE: the rear wall's top above the first floor, just over the rear windows' heads (photo 13). */
export const rearEavesAboveFirst = mm(2000);
/** ESTIMATE: how far forward of the middle, front to back, the ridge sits (user: "around 1 m at most"). */
const ridgeOffset = mm(1000);
/** ESTIMATE: rafters, battens and slate. */
const roofThickness = mm(200);

/** The rear eaves relative to the attic floor: below it. */
const rearEavesHeight = mm(rearEavesAboveFirst - atticFloorH);

// The ridge's height follows from the front slope, and the rear pitch from the ridge, so the two
// planes meet exactly.
const tanFront = Math.tan(rad(frontPitch));
export const ridgeX = mm(Math.round(frontOut / 2) + ridgeOffset);
const ridgeUnderside = (frontOut - ridgeX) * tanFront;
export const rearPitch = deg((Math.atan((ridgeUnderside - rearEavesHeight) / ridgeX) * 180) / Math.PI);
const tanRear = Math.tan(rad(rearPitch));
/** The ridge's underside above the attic floor, rounded down so the gables' peak stays under it (./walls.ts). */
export const ridgeHeight = mm(Math.floor(ridgeUnderside));

/** The rear slope's underside above the first floor at plan x, rounded down so a wall under it stays clear. */
export const rearUndersideAboveFirst = (x: number) => mm(Math.floor(rearEavesAboveFirst + x * tanRear));
/** Where the rear slope's underside reaches the first floor's ceiling, in plan x from the rear wall's outer face. */
export const rearCeilingX = (ceilingH - rearEavesAboveFirst) / tanRear;
/**
 * Where the rear slope's underside rises through the attic floor, rounded up: the attic floor and
 * its gables start here, and behind it the first floor's party walls follow the slope (../first/walls.ts).
 */
export const atticFloorRearX = mm(Math.ceil((atticFloorH - rearEavesAboveFirst) / tanRear));

/** Rising from the rear wall's outer face (x = 0): its eaves run plan south, so it rises to plan east. */
export const rearPlane = roofPlane(
  "roof-main-rear",
  [pt(mm(0), mm(0)), pt(ridgeX, mm(0)), pt(ridgeX, northOut), pt(mm(0), northOut)],
  {
    eaves: { start: pt(mm(0), northOut), end: pt(mm(0), mm(0)) },
    eavesHeight: rearEavesHeight,
    pitch: rearPitch,
    thickness: roofThickness,
  },
);

/** Rising from the front wall's outer face: its eaves run plan north, so it rises to plan west. */
export const frontPlane = roofPlane(
  "roof-main-front",
  [pt(ridgeX, mm(0)), pt(frontOut, mm(0)), pt(frontOut, northOut), pt(ridgeX, northOut)],
  {
    eaves: { start: pt(frontOut, mm(0)), end: pt(frontOut, northOut) },
    eavesHeight: mm(0),
    pitch: frontPitch,
    thickness: roofThickness,
  },
);

export const roofs = [roof("roof-main", [rearPlane, frontPlane], { name: "Main roof" })];
