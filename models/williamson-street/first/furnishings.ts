/**
 * First floor furnishings: the bathroom's fittings, as in the agent's listing ("panelled bath with
 * shower over, low level WC, wash hand pedestal basin") and its photo of the bathroom, taken from
 * the door looking plan west to the rear wall:
 *
 *            plan north (stair)
 *   +--------------------------------+---------+
 *   | bath (shower over)             | airing  |
 *   |                                | cupbd   |
 *   | WC                             +-------  |  door ▸ landing
 *   |              basin                       |
 *   +------------------------------------------+
 *   rear wall    plan south (bedroom 2)
 *
 * The bath runs along the stair wall from the rear wall to the airing cupboard, the WC stands
 * against the rear wall beside it, and the pedestal basin stands on bedroom 2's wall between the WC
 * and the door's swing. Positions are traced from the photo and sizes are the kinds' defaults
 * except the bath's length, which fills the gap to the cupboard: PROVISIONAL. The shower over the
 * bath and its screen are not modelled; the catalogue's shower is a tray only.
 */
import { add, deg, face, furnishing, mid, mm, pt, sub, type Furnishing } from "../../../src/backend/model/index.js";
import { bathNorth, bed2Bath, cupboardWest, rear } from "./walls.js";

const rearIn = face(rear, "east");
const southIn = face(bed2Bath, "north"); // bedroom 2's side of the bathroom
const northIn = face(bathNorth, "south"); // the stair's side
const cupboardIn = face(cupboardWest, "west");

const bathD = mm(700); // the bath kind's default depth
const toiletD = mm(700); // the toilet kind's default depth
const basinD = mm(450); // the wash-basin kind's default depth
/** ESTIMATE: the gap between the WC's front and the basin's side, from the photo. */
const wcToBasin = mm(175);
const basinW = mm(550);

/** Rear wall to the airing cupboard's west face (1660 mm as modelled). */
const bathL = sub(cupboardIn, rearIn);
const bath = furnishing("bath-bathroom", "bath", pt(mid(rearIn, cupboardIn), sub(northIn, mm(bathD / 2))), {
  name: "Panelled bath with shower over",
  width: bathL,
});

/** Its cistern against the rear wall (back to plan -x), centred in the space beside the bath. */
const bathSouth = sub(northIn, bathD);
const wcFront = add(rearIn, toiletD);
const toilet = furnishing("toilet-bathroom", "toilet", pt(add(rearIn, mm(toiletD / 2)), mid(southIn, bathSouth)), {
  name: "Low-level WC",
  rotation: deg(90),
});

/** Its back to bedroom 2's wall (plan -y), past the WC's front. */
const basin = furnishing(
  "wash-basin-bathroom",
  "wash-basin",
  pt(add(wcFront, add(wcToBasin, mm(basinW / 2))), add(southIn, mm(basinD / 2))),
  { name: "Pedestal basin", rotation: deg(180) },
);

export const furnishings: Furnishing[] = [bath, toilet, basin];
