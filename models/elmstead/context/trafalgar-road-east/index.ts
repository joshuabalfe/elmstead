/**
 * The Trafalgar Road terrace, east run: the terrace carried on past the street behind, since the street continues beyond what is rendered here (owner).
 * Elmstead fades it out away from the middle run (../trafalgar-road). See ../trafalgar-terrace.ts.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { east, trafalgarRun } from "../trafalgar-terrace.js";

export default trafalgarRun(east, "trafalgar-east", "Trafalgar Road terrace (east)");
