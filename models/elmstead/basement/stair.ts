/**
 * The ten-step stair from the basement up to the rear hall, running beneath the main stair's lower
 * flight: a bottom winder of three risers entered from the basement at the west, a flight of four
 * under the main flight, and a top winder of three that turns south onto the rear-hall floor under
 * the main half landing. The owner gave the ten steps and the turns at both ends; the 3 + 4 + 3
 * split and the plan ends are a modelling choice until they are measured.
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
const width = sub(north, south); // 910, the main lower flight's width

const bottomWinder = stairWinder(
  "stair-winder-basement-bottom",
  [pt(stairBottomX, south), pt(stairFlightStartX, south), pt(stairFlightStartX, north), pt(stairBottomX, north)],
  { pivot: pt(stairFlightStartX, south), entry: pt(stairBottomX, south), risers: 3 },
);
const flight = stairFlight("stair-flight-basement", pt(stairFlightStartX, centreY), pt(stairFlightEndX, centreY), {
  width,
  risers: 4,
});
const topWinder = stairWinder(
  "stair-winder-basement-top",
  [pt(stairFlightEndX, south), pt(stairTopExitX, south), pt(stairTopExitX, north), pt(stairFlightEndX, north)],
  { pivot: pt(stairFlightEndX, south), entry: pt(stairFlightEndX, north), risers: 3 },
);

export const internalStair: Stair = stair(
  "stair-basement-rear-hall",
  "storey-rear-hall",
  [bottomWinder, flight, topWinder],
  { name: "Basement stair" },
);
