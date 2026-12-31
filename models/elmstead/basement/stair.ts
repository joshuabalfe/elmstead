/**
 * The ten-step stair from the basement up to the rear hall, ending in the landing's north-east
 * corner: a bottom winder entered from the south at the west, a six-riser flight beneath the main
 * half landing, and a top winder that turns south onto the rear-hall floor at the extension's rear
 * wall. The owner gave the ten steps and a 2.65 m plan run; the 2 + 6 + 2 split, the stair's bottom
 * end and the winder depths are modelling choices until they are measured.
 *
 * A free-standing spindle handrail runs above the straight flight, 100 mm in from its open south
 * edge. The owner asked for an 1800 mm rail leaving a gap at the top of the steps: measured along
 * the slope it is 1800 mm, which spans the flight to 100 mm short of its top, leaving the top
 * winder clear.
 */
import {
  add,
  mid,
  mm,
  pt,
  railing,
  scale,
  stair,
  stairFlight,
  stairWinder,
  sub,
  type Railing,
  type Stair,
} from "../../../src/backend/model/index.js";
import { basementFloor, handrailHeight, handrailInset, rearHallFloor } from "../shared.js";
import {
  stairBandNorthY,
  stairBandSouthY,
  stairBottomX,
  stairFlightEndX,
  stairFlightStartX,
  stairTopExitX,
} from "../rear-hall/layout.js";

const south = stairBandSouthY;
const north = stairBandNorthY;
const centreY = mid(south, north);
const width = sub(north, south); // 910, the stair's width between the party wall and the spine
const winderRisers = 2;
const flightRisers = 6;

const bottomWinder = stairWinder(
  "stair-winder-basement-bottom",
  [pt(stairBottomX, south), pt(stairFlightStartX, south), pt(stairFlightStartX, north), pt(stairBottomX, north)],
  { pivot: pt(stairFlightStartX, south), entry: pt(stairBottomX, south), risers: winderRisers },
);
const flight = stairFlight("stair-flight-basement", pt(stairFlightStartX, centreY), pt(stairFlightEndX, centreY), {
  width,
  risers: flightRisers,
});
const topWinder = stairWinder(
  "stair-winder-basement-top",
  [pt(stairFlightEndX, south), pt(stairTopExitX, south), pt(stairTopExitX, north), pt(stairFlightEndX, north)],
  { pivot: pt(stairFlightEndX, south), entry: pt(stairFlightEndX, north), risers: winderRisers },
);

export const internalStair: Stair = stair(
  "stair-basement-rear-hall",
  "storey-rear-hall",
  [bottomWinder, flight, topWinder],
  { name: "Basement stair" },
);

// The flight's own riser and going set the rail's slope. The handrail is an 1800 mm rail measured
// along the slope, so its plan run is 1800 mm / sqrt(1 + slope²), rounded to whole millimetres.
const totalRisers = 2 * winderRisers + flightRisers;
const riser = mm(Math.round((rearHallFloor.elevation - basementFloor.elevation) / totalRisers));
const flightRun = sub(stairFlightEndX, stairFlightStartX);
const going = mm(Math.round(flightRun / (flightRisers - 1)));
const slope = riser / going;
const handrailLength = mm(1800);
const handrailPlanRun = mm(Math.round(handrailLength / Math.sqrt(1 + slope * slope)));
const railStartX = stairFlightStartX; // at the foot of the flight, clear of the bottom winder
const railEndX = add(railStartX, handrailPlanRun); // 100 mm short of the top winder
const railY = add(south, handrailInset); // 100 mm in from the flight's open edge

export const basementStairRailings: Railing[] = [
  railing("railing-basement-stair", pt(railStartX, railY), pt(railEndX, railY), {
    height: handrailHeight,
    startBase: scale(riser, winderRisers + 1), // the flight's first tread
    endBase: add(scale(riser, winderRisers + 1), mm(Math.round(handrailPlanRun * slope))),
  }),
];
