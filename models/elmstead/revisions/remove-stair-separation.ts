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
 * Removing the spine also exposes the hollow wedge under the main lower flight. A short spandrel wall
 * fills the triangle over the ground slab beneath the flight, tucked inside its footprint with its
 * south face flush with the flight's open edge, from the foot of the flight to the basement stair's
 * foot. Its top tapers to follow the stair soffit, stopping at the stairwell opening.
 *
 * The stairwell extension itself is a separate revision (./stairwell-extension), so the two can be
 * checked apart or stacked in the viewer.
 */
import { addTo, div, mm, pt, remove, revise, storeyOf, sub, wall, wallOf } from "../../../src/backend/model/index.js";
import base from "../index.js";

// The removed spine wall sets the spandrel's span: from the foot of the main lower flight to the
// basement stair's foot, where the ground slab and its opening meet.
const spine = wallOf(base, "wall-stair-spine");
const lowerStair = storeyOf(base, "storey-ground").stairs?.find((s) => s.id === "stair-main-lower");
if (!lowerStair) throw new Error("remove-stair-separation: the base has no stair-main-lower");
const lowerFlight = lowerStair.segments[0];
if (!lowerFlight || lowerFlight.kind !== "flight")
  throw new Error("remove-stair-separation: stair-main-lower does not start with a flight");

// The hollow-waist staircase's soffit: a straight line from the floor at the flight's foot to the
// underside of its last tread, 150 mm below the top of the flight's stepped profile.
const top = storeyOf(base, "storey-main-half-landing").elevation;
const ground = storeyOf(base, "storey-ground").elevation;
const rise = sub(top, ground);
const run = sub(lowerFlight.end.x, lowerFlight.start.x);
const along = sub(spine.end.x, lowerFlight.start.x);
const soffitDepth = mm(150);
const soffitAtEnd = (rise * (lowerFlight.risers - 1)) / lowerFlight.risers - soffitDepth;
const spandrelTop = mm(Math.floor((along / run) * soffitAtEnd));

// Its south face is the flight's open edge, so the body sits beneath the stairs rather than beside
// them: the line runs along that edge with the body to the north (left, looking east).
const openEdgeY = sub(lowerFlight.start.y, div(lowerFlight.width, 2));
const stairSpandrel = wall("wall-stair-spandrel", pt(spine.start.x, openEdgeY), pt(spine.end.x, openEdgeY), {
  thickness: spine.thickness,
  justification: spine.justification,
  profile: [
    { along: mm(0), up: mm(0) },
    { along, up: spandrelTop },
  ],
  name: "Stair spandrel wall",
});

export default revise(base, [
  remove(
    "wall-stair-spine",
    "wall-stair-spine-landing",
    "wall-attic-stair-spine",
    "wall-attic-stair-spine-landing",
    "slab-first-spine-band",
  ),
  // Fill the triangular void beneath the main lower flight.
  addTo("storey-ground", { walls: [stairSpandrel] }),
  // The partition across the main half landing's party side and its doorway; the landing opens
  // straight through where the extension puts its own wall and door.
  remove("wall-main-half-landing-rear", "doorway-main-half-landing-rear"),
  // The diagonal stud screen between the hallway and the lobby, with the doorway in it. The two
  // rooms keep their outlines, open to each other along the screen's old line.
  remove("wall-lobby-screen", "door-lobby"),
]);
