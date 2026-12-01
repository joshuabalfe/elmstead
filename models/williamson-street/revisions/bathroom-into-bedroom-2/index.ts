/**
 * Williamson Street, the bathroom moved into bedroom 2. The owner asked for a layout that moves her
 * bathroom into bedroom 2, ideally with room for a large bath, a separate shower, a WC and a basin.
 * Bedroom 2 is 3.43 × 2.18 m, against the old bathroom's 2.44 × 1.42 m:
 *
 *            plan north (old bathroom, now a study)
 *   +----------------------------------+------------------+
 *   |            [ vanity basin ]      |  door ▸ landing  |
 *   |  +----+                          +------------------+
 *   |  | b  |                                             |
 *   |  | a  |                        +--------------------|
 *   |  | t  |   WC                   | shower 1500 × 900  |
 *   +-------------------------------------------------------+
 *   rear wall (window over the bath)   plan south (party wall)
 *
 * - The bath is a 1650 × 750 mm freestanding one under the window on the rear wall, under the rear
 *   slope's lower ceiling (2.0 m at the wall), where nobody needs to stand. It runs plan north,
 *   centred between the party wall and the study's wall with 265 mm clear at each end, and stands
 *   150 mm off the rear wall. The window's sill, at 700 mm, clears its rim.
 * - The shower is a 1500 × 900 mm tray in the south-east corner, under the full 2.75 m ceiling and
 *   clear of the door's swing. Its screen is not modelled; the catalogue's shower is a tray only.
 * - The WC stands on the south party wall, midway between the bath and the shower.
 * - The 1200 × 500 mm vanity basin is in the north-east corner of the room's main part, its back to
 *   the study's wall and its side against the door's return.
 * - Bedroom 2's door stays as it is, and becomes the bathroom's door.
 * - The old bathroom loses its fittings and becomes a study, keeping the airing cupboard and its
 *   boiler. Its door is unchanged.
 *
 * The sizes are typical products, and their positions are ESTIMATES. Nothing checks clearances.
 */
import {
  add,
  addTo,
  deg,
  face,
  furnishing,
  mid,
  mm,
  pt,
  remove,
  replace,
  revise,
  sub,
} from "../../../../src/backend/model/index.js";
import { rooms } from "../../first/rooms.js";
import { bathFront, bed2Bath, cross, partySouth, rear } from "../../first/walls.js";
import base from "../../index.js";

const rearIn = face(rear, "east");
const southIn = face(partySouth, "north");
const eastIn = face(cross, "west"); // the landing's side
const northIn = face(bed2Bath, "south"); // the old bathroom's side
/** The west face of the door's return: the end of the bathroom's front wall, closing the door's recess. */
const returnW = face(bathFront, "west");

const room = (id: string) => {
  const r = rooms.find((r) => r.id === id);
  if (!r) throw new Error(`no room ${id}`);
  return r;
};

// ── Fittings (typical sizes) ────────────────────────────────────────────────────────────────
const bathL = mm(1650);
const bathW = mm(750);
/** A freestanding bath stands clear of the wall. */
const bathOffWall = mm(150);
const showerL = mm(1500);
const showerW = mm(900);
const toiletD = mm(700);
const vanityW = mm(1200);
const vanityD = mm(500);
const bathEast = add(add(rearIn, bathOffWall), bathW);

/** Under the window, turned to run plan north, centred between the party wall and the study's wall. */
const bath = furnishing("bath-bed2", "bath", pt(sub(bathEast, mm(bathW / 2)), mid(southIn, northIn)), {
  name: "Freestanding bath",
  width: bathL,
  depth: bathW,
  rotation: deg(90),
});
const shower = furnishing("shower-bed2", "shower", pt(sub(eastIn, mm(showerL / 2)), add(southIn, mm(showerW / 2))), {
  name: "Walk-in shower",
  width: showerL,
  depth: showerW,
});
/** The cistern against the south party wall (back to plan -y), midway between the bath and the shower. */
const toilet = furnishing(
  "toilet-bed2",
  "toilet",
  pt(mid(bathEast, sub(eastIn, showerL)), add(southIn, mm(toiletD / 2))),
  {
    name: "WC",
    rotation: deg(180),
  },
);
/** In the corner of the study's wall (its back, plan +y) and the door's return (its east side). */
const basin = furnishing(
  "wash-basin-bed2",
  "wash-basin",
  pt(sub(returnW, mm(vanityW / 2)), sub(northIn, mm(vanityD / 2))),
  {
    name: "Vanity basin",
    width: vanityW,
    depth: vanityD,
  },
);

export default revise(base, [
  remove("bath-bathroom", "toilet-bathroom", "wash-basin-bathroom"),
  replace({ ...room("room-bed2"), name: "Bathroom" }, { ...room("room-bathroom"), name: "Study" }),
  addTo("storey-first", { furnishings: [bath, shower, toilet, basin] }),
]);
