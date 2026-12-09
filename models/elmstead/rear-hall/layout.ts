/**
 * Plan positions the rear hall and its two stairs share. The rear hall's floor is the extension's
 * west strip; the ten-step basement stair runs the east strip, and the straight hall's four steps
 * come down into the lower hall west of the extension.
 *
 * The four-step flight's ends are a modelling choice: the owner gave the four steps and the hall,
 * not the tread depths. `stepsTopX` is where the ground floor ends at the top step and
 * `stepsBottomX` where the rear-hall floor starts; the flight is the straight hall's clear width.
 */
import { add, mm } from "../../../src/backend/model/index.js";
import { coreW } from "../shared.js";

/** Plan x of the four-step flight's top edge, at the ground floor. Provisional. */
export const stepsTopX = mm(7200);
/** Plan x of its bottom edge, on the rear-hall floor. Provisional. */
export const stepsBottomX = mm(7950);
/** The four-step flight's width, the straight hall's clear width between its walls. */
export const stepsWidth = mm(910);
/** The east strip's west edge: rear-hall floor west of it, the basement stairwell east. */
export const stairStripWestX = add(coreW, mm(600)); // 9625
