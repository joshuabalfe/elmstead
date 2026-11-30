/**
 * The stair: three winders in the rear-north corner of the hall, stepped on from the rear hall
 * (walking north), turning east, then a straight flight up to the first-floor landing. Traced from
 * the floorplan (PROVISIONAL); the number of risers is an ESTIMATE.
 */
import { mid, pt, stair, stairFlight, stairWinder, type Storey } from "../../../src/backend/model/index.js";
import { flightRisers, northIn, rearIn, stairSouthY, stairTopX, stairW, winderEastX, winderRisers } from "../shared.js";

const pivot = pt(winderEastX, stairSouthY); // the newel, at the winder's front-south corner
const entry = pt(rearIn, stairSouthY);

export const winder = stairWinder("stair-winder-foot", [entry, pivot, pt(winderEastX, northIn), pt(rearIn, northIn)], {
  pivot,
  entry,
  risers: winderRisers,
});

const lineY = mid(stairSouthY, northIn);
export const flight = stairFlight("stair-flight-main", pt(winderEastX, lineY), pt(stairTopX, lineY), {
  width: stairW,
  risers: flightRisers,
});

export const mainStair = (first: Storey) => stair("stair-main", first, [winder, flight]);
