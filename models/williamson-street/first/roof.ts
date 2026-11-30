/**
 * The main roof: a dual-pitch roof over the first floor, its ridge parallel to the street (plan
 * north–south), sloping down to the front (plan east) and the rear (plan west). The party walls are
 * its gable ends, shared with the neighbours.
 *
 * The rear roofline is lower than the front. The listing photos show it: from the garden (photo 13)
 * the rear slope comes down to just over the first-floor windows, lower than the neighbours', and
 * inside, bedroom 2's ceiling (photo 11) and the bathroom's (photo 16) are flat at the front and
 * slope down to the rear wall. So the front slope rests on the front wall at the ceiling height,
 * and the rear slope on the shorter rear wall. The ridge is close to the middle, front to back: the
 * user puts it about 1 m forward of centre at most, so the rear slope is longer and a little
 * shallower than the front, and reaches the flat ceiling's height part way into the rear rooms.
 *
 *          rear (x = 0)                    ridge     front (x = frontOut)
 *               \                          /\          /
 *                \  rear, shallower       /  \ front  /
 *                 +  eaves lower         /    +------+   eaves at ceiling height
 *
 * ESTIMATES: the front pitch, the rear eaves height (from the photos), the ridge's offset (the
 * user's upper bound), and the thickness. No gutter overhang is modelled.
 */
import { deg, mm, pt, roof, roofPlane } from "../../../src/backend/model/index.js";
import { ceilingH, frontOut, northOut } from "../shared.js";

const rad = (d: number) => (d * Math.PI) / 180;

/** ESTIMATE: the front slope, a slate roof of a Pembroke terrace, typically 35–45°. */
export const frontPitch = deg(40);
/** ESTIMATE: the rear wall's top, just over the first-floor rear windows' heads (photo 13). */
export const rearEavesHeight = mm(2000);
/** ESTIMATE: how far forward of the middle, front to back, the ridge sits (user: "around 1 m at most"). */
const ridgeOffset = mm(1000);
/** ESTIMATE: rafters, battens and slate. */
const roofThickness = mm(200);

// The ridge's height follows from the front slope, and the rear pitch from the ridge, so the two
// planes meet exactly.
const tanFront = Math.tan(rad(frontPitch));
export const ridgeX = mm(Math.round(frontOut / 2) + ridgeOffset);
const ridgeUnderside = ceilingH + (frontOut - ridgeX) * tanFront;
export const rearPitch = deg((Math.atan((ridgeUnderside - rearEavesHeight) / ridgeX) * 180) / Math.PI);
/** The ridge's underside above the first floor, rounded down so the gables' peak stays under it (./walls.ts). */
export const ridgeHeight = mm(Math.floor(ridgeUnderside));

/** Where the rear slope's underside reaches the ceiling height, in plan x from the rear wall's outer face. */
export const rearCeilingX = (ceilingH - rearEavesHeight) / Math.tan(rad(rearPitch));

/** The rear slope's underside above the first floor at plan x, rounded down so a wall under it stays clear. */
export const rearUndersideAt = (x: number) => mm(Math.floor(rearEavesHeight + x * Math.tan(rad(rearPitch))));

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
    eavesHeight: ceilingH,
    pitch: frontPitch,
    thickness: roofThickness,
  },
);

export const roofs = [roof("roof-main", [rearPlane, frontPlane], { name: "Main roof" })];
