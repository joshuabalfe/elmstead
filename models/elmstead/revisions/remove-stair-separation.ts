/**
 * Elmstead, stair separation removal: the spine walls between the flights of both stairs are taken
 * out (user, 26 December 2026) — the main stair's spine on the ground floor and its rear part on the
 * main half landing, and the attic stair's above them, with the first floor's band of slab that only
 * closed the slot between them. So are the wall across the main half landing's party side, with its
 * doorway, and the lobby screen between the hallway and the lobby, with its doorway (user). Both
 * stairs keep their free-standing handrails 100 mm in from the spine line on each side, which now
 * guard the open flight edges. The main stair's two flight widths, measured from its spine, go with
 * it (./remove-stair-separation.constraints.ts).
 *
 * The stairwell extension itself is a separate revision (./stairwell-extension), so the two can be
 * checked apart or stacked in the viewer.
 */
import { remove, revise } from "../../../src/backend/model/index.js";
import base from "../index.js";

export default revise(base, [
  remove(
    "wall-stair-spine",
    "wall-stair-spine-landing",
    "wall-attic-stair-spine",
    "wall-attic-stair-spine-landing",
    "slab-first-spine-band",
  ),
  // The partition across the main half landing's party side and its doorway; the landing opens
  // straight through where the extension puts its own wall and door.
  remove("wall-main-half-landing-rear", "doorway-main-half-landing-rear"),
  // The diagonal stud screen between the hallway and the lobby, with the doorway in it. The two
  // rooms keep their outlines, open to each other along the screen's old line.
  remove("wall-lobby-screen", "door-lobby"),
]);
