/**
 * Williamson Street, the bathroom moved into bedroom 2. The owner asked for a layout that moves her
 * bathroom into bedroom 2, ideally with room for a large bath, a separate shower, a WC and a basin.
 * Bedroom 2 is 3.43 × 2.18 m, against the old bathroom's 2.44 × 1.42 m:
 *
 *            plan north (old bathroom, now a study)
 *   +----------------------------------+------------------+
 *   | b                                |  door ▸ landing  |
 *   | a                                +------------------+
 *   | t        [ vanity basin ]                           |
 *   | h                              +--------------------|
 *   |             WC                 | shower 1200 × 900  |
 *   +-------------------------------------------------------+
 *   rear wall (window over the bath)   plan south (party wall)
 *
 * - The bath is a large 1800 × 800 mm one along the rear wall, under the rear slope's lower ceiling
 *   (2.0 m at the wall), where nobody needs to stand. The bedroom's window is above it: its sill,
 *   at 700 mm, clears the bath's rim.
 * - The shower is a 1200 × 900 mm tray in the south-east corner, under the full 2.75 m ceiling and
 *   clear of the door's swing. Its screen is not modelled; the catalogue's shower is a tray only.
 * - The WC stands on the south party wall, midway between the bath and the shower. Facing it on
 *   the north wall is a 1200 × 500 mm vanity basin, with about 980 mm between the WC's front and
 *   the vanity's.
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
import { bed2Bath, cross, partySouth, rear } from "../../first/walls.js";
import base from "../../index.js";

const rearIn = face(rear, "east");
const southIn = face(partySouth, "north");
const eastIn = face(cross, "west"); // the landing's side
const northIn = face(bed2Bath, "south"); // the old bathroom's side

const room = (id: string) => {
  const r = rooms.find((r) => r.id === id);
  if (!r) throw new Error(`no room ${id}`);
  return r;
};

// ── Fittings (typical sizes) ────────────────────────────────────────────────────────────────
const bathL = mm(1800);
const bathW = mm(800);
const showerL = mm(1200);
const showerW = mm(900);
const toiletD = mm(700);
const vanityW = mm(1200);
const vanityD = mm(500);
/** The WC, and the vanity facing it, centred between the bath and the shower. */
const toiletX = mid(add(rearIn, bathW), sub(eastIn, showerL));

/** Along the rear wall from the south party wall, so it is turned to run plan north. */
const bath = furnishing("bath-bed2", "bath", pt(add(rearIn, mm(bathW / 2)), add(southIn, mm(bathL / 2))), {
  name: "Large bath",
  width: bathL,
  depth: bathW,
  rotation: deg(90),
});
const shower = furnishing("shower-bed2", "shower", pt(sub(eastIn, mm(showerL / 2)), add(southIn, mm(showerW / 2))), {
  name: "Walk-in shower",
  width: showerL,
  depth: showerW,
});
/** The cistern against the south party wall (back to plan -y). */
const toilet = furnishing("toilet-bed2", "toilet", pt(toiletX, add(southIn, mm(toiletD / 2))), {
  name: "WC",
  rotation: deg(180),
});
/** Its back to the north wall (plan +y), facing the WC. */
const basin = furnishing("wash-basin-bed2", "wash-basin", pt(toiletX, sub(northIn, mm(vanityD / 2))), {
  name: "Vanity basin",
  width: vanityW,
  depth: vanityD,
});

export default revise(base, [
  remove("bath-bathroom", "toilet-bathroom", "wash-basin-bathroom"),
  replace({ ...room("room-bed2"), name: "Bathroom" }, { ...room("room-bathroom"), name: "Study" }),
  addTo("storey-first", { furnishings: [bath, shower, toilet, basin] }),
]);
