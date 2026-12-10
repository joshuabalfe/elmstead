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
 * The handrail is wall-mounted on the spine and wraps its rear end across the landing, split
 * between the two storeys where the stair is.
 */
import {
  add,
  centredOn,
  divRound,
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
} from "../../../src/backend/model/index.js";
import { crossBarWindow } from "../components/index.js";
import { stairwellOutline } from "../first/index.js";
import { stairArrivalX } from "../first/walls.js";
import { mainHalfLandingRear, mainHalfLandingWalls } from "../extension.js";
import { firstFloor, mainHalfLanding, mainStairRisers, halfLandingSlabT } from "../shared.js";
import { bathLeft, partyIn, spine, spineRearX, spineEndX, spineY } from "./walls.js";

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
 * Main-stair handrail. Both flights run wall-to-wall, so the rail is fixed to the spine wall, 100 mm
 * from its face: enough for the 50 mm rail's near face to stand 75 mm off the wall. The 900 mm
 * height and the 100 mm offset are provisional; update them when the owner measures them.
 *
 * The rail follows each flight's nosing line and wraps the spine's rear end across the half
 * landing: the lower flight, three level runs round the landing, a short transition and the upper
 * flight. The transition is the straight approximation of the bend at the foot of the upper flight,
 * where the level landing rail meets a flight whose first nosing is one riser higher.
 */
const handrailHeight = mm(900);
const handrailInset = mm(100);
const lowerRailY = add(spineLeft, handrailInset);
const upperRailY = sub(spineY, handrailInset);
const landingEndX = add(spineRearX, handrailInset);
const transitionStartX = add(landingFront, handrailInset);
const lowerRiser = divRound(mainHalfLanding.elevation, mainStairRisers.lower);
const upperRise = sub(firstFloor.elevation, mainHalfLanding.elevation);
const upperRiser = divRound(upperRise, mainStairRisers.upper);

export const groundStairRailings = [
  railing("railing-main-stair-lower", pt(front, lowerRailY), pt(landingFront, lowerRailY), {
    height: handrailHeight,
    startBase: lowerRiser,
    endBase: mainHalfLanding.elevation,
    mounting: "wall",
  }),
];

const landingRailings = [
  railing("railing-main-stair-landing-left", pt(landingFront, lowerRailY), pt(landingEndX, lowerRailY), {
    height: handrailHeight,
    mounting: "wall",
  }),
  railing("railing-main-stair-landing-end", pt(landingEndX, lowerRailY), pt(landingEndX, upperRailY), {
    height: handrailHeight,
    mounting: "wall",
  }),
  railing("railing-main-stair-landing-right", pt(landingEndX, upperRailY), pt(transitionStartX, upperRailY), {
    height: handrailHeight,
    mounting: "wall",
  }),
  railing("railing-main-stair-transition", pt(transitionStartX, upperRailY), pt(landingFront, upperRailY), {
    height: handrailHeight,
    endBase: upperRiser,
    mounting: "wall",
  }),
  railing("railing-main-stair-upper", pt(landingFront, upperRailY), pt(stairArrivalX, upperRailY), {
    height: handrailHeight,
    startBase: upperRiser,
    endBase: upperRise,
    mounting: "wall",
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

export const mainHalfLandingStorey: Storey = {
  id: "storey-main-half-landing",
  name: "Main half landing",
  elevation: mainHalfLanding.elevation,
  walls: mainHalfLandingWalls,
  openings: [landingWindow],
  // The half landing wraps around the spine's traced rear end: the spine strip is notched out of
  // its front part so the wall keeps its full length without passing through the landing.
  slabs: [
    slab(
      "slab-main-half-landing",
      [
        pt(landingFront, right),
        pt(rear, right),
        pt(rear, left),
        pt(landingFront, left),
        pt(landingFront, spineLeft),
        pt(spineRearX, spineLeft),
        pt(spineRearX, spineY),
        pt(landingFront, spineY),
      ],
      { thickness: halfLandingSlabT, name: "Main half landing" },
    ),
  ],
  rooms: [],
  stairs: [stair("stair-main-upper", "storey-first-floor", [upper], { name: "Main stair, upper flight" })],
  railings: landingRailings,
};
