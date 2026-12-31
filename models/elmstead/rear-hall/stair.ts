/**
 * The four straight steps from the lobby down to the rear hall, in the straight hall south of the
 * stair spine. The flight's bottom is on the rear-hall floor and its top is the ground floor's edge;
 * four 150 mm risers over 600 mm, the building's ground level. Their plan position is provisional.
 *
 * The landing also has a level spindle handrail along its open north edge above the basement stair,
 * 100 mm in from the edge, from 100 mm clear of the west wall to 100 mm short of the top winder, so
 * it leaves the stair's exit clear.
 */
import {
  add,
  face,
  mid,
  pt,
  railing,
  stair,
  stairFlight,
  sub,
  type Railing,
  type Stair,
} from "../../../src/backend/model/index.js";
import { handrailHeight, handrailInset } from "../shared.js";
import { bathLeft, spine } from "../ground/walls.js";
import { stairBandSouthY, stairBottomX, stairFlightEndX, stepsBottomX, stepsTopX, stepsWidth } from "./layout.js";

const centreY = mid(face(bathLeft, "north"), face(spine, "south"));

export const stairs: Stair[] = [
  stair(
    "stair-rear-hall",
    "storey-ground",
    [
      stairFlight("stair-flight-rear-hall", pt(stepsBottomX, centreY), pt(stepsTopX, centreY), {
        width: stepsWidth,
        risers: 4,
      }),
    ],
    { name: "Rear hall steps" },
  ),
];

export const rearHallRailings: Railing[] = [
  railing(
    "railing-rear-hall-landing",
    pt(add(stairBottomX, handrailInset), sub(stairBandSouthY, handrailInset)),
    pt(sub(stairFlightEndX, handrailInset), sub(stairBandSouthY, handrailInset)),
    { height: handrailHeight },
  ),
];
