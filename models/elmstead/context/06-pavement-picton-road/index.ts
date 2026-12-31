/**
 * The Picton Road pavement past the end of Bay House (No 5), along the front of the placeholder No 6: grey context, a model of its own that
 * Elmstead refers to, in the group Picton Road, faded out with the terrace (openspec change elm-103-fade-out-terrace). The pavement itself
 * (../pavement-picton-road) stops at No 5's end; this is its front run carried on along one more frontage. It has no ground cut for it: the
 * ground stays whole under a fading model, and this slab is drawn over it. Its outline is in ../street-pavement.ts.
 *
 * Everything here is a guess, as the pavement's is. Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { nextPictonRoadOutline, pavementModel } from "../street-pavement.js";

export default pavementModel({ id: "next-picton-road", name: "Picton Road (continued)" }, nextPictonRoadOutline);
