/**
 * Plan positions the rear hall and its two stairs share. Both stairs run beneath the main
 * staircase: the four straight steps under its upper flight, and the ten-step basement stair under
 * its lower flight. The rear hall itself is under the main half landing, where both stairs arrive.
 *
 * The owner gave the four and ten steps and the turns at both ends, not the tread depths or the
 * plan ends of the winders. `stepsTopX`, `stepsBottomX`, `stairBottomX` and `stairTopTurn` are
 * modelling choices until they are measured.
 */
import { add, face, mm } from "../../../src/backend/model/index.js";
import { partyIn, spine, spineEndX } from "../ground/walls.js";

/** Plan x of the four-step flight's top edge, at the ground floor. Provisional. */
export const stepsTopX = mm(7200);
/** Plan x of its bottom edge, on the rear-hall floor. Provisional. */
export const stepsBottomX = mm(7950);
/** The four-step flight's width, the straight hall's clear width between its walls. */
export const stepsWidth = mm(910);

/** The ten-step stair's plan: under the main lower flight, from its start towards the half landing. */
export const stairBottomX = mm(6100);
export const stairBottomTurn = mm(600);
export const stairFlightStartX = add(stairBottomX, stairBottomTurn); // 6700
export const stairFlightEndX = spineEndX; // 8010: the main half landing's front edge
export const stairTopTurn = mm(500);
export const stairTopExitX = add(stairFlightEndX, stairTopTurn); // 8510
/** The band it shares with the main lower flight: the spine's north face to the party wall. */
export const stairBandSouthY = face(spine, "north"); // 7165
export const stairBandNorthY = partyIn; // 8075
