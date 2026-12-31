/**
 * Elmstead's two attic dormers, one in each slope, their front walls in line with the knee walls
 * (./layout.ts). The 2 m windows, each as wide as its dormer, the gabled roofs and the front walls'
 * line are the owner's; the gable's 32° pitch and the ridge just under the main ridge are traced
 * from the owner's photo of the rear dormer, and the two dormers are taken to match. The gable runs
 * back until its ridge meets the host roof, just under the main ridge. Each is placed by its front
 * face's plan position: `upSlope` is measured on the roof's top surface, so it is the plan distance
 * from the eaves plus the roof's horizontal offset there, over cos(pitch).
 *
 * The front height is the dormer's 1400 mm: 100 mm below the window, and originally 100 mm above it.
 * The window is 1.3 m tall (owner, 31 December 2026), filling that head within the same dormer. The
 * depth is chosen so the gable's level eave meets the host roof at the back (depth = frontHeight /
 * sin p). The window sits above the host roof's top surface at the front face, so its sill is about
 * 1.25 m above the attic floor, and the gable's ridge stays just under the main ridge.
 */
import { deg, dormer, mm, sub, type Mm } from "../../../src/backend/model/index.js";
import { dormerWindow as dormerWindowType, frontDormerWindow as frontDormerWindowType } from "../components/index.js";
import { atticFrontEaves, atticRoofThickness, coreD } from "../shared.js";
import { front, rear } from "./roof.js";
import {
  dormerCheekT,
  dormerWidth,
  dormerWindowWidth,
  frontDormerLeftY,
  frontDormerFromEaves,
  rearDormerFromEaves,
  rearDormerRightY,
  type DormerBack,
} from "./layout.js";

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

const windowHeight = mm(1300);
const windowSill = mm(100);
const frontHeight = mm(1400); // the owner's dormer size; 100 mm below the window and its original 100 mm head
const size = {
  width: dormerWidth,
  frontHeight,
  wallThickness: dormerCheekT,
  roofThickness: mm(150),
};
const gable = { kind: "gabled" as const, pitch: deg(32) };
const dormerWindow = {
  width: dormerWindowWidth,
  height: windowHeight,
  sillHeight: windowSill,
  externalSill: false, // dormer windows sit in the gable front, without a sill board
  component: dormerWindowType,
};

/** Slope offset and depth for a dormer whose front face is `fromEaves` in plan from the eaves line; `back` is from it too. */
function onSlope(pitch: number, fromEaves: number): { upSlope: Mm; depth: Mm; back: DormerBack } {
  const p = rad(pitch);
  const t = atticRoofThickness;
  const upSlope = mm(Math.round((fromEaves + t * Math.sin(p)) / Math.cos(p)));
  const depth = mm(Math.round(size.frontHeight / Math.sin(p)));
  const topBack = fromEaves + depth * Math.cos(p);
  return { upSlope, depth, back: { topX: topBack, undersideX: topBack + t * Math.sin(p) } };
}

const frontSlope = onSlope(front.pitch, frontDormerFromEaves);
const rearSlope = onSlope(rear.pitch, rearDormerFromEaves);

/** Where the front dormer's back meets the roof, in plan x, for the wall that runs into it. */
export const frontDormerBack: DormerBack = {
  topX: atticFrontEaves.x + frontSlope.back.topX,
  undersideX: atticFrontEaves.x + frontSlope.back.undersideX,
};

export const dormers = [
  // The front plane's eaves run from the party wall towards the end wall, so along the eaves is
  // measured from coreD.
  dormer(
    "dormer-front-attic",
    front,
    { alongEaves: sub(coreD, frontDormerLeftY), upSlope: frontSlope.upSlope },
    { ...size, depth: frontSlope.depth },
    gable,
    { ...dormerWindow, component: frontDormerWindowType },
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
