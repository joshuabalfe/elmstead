/**
 * The ten-step stair from the basement up to the rear hall, in the extension's east strip: a bottom
 * winder of three risers entered from the west, a flight of four climbing north, and a top winder of
 * three that turns west onto the rear-hall floor. The owner gave the ten steps and the turns at both
 * ends; the 3 + 4 + 3 split and the 600 mm winder depth are a modelling choice until measured.
 *
 * The flight and the winders are 624 mm wide where the strip's edges are 625 mm apart, so the fan's
 * entry and exit edges hold the flight's edges exactly.
 */
import {
  add,
  face,
  mid,
  mm,
  pt,
  stair,
  stairFlight,
  stairWinder,
  sub,
  type Stair,
} from "../../../src/backend/model/index.js";
import { stairStripWestX } from "../rear-hall/layout.js";
import { extRear, extRight, partyIn } from "./walls.js";

const extRightNorth = face(extRight, "north");
const extRearIn = face(extRear, "west");
const turn = mm(600); // each winder's depth along the run
const bottomNorth = add(extRightNorth, turn);
const topSouth = sub(partyIn, turn);
const centreX = mid(stairStripWestX, extRearIn);

const bottomWinder = stairWinder(
  "stair-winder-basement-bottom",
  [
    pt(stairStripWestX, extRightNorth),
    pt(extRearIn, extRightNorth),
    pt(extRearIn, bottomNorth),
    pt(stairStripWestX, bottomNorth),
  ],
  { pivot: pt(stairStripWestX, bottomNorth), entry: pt(stairStripWestX, extRightNorth), risers: 3 },
);
const flight = stairFlight("stair-flight-basement", pt(centreX, bottomNorth), pt(centreX, topSouth), {
  width: mm(624),
  risers: 4,
});
const topWinder = stairWinder(
  "stair-winder-basement-top",
  [pt(stairStripWestX, topSouth), pt(extRearIn, topSouth), pt(extRearIn, partyIn), pt(stairStripWestX, partyIn)],
  { pivot: pt(stairStripWestX, topSouth), entry: pt(extRearIn, topSouth), risers: 3 },
);

export const internalStair: Stair = stair(
  "stair-basement-rear-hall",
  "storey-rear-hall",
  [bottomWinder, flight, topWinder],
  { name: "Basement stair" },
);
