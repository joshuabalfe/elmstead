/**
 * The Culver Park pavement: grey context, a model of its own that Elmstead refers to, in the group Culver Park. It starts
 * at the garden's rear wall, runs on beside the street behind's plot to its front, turns the corner there and runs along the
 * front of the street's houses. Its geometry, and why the pavement is cut there, is in ../street-pavement.ts.
 */
import { culverParkOutline, pavementModel } from "../street-pavement.js";

export default pavementModel({ id: "culver-park", name: "Culver Park" }, culverParkOutline);
