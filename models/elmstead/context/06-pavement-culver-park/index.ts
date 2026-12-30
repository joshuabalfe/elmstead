/**
 * The Culver Park pavement past the end of No 5, along the front of 6 Culver Park: grey context, a model of its own that Elmstead refers to,
 * in the group Culver Park, faded out with the street behind (openspec change elm-103-fade-out-terrace). The pavement itself
 * (../pavement-culver-park) stops level with No 5's end; this is its front run carried on along one more frontage. It has no ground cut for
 * it: the ground stays whole under a fading model, and this slab is drawn over it. Its outline is in ../street-pavement.ts.
 *
 * Everything here is a guess, as the pavement's is. Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { nextCulverParkOutline, pavementModel } from "../street-pavement.js";

export default pavementModel({ id: "next-culver-park", name: "Culver Park (continued)" }, nextCulverParkOutline);
