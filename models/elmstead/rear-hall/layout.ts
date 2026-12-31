/**
 * Plan positions the rear hall and its two stairs share. Both stairs run beneath the main
 * staircase: the four straight steps under its upper flight, and the ten-step basement stair under
 * the main half landing and the end of its lower flight, ending in the landing's north-east corner.
 * The rear hall is the floor around them.
 *
 * The owner gave the ten-step stair's plan run as 2.65 m; it extends 410 mm west of the half
 * landing's front edge, under the main lower flight. The extension wall is 1.5 m wide (owner,
 * 31 December 2026). The four-step flight's ends and the winder depths remain modelling choices.
 */
import { add, face, mm, sub } from "../../../src/backend/model/index.js";
import { basementStairFootX, basementStairRun, brickT, extRearX } from "../shared.js";
import { partyIn, spine } from "../ground/walls.js";

/** How far the four-step flight sits forward of its first traced position (owner, 16 December 2026). */
const stepsForward = mm(360);
/** Plan x of the four-step flight's top edge, at the ground floor. Provisional. */
export const stepsTopX = sub(mm(7200), stepsForward); // 6840
/** Plan x of its bottom edge, on the rear-hall floor. Provisional. */
export const stepsBottomX = sub(mm(7950), stepsForward); // 7590
/** The four-step flight's width, the straight hall's clear width between its walls. */
export const stepsWidth = mm(910);

/** The ten-step stair's plan run from the owner, from its bottom winder to the extension rear wall. */
export { basementStairRun };
/** The ten-step stair's plan: ending in the landing's north-east corner, its bottom west of it. */
export const stairTopExitX = sub(extRearX, brickT); // 10250, the extension rear wall's inner face
export const stairTopTurn = mm(500);
export const stairFlightEndX = sub(stairTopExitX, stairTopTurn); // 9750
export const stairBottomX = basementStairFootX; // 7600, stairTopExitX less the run
export const stairBottomTurn = mm(500);
export const stairFlightStartX = add(stairBottomX, stairBottomTurn); // 8100
/** The band it shares with the half landing's party side: the spine's north face to the party wall. */
export const stairBandSouthY = face(spine, "north"); // 7165
export const stairBandNorthY = partyIn; // 8075
