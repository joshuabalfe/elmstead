/**
 * Elmstead's provisional half-turn stair, ground to first floor, fitted to the traced first-floor
 * stair well (which runs towards the rear into the extension). Owner: 17 risers of about 180 mm;
 * steps 320 mm deep on the lower flight and 280 mm on the upper. Over the provisional 3100 mm rise
 * that is a 182 mm riser; the 17 split 9 + 8, and the runs follow each flight's going (2560 and
 * 1960). You enter from the hallway: the lower flight left of the spine climbs towards the rear,
 * turns over the half landing in the extension, and the upper flight right of the spine climbs back
 * towards the front to the first-floor landing.
 *
 * The half landing is a storey of its own (../shared.ts), so the stair is two: the lower flight
 * climbs from the ground floor to the half landing, and the upper flight from the half landing to
 * the first floor. No elevations are stored here: measuring the levels later re-derives the riser.
 * The handrail is a free-standing spindle handrail 100 mm in from the spine side of the flights;
 * it turns across the landing as soon as it reaches it, split between the two storeys where the
 * stair is.
 */
import {
  add,
  centredOn,
  div,
  divRound,
  doorway,
  face,
  m,
  mid,
  mm,
  pt,
  railing,
  slab,
  stair,
  stairFlight,
  sub,
  window,
  type Stair,
  type Storey,
  wall,
  wallLength,
} from "../../../src/backend/model/index.js";
import { crossBarWindow } from "../components/index.js";
import { stairwellOutline } from "../first/index.js";
import { stairArrivalX } from "../first/walls.js";
import { mainHalfLandingRear, mainHalfLandingWalls } from "../extension.js";
import {
  atticHalfLanding,
  coreW,
  firstFloor,
  groundFloor,
  handrailHeight,
  handrailInset,
  mainHalfLanding,
  mainStairRisers,
  halfLandingSlabT,
  partT,
} from "../shared.js";
import { bathLeft, partyIn, spine, spineRearX, spineEndX, spineY, wallH } from "./walls.js";

// The traced first-floor well bounds the flights and landing; the half landing fills its rear end
// (the extension), from the spine's end to the well's rear edge.
const xs = stairwellOutline.map((p) => p.x);
const ys = stairwellOutline.map((p) => p.y);
const front = spine.start.x; // the stair bottom aligns with the spine's start, by the lobby door
const rear = mm(Math.max(...xs));
const right = mm(Math.min(...ys));
const left = mm(Math.max(...ys));
const landingFront = spineEndX;

const spineLeft = face(spine, "north"); //    7165: left flight's right edge, the spine's far face
const rightY = mid(face(bathLeft, "north"), spineY); // 6535: centreline right of the spine
const leftY = mid(spineLeft, partyIn); //              7620: centreline left of the spine
const width = mm(910); // both flights, from the owner

// Bottom-to-top: enter from the hallway, climb towards the rear on the left of the spine, turn over
// the half landing in the extension, then climb towards the front on its right to the first-floor
// landing. Each flight's run is its going × (risers − 1): 320 mm steps below, 280 mm above.
const lower = stairFlight("stair-flight-lower", pt(front, leftY), pt(landingFront, leftY), {
  width,
  risers: mainStairRisers.lower,
});
const upper = stairFlight("stair-flight-upper", pt(landingFront, rightY), pt(stairArrivalX, rightY), {
  width,
  risers: mainStairRisers.upper,
});

/**
 * Main-stair handrail: a normal spindle handrail, free-standing 100 mm in from the spine side of
 * the flights (../shared.ts), so its derived posts (the spindles) stand on the treads and landing
 * without narrowing the flights beyond that line. The rail follows each flight's nosing line and
 * turns across the half landing as soon as it reaches it (user), 100 mm past the landing's front
 * edge, as the attic stair's does: the lower flight, a short level run onto the landing, the level
 * run across it, a short transition and the upper flight. The run across passes through the spine
 * wall, which a revision that takes the spine out leaves clear. The transition is the straight
 * approximation of the bend at the foot of the upper flight, where the level landing rail meets a
 * flight whose first nosing is one riser higher.
 */
const lowerRailY = add(spineLeft, handrailInset);
const upperRailY = sub(spineY, handrailInset);
/** Where the rail turns across the landing: 100 mm onto it. */
const turnX = add(landingFront, handrailInset);
const lowerRiser = divRound(mainHalfLanding.elevation, mainStairRisers.lower);
const upperRise = sub(firstFloor.elevation, mainHalfLanding.elevation);
const upperRiser = divRound(upperRise, mainStairRisers.upper);

export const groundStairRailings = [
  railing("railing-main-stair-lower", pt(front, lowerRailY), pt(landingFront, lowerRailY), {
    height: handrailHeight,
    startBase: lowerRiser,
    endBase: mainHalfLanding.elevation,
  }),
];

const landingRailings = [
  railing("railing-main-stair-landing-left", pt(landingFront, lowerRailY), pt(turnX, lowerRailY), {
    height: handrailHeight,
  }),
  railing("railing-main-stair-landing-end", pt(turnX, lowerRailY), pt(turnX, upperRailY), {
    height: handrailHeight,
  }),
  railing("railing-main-stair-transition", pt(turnX, upperRailY), pt(landingFront, upperRailY), {
    height: handrailHeight,
    endBase: upperRiser,
  }),
  railing("railing-main-stair-upper", pt(landingFront, upperRailY), pt(stairArrivalX, upperRailY), {
    height: handrailHeight,
    startBase: upperRiser,
    endBase: upperRise,
  }),
];

export const stairs: Stair[] = [
  stair("stair-main-lower", "storey-main-half-landing", [lower], { name: "Main stair, lower flight" }),
];

// The half landing's window in the extension's rear wall, centred on the landing and so above the
// rear-hall window: 1.2 m wide, 2.1 m tall, 450 mm off the landing (owner), with the first-floor
// bedroom window's cross-bar frame (owner).
const landingWindowWidth = m(1.2);
const landingWindow = window(
  "window-main-half-landing",
  mainHalfLandingRear,
  centredOn(mainHalfLandingRear, mid(right, left), landingWindowWidth),
  crossBarWindow,
  { width: landingWindowWidth, height: m(2.1), sillHeight: mm(450) },
);

/**
 * A wall across the left flight's band on the core's rear wall line, from the spine's far face to
 * the party wall, an internal partition's thickness (user): it closes the landing's party side off
 * from the extension behind it (user). It stands on the landing and rises to the attic half landing's slab,
 * with an open doorway centred in it. Provisional: the owner has not measured it.
 */
const landingRearWall = wall("wall-main-half-landing-rear", pt(coreW, spineLeft), pt(coreW, partyIn), {
  thickness: partT,
  height: sub(sub(atticHalfLanding.elevation, halfLandingSlabT), mainHalfLanding.elevation),
  justification: "left", // body towards the front, inside the core's rear wall line
});
const landingDoorway = { width: mm(768), height: m(2.1) }; // the house's internal doors
const landingRearDoorway = doorway(
  "doorway-main-half-landing-rear",
  landingRearWall,
  div(sub(wallLength(landingRearWall), landingDoorway.width), 2),
  landingDoorway,
);

/**
 * The stair spine's rear part, from the basement stair's foot to its traced rear end (owner). On the
 * ground floor the spine stops at the foot, leaving the way down to the basement clear; this part
 * stands on the half landing and rises to the spine's top, so above the landing the wall reads as
 * one run. Where it passes over the flights' ends, in front of the landing, it hangs from the first
 * floor as a downstand.
 */
const spineLanding = wall("wall-stair-spine-landing", spine.end, pt(spineRearX, spineY), {
  thickness: spine.thickness,
  height: sub(add(groundFloor.elevation, wallH), mainHalfLanding.elevation),
  justification: spine.justification,
});

export const mainHalfLandingStorey: Storey = {
  id: "storey-main-half-landing",
  name: "Main half landing",
  elevation: mainHalfLanding.elevation,
  walls: [...mainHalfLandingWalls, landingRearWall, spineLanding],
  openings: [landingWindow, landingRearDoorway],
  // The spine's rear part stands on the landing, so its floor runs under it unbroken.
  slabs: [
    slab("slab-main-half-landing", [pt(landingFront, right), pt(rear, right), pt(rear, left), pt(landingFront, left)], {
      thickness: halfLandingSlabT,
      name: "Main half landing",
    }),
  ],
  rooms: [],
  stairs: [stair("stair-main-upper", "storey-first-floor", [upper], { name: "Main stair, upper flight" })],
  railings: landingRailings,
};
