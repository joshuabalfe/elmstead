/**
 * Elmstead's rear extension walls above the ground floor. The extension is split level: its floors
 * are the stair's half landings, so its walls stand on the half-landing storeys rather than the
 * main floors. The main half landing's walls rise to the attic half landing; the attic half
 * landing's walls rise to the extension roof, which continues the main rear slope from its eaves
 * line at the core's rear wall (coreW) down to the extension's eaves, so the roof runs in one plane
 * from the main ridge to a clean line.
 *
 * The rear hall below the main half landing carries the walls down to the building's ground level
 * (../rear-hall/walls.ts), and the basement below that (../basement/walls.ts).
 */
import { add, mm, pt, roof, roofPlane, sub, wall, type Mm, type Wall } from "../../src/backend/model/index.js";
import {
  atticFloor,
  atticHalfLanding,
  atticRearEaves,
  atticSlopes,
  atticRoofPitch,
  atticRoofThickness,
  coreD,
  coreW,
  extRearX,
  extRightY,
  externalRuns,
  externalWall,
  gutterOverhang,
  mainHalfLanding,
  rearExteriorCovering,
} from "./shared.js";

const party = externalRuns.party;
const extRight = externalRuns.extRight;
const extLength = sub(extRearX, coreW);

/** The main half landing's extension walls, flat-topped up to the attic half landing. */
const mainHeight = sub(atticHalfLanding.elevation, mainHalfLanding.elevation);
export const mainHalfLandingRear = externalWall(
  "wall-extension-rear-main-half-landing",
  externalRuns.extRear,
  mainHeight,
  rearExteriorCovering,
);
export const mainHalfLandingWalls: Wall[] = [
  wall("wall-party-extension-main-half-landing", party.start, pt(coreW, coreD), {
    thickness: party.thickness,
    height: mainHeight,
    justification: party.justification,
  }),
  mainHalfLandingRear,
  externalWall("wall-extension-right-main-half-landing", extRight, mainHeight, rearExteriorCovering),
];

// The roof's underside at a plan x, as a height above the attic half landing: the main rear slope's
// eaves line (the attic rear wall plate) at coreW, falling at the attic gable's pitch towards the
// extension's rear eaves, so the extension roof continues the main rear slope exactly.
const roofPitch = atticSlopes.rear.rise / atticSlopes.rear.run; // the attic's rear slope, rise per mm
const eavesTop = atticFloor.elevation + atticRearEaves.height;
export const roofAt = (x: number): Mm =>
  mm(Math.round(eavesTop - roofPitch * (x - coreW) - atticHalfLanding.elevation));
const eaves = roofAt(extRearX);

/** The attic half landing's extension walls, tapering with the roof. */
export const atticHalfLandingWalls: Wall[] = [
  wall("wall-party-extension-attic-half-landing", party.start, pt(coreW, coreD), {
    thickness: party.thickness,
    justification: party.justification,
    profile: [
      { along: mm(0), up: eaves },
      { along: extLength, up: roofAt(coreW) },
    ],
  }),
  externalWall("wall-extension-rear-attic-half-landing", externalRuns.extRear, eaves, rearExteriorCovering),
  // Run out to the rear wall's outer face (not the canonical run's inner-face end) so the taper
  // meets the flat rear wall flush at the eaves, as the party wall across the extension does on its
  // side.
  wall("wall-extension-right-attic-half-landing", extRight.start, pt(extRearX, extRightY), {
    thickness: extRight.thickness,
    justification: extRight.justification,
    covering: rearExteriorCovering,
    profile: [
      { along: mm(0), up: roofAt(coreW) },
      { along: extLength, up: eaves },
    ],
  }),
];

/**
 * The extension roof: one plane over the extension, from its rear eaves (the rear wall's outer face,
 * x = extRearX) up to the core's rear wall (x = coreW), at the attic gable's pitch. Its underside is
 * the tapering walls' top edge above (`roofAt`), so it sits on them. Heights are relative to the
 * attic half landing, the storey whose walls carry it; the thickness is the main roof's, provisional.
 */
const extOut = add(extRearX, gutterOverhang);

export const extensionRoof = roof(
  "roof-extension",
  [
    roofPlane(
      "roof-extension-plane",
      // Out past the rear eaves by the gutter overhang.
      [pt(coreW, extRightY), pt(extOut, extRightY), pt(extOut, coreD), pt(coreW, coreD)],
      {
        // Along the rear eaves, so the slope rises to its left: back towards the house.
        eaves: { start: pt(extRearX, extRightY), end: pt(extRearX, coreD) },
        eavesHeight: eaves,
        pitch: atticRoofPitch.rear, // the attic's rear slope, which `roofAt` falls at
        thickness: atticRoofThickness,
      },
    ),
  ],
  { name: "Extension roof" },
);
