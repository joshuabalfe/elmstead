/**
 * Attic external walls. Elmstead is an end terrace under a dual-pitch gable roof, so the party wall
 * and the exposed end wall are gable ends, rising from the eaves to a ridge over the core's
 * mid-span that runs parallel to the street. The front wall is a 1000 mm parapet at the front edge;
 * the rear and the extension are open above a short wall that carries the rear wall plate. The
 * extension's roof is a later pass.
 *
 * Heights and the ridge position are provisional (see ../shared.ts). The internal layout, traced
 * from the owner's attic plan, is in ./layout.ts.
 */
import { add, mm, pt, runFor, slab, sub, wall } from "../../../src/backend/model/index.js";
import {
  atticFrontEaves,
  atticRearEaves,
  atticRidgeHeight,
  atticRidgeX,
  atticRoofPitch,
  coreD,
  coreW,
  exteriorCovering,
  externalRuns,
  frontT,
  greyExteriorCovering,
} from "../shared.js";
import { frontDormerBack } from "./dormers.js";
import {
  kneeFrontLeft,
  kneeFrontRight,
  kneeRearLeft,
  kneeRearRight,
  landingFront,
  landingLeft,
  landingRight,
  roomsWall,
  showerRear,
  showerRight,
  smallRoomRight,
  wellRight,
} from "./layout.js";
import { stairRightY } from "../first/walls.js";

const ridge = atticRidgeHeight;
const eaves = atticRearEaves.height;
const parapetHeight = mm(1000); // owner: raised 300 mm from the first 700 mm

// At the front, the end gable returns the parapet back towards the roof (owner's photo): it holds the
// parapet's height, flat, until the roof's underside rises to meet it, then follows the underside up
// to the ridge. Above the roof the return shows as a flat-topped end to the parapet.
// Where the underside, rising from the front eaves at the parapet's inner face, reaches the parapet's
// height, rounded down to the millimetre: the gable's top edge then stays on or just above the
// underside (under 1 mm), never below it.
const returnX = Math.floor(atticFrontEaves.x + runFor(parapetHeight - atticFrontEaves.height, atticRoofPitch.front));
const frontReturn = [
  { x: mm(0), up: parapetHeight },
  { x: mm(returnX), up: parapetHeight },
];

const returnLength = frontReturn[1]!.x;

// Top edges in (along, up), running right down to the rear eaves, at the wall plate's height. The
// gables span the core. The return stands up through the roof slab.
const partyProfile = [
  { along: mm(0), up: eaves },
  { along: sub(coreW, atticRidgeX), up: ridge },
  // No return on the party side (owner): the gable follows the roof's underside down to the front
  // slope's eaves at the parapet's inner face, then holds that height over the front wall.
  { along: sub(coreW, atticFrontEaves.x), up: atticFrontEaves.height },
  { along: coreW, up: atticFrontEaves.height },
];
const endProfile = [
  ...frontReturn.map((p) => ({ along: p.x, up: p.up })),
  { along: atticRidgeX, up: ridge },
  { along: coreW, up: eaves },
];

export const party = wall("wall-party-attic", pt(coreW, coreD), pt(mm(0), coreD), {
  thickness: externalRuns.party.thickness,
  justification: externalRuns.party.justification,
  profile: partyProfile,
});
export const end = wall("wall-end-attic", externalRuns.end.start, externalRuns.end.end, {
  thickness: externalRuns.end.thickness,
  justification: externalRuns.end.justification,
  covering: greyExteriorCovering,
  profile: endProfile,
});

// The front wall stands 1000 mm high (owner) at the front edge, running the full width of the
// building. The rear and extension have no full wall: the roof runs down to the wall plate there.
export const front = wall("wall-front-attic", pt(mm(0), coreD), pt(mm(0), mm(0)), {
  thickness: frontT,
  height: parapetHeight,
  justification: "left",
  covering: exteriorCovering,
});

// The parapet's return on the end wall, as thick as the front wall (owner): it runs back along the
// gable, flush with its outer face, as far as the flat top. The party wall has none (owner): the
// front gutter's outlet is at that corner.
export const returnEnd = wall("wall-return-end-attic", pt(mm(0), mm(0)), pt(returnLength, mm(0)), {
  thickness: frontT,
  height: parapetHeight,
  justification: "left",
  covering: greyExteriorCovering,
});

// The short wall the rear wall plate sits on (owner): the rear wall carried up through the attic
// floor to the plate's height, as thick as the rear wall below. The rear slope's underside meets its
// outer top edge, and both trusses' rear feet bear on it. It runs on past the rear wall below, which
// stops at the extension, to the stair well's edge, so the stair truss's foot sits on it too. The
// plate itself is not modelled.
export const rearPlateWall = wall("wall-rear-attic", externalRuns.rear.start, pt(coreW, stairRightY), {
  thickness: externalRuns.rear.thickness,
  height: atticRearEaves.height,
  justification: externalRuns.rear.justification,
  covering: greyExteriorCovering,
});

export const walls = [
  party,
  end,
  front,
  returnEnd,
  rearPlateWall,
  kneeFrontRight,
  kneeFrontLeft,
  kneeRearRight,
  kneeRearLeft,
  smallRoomRight(frontDormerBack),
  landingFront,
  landingRight,
  roomsWall,
  showerRight,
  landingLeft,
  showerRear,
  wellRight,
];

// A flat stone coping over the parapet and its return on the end wall: 50 mm thick, its underside on
// the walls' top. It overhangs the walls' outer and inner faces by 20 mm each (the front and the back of
// the parapet, and the return's two sides) and ends flush with them at the party wall and at the
// return's end. The two walls make an L, which is its outline. A paving slab, not a roof plane, so it reads
// as stone (with the paving's joints) against the slate slope behind it.
const capOverhang = mm(20);
export const parapetCap = slab(
  "slab-parapet-cap",
  [
    pt(sub(mm(0), capOverhang), sub(mm(0), capOverhang)),
    pt(returnLength, sub(mm(0), capOverhang)),
    pt(returnLength, add(frontT, capOverhang)),
    pt(add(frontT, capOverhang), add(frontT, capOverhang)),
    pt(add(frontT, capOverhang), coreD),
    pt(sub(mm(0), capOverhang), coreD),
  ],
  // A slab hangs down from its top: the top is the parapet's top plus the 50 mm.
  { thickness: mm(50), elevationOffset: add(parapetHeight, mm(50)), material: "paving", name: "Parapet coping" },
);
