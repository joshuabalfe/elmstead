/**
 * Elmstead's two attic dormers, one in each slope, their front walls standing on the knee-wall
 * lines (./layout.ts). The 2 m windows, each as wide as its dormer, and the gabled roofs are the
 * owner's; the heights, the window's height and sill, and the gable pitch are provisional. Each is placed by its front face's plan
 * position: `upSlope` is measured on the roof's top surface, so it is the plan distance from the
 * eaves plus the roof's horizontal offset there, over cos(pitch).
 *
 * The front height is chosen so the gable's level eave clears the 2.4 m ceiling, and the depth so
 * that eave meets the host roof at the back (depth = frontHeight / sin p). The window has to sit
 * above the host roof's top surface at the front face, so on this pitch its sill is about 1.6 m
 * above the attic floor.
 */
import { deg, dormer, mm, sub, type Mm } from "../../../src/backend/model/index.js";
import { framedWindow } from "../components/index.js";
import { atticRoofThickness, coreD, coreW } from "../shared.js";
import { front, rear } from "./roof.js";
import {
  dormerCheekT,
  dormerWidth,
  dormerWindowWidth,
  frontDormerLeftY,
  kneeFrontX,
  kneeRearX,
  rearDormerRightY,
  type DormerBack,
} from "./layout.js";

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

const size = {
  width: dormerWidth,
  frontHeight: mm(1000),
  wallThickness: dormerCheekT,
  roofThickness: mm(150),
};
const gable = { kind: "gabled" as const, pitch: deg(35) };
const dormerWindow = { width: dormerWindowWidth, height: mm(800), sillHeight: mm(100), component: framedWindow };

/** Slope offset and depth for a dormer whose front face is `fromEaves` in plan from the eaves line. */
function onSlope(pitch: number, fromEaves: number): { upSlope: Mm; depth: Mm; back: DormerBack } {
  const p = rad(pitch);
  const t = atticRoofThickness;
  const upSlope = mm(Math.round((fromEaves + t * Math.sin(p)) / Math.cos(p)));
  const depth = mm(Math.round(size.frontHeight / Math.sin(p)));
  const topBack = fromEaves + depth * Math.cos(p);
  return { upSlope, depth, back: { topX: topBack, undersideX: topBack + t * Math.sin(p) } };
}

const frontSlope = onSlope(front.pitch, kneeFrontX);
const rearSlope = onSlope(rear.pitch, sub(coreW, kneeRearX));

/** Where the front dormer's back meets the roof, in plan x, for the wall that runs into it. */
export const frontDormerBack = frontSlope.back;

export const dormers = [
  // The front plane's eaves run from the party wall towards the end wall, so along the eaves is
  // measured from coreD.
  dormer(
    "dormer-front-attic",
    front,
    { alongEaves: sub(coreD, frontDormerLeftY), upSlope: frontSlope.upSlope },
    { ...size, depth: frontSlope.depth },
    gable,
    dormerWindow,
    { name: "Front dormer" },
  ),
  dormer(
    "dormer-rear-attic",
    rear,
    { alongEaves: rearDormerRightY, upSlope: rearSlope.upSlope },
    { ...size, depth: rearSlope.depth },
    gable,
    dormerWindow,
    { name: "Rear dormer" },
  ),
];
