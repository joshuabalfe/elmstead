/**
 * Example cottage, furnished, with the bedroom made a home office: a nested revision, a revision of
 * the furnished revision. It is an illustrative proposal, to show how one revision builds on another.
 *
 * It lives in the parent folder revision's own revisions/ folder and imports the parent, so its base
 * is the furnished cottage, not the bare one: its outputs are example-cottage@furnished@home-office,
 * and its diff and the viewer's Diff mode show only what it changes on top of the furniture.
 *
 *   +------------+   north
 *   | day bed    |
 *   |            |
 *   |  chair desk|
 *   |       shelf|
 *   +------------+   south
 *
 * The bed goes, the room is renamed, and a day bed and a desk chair come in; the desk and shelf the
 * parent put against the east wall stay where they are.
 */
import { addTo, deg, furnishing, mm, pt, remove, replace, revise } from "../../../../../../src/backend/model/index.js";
import parent from "../index.js";

const ground = parent.storeys[0]!;
const bedroom = ground.rooms.find((r) => r.id === "room-bedroom")!;
const [southWest, southEast, northEast] = bedroom.outline;
const west = southWest!.x;
const east = southEast!.x;
const south = southWest!.y;
const north = northEast!.y;

// A day bed (a sofa, 2000 by 900) with its back against the north wall, in place of the bed.
const dayBed = furnishing("sofa-bedroom", "sofa", pt(mm((west + east) / 2), mm(north - 450)), { name: "Day bed" });
// A chair at the parent's desk, which stands 700 across against the east wall at 900 from the south
// wall: a quarter turn faces it east, towards the desk.
const chair = furnishing("chair-bedroom", "chair", pt(mm(east - 700 - 300), mm(south + 900)), {
  name: "Desk chair",
  rotation: deg(90),
});

export default revise(parent, [
  remove("bed-bedroom"),
  replace({ ...bedroom, name: "Home office" }),
  addTo("storey-ground", { furnishings: [dayBed, chair] }),
]);
