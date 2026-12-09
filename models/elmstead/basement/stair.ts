/**
 * The ten-step stair from the basement up to the rear hall, ending in the landing's north-east
 * corner: a bottom winder entered from the south at the west, a six-riser flight beneath the main
 * half landing, and a top winder that turns south onto the rear-hall floor at the extension's rear
 * wall. The owner gave the ten steps and a 2.65 m plan run; the 2 + 6 + 2 split, the stair's bottom
 * end and the winder depths are modelling choices until they are measured.
 */
import { mid, pt, stair, stairFlight, stairWinder, sub, type Stair } from "../../../src/backend/model/index.js";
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

const bottomWinder = stairWinder(
  "stair-winder-basement-bottom",
  [pt(stairBottomX, south), pt(stairFlightStartX, south), pt(stairFlightStartX, north), pt(stairBottomX, north)],
  { pivot: pt(stairFlightStartX, south), entry: pt(stairBottomX, south), risers: 2 },
);
const flight = stairFlight("stair-flight-basement", pt(stairFlightStartX, centreY), pt(stairFlightEndX, centreY), {
  width,
  risers: 6,
});
const topWinder = stairWinder(
  "stair-winder-basement-top",
  [pt(stairFlightEndX, south), pt(stairTopExitX, south), pt(stairTopExitX, north), pt(stairFlightEndX, north)],
  { pivot: pt(stairFlightEndX, south), entry: pt(stairFlightEndX, north), risers: 2 },
);

export const internalStair: Stair = stair(
  "stair-basement-rear-hall",
  "storey-rear-hall",
  [bottomWinder, flight, topWinder],
  { name: "Basement stair" },
);
