/**
 * The Picton Road pavement: grey context, a model of its own that Elmstead refers to, in the group Picton Road. It runs
 * along the front of the terrace, round Elmstead's corner and back along its end wall and the boundary, as far as the garden's rear wall.
 * Its geometry, and why the pavement is cut there, is in ../street-pavement.ts.
 */
import { pavementModel, pictonRoadOutline } from "../street-pavement.js";

export default pavementModel({ id: "picton-road", name: "Picton Road" }, pictonRoadOutline);
