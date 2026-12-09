/**
 * Plan positions the rear hall and its two stairs share. Both stairs run beneath the main
 * staircase: the four straight steps under its upper flight, and the ten-step basement stair under
 * the main half landing, pushed into the landing's north-east corner by the party wall and the
 * extension's rear wall. The rear hall is the floor around it.
 *
 * The owner gave the four and ten steps and the turns at both ends, not the tread depths or the
 * plan ends of the winders. The positions below are modelling choices until they are measured.
 */
import { add, face, mm, sub } from "../../../src/backend/model/index.js";
import { brickT, extRearX } from "../shared.js";
import { partyIn, spine } from "../ground/walls.js";

/** Plan x of the four-step flight's top edge, at the ground floor. Provisional. */
export const stepsTopX = mm(7200);
/** Plan x of its bottom edge, on the rear-hall floor. Provisional. */
export const stepsBottomX = mm(7950);
/** The four-step flight's width, the straight hall's clear width between its walls. */
export const stepsWidth = mm(910);

/** The ten-step stair's plan: under the half landing, ending in its north-east corner. */
export const stairBottomX = mm(8350);
export const stairBottomTurn = mm(500);
export const stairFlightStartX = add(stairBottomX, stairBottomTurn); // 8850
export const stairTopTurn = mm(500);
export const stairTopExitX = sub(extRearX, brickT); // 10250, the extension rear wall's inner face
export const stairFlightEndX = sub(stairTopExitX, stairTopTurn); // 9750
/** The band it shares with the half landing's party side: the spine's north face to the party wall. */
export const stairBandSouthY = face(spine, "north"); // 7165
export const stairBandNorthY = partyIn; // 8075
