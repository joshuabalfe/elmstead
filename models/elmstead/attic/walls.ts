/**
 * Attic external walls. Elmstead is an end terrace under a dual-pitch gable roof, so the party wall
 * and the exposed end wall are gable ends, rising from the floor to a ridge over the core's
 * mid-span that runs parallel to the street. The front wall is a 700 mm parapet at the front edge;
 * the rear and the extension are open at floor level (the roof runs down to the floor there). The
 * extension's roof is a later pass.
 *
 * Heights and the ridge position are provisional (see ../shared.ts). The internal layout, traced
 * from the owner's attic plan, is in ./layout.ts.
 */
import { mm, pt, sub, wall } from "../../../src/backend/model/index.js";
import { atticRidgeHeight, atticRidgeX, atticRoofPitch, coreD, coreW, externalRuns, frontT } from "../shared.js";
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

const ridge = atticRidgeHeight;
const floor = mm(0);
const parapetHeight = mm(700); // owner

// At the front, each gable returns the parapet back towards the roof (owner's photo): it holds the
// parapet's height, flat, until the roof's underside rises to meet it, then follows the underside up
// to the ridge. Above the roof the return shows as a flat-topped end to the parapet.
const frontTan = Math.tan((atticRoofPitch.front * Math.PI) / 180);
// Where the underside, x·tan p, reaches the parapet's height, snapped to a whole-millimetre point on
// it (3200 / 4512 = 100 / 141, so every 141 mm along).
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
const step = gcd(atticRidgeHeight, atticRidgeX);
const k = Math.round(parapetHeight / frontTan / (atticRidgeX / step));
const frontReturn = [
  { x: mm(0), up: parapetHeight },
  { x: mm((k * atticRidgeX) / step), up: mm((k * atticRidgeHeight) / step) },
];

const returnLength = frontReturn[1]!.x;

// Top edges in (along, up), running right down to the floor at the rear eaves. The gables span the
// core. The return stands up through the roof slab.
const partyProfile = [
  { along: mm(0), up: floor },
  { along: sub(coreW, atticRidgeX), up: ridge },
  ...[...frontReturn].reverse().map((p) => ({ along: sub(coreW, p.x), up: p.up })),
];
const endProfile = [
  ...frontReturn.map((p) => ({ along: p.x, up: p.up })),
  { along: atticRidgeX, up: ridge },
  { along: coreW, up: floor },
];

export const party = wall("wall-party-attic", pt(coreW, coreD), pt(mm(0), coreD), {
  thickness: externalRuns.party.thickness,
  justification: externalRuns.party.justification,
  profile: partyProfile,
});
export const end = wall("wall-end-attic", externalRuns.end.start, externalRuns.end.end, {
  thickness: externalRuns.end.thickness,
  justification: externalRuns.end.justification,
  profile: endProfile,
});

// The front wall stands 700 mm high (owner) at the front edge, running the full width of the
// building. The rear and extension have no wall: the roof runs down to the floor there.
export const front = wall("wall-front-attic", pt(mm(0), coreD), pt(mm(0), mm(0)), {
  thickness: frontT,
  height: parapetHeight,
  justification: "left",
});

// The parapet's returns, as thick as the front wall (owner): at each end they run back along the
// gable, flush with its outer face, as far as the flat top.
export const returnEnd = wall("wall-return-end-attic", pt(mm(0), mm(0)), pt(returnLength, mm(0)), {
  thickness: frontT,
  height: parapetHeight,
  justification: "left",
});
export const returnParty = wall("wall-return-party-attic", pt(returnLength, coreD), pt(mm(0), coreD), {
  thickness: frontT,
  height: parapetHeight,
  justification: "left",
});

export const walls = [
  party,
  end,
  front,
  returnEnd,
  returnParty,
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
