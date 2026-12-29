/**
 * No 3 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 3 Picton Road, then given what the owner's photo of the backs of the houses shows of it. INDICATIVE, NOT MEASURED: everything
 * here is read off one photo from Elmstead's side, so sizes and positions are estimates.
 *
 * What the photo shows of it (the owner's reading):
 * - a two-storey extension across the whole width of the plot, under a gable facing the rear, with three windows on its first floor;
 * - a single-storey extension below that, behind it and as wide, under a low lean-to roof against the gable, with glazed doors across
 *   its rear wall.
 * The depths are hidden, so (GUESS) the two together are house 1's 6.5 m deep: 3.5 m two-storey and 3 m single-storey, and the single-storey's
 * eaves, pitch and bifold doors (the extension's full width less 2 m, five leaves) are guesses like house 2's lean-to. The main rear wall shows no windows yet.
 * It has a large shed in its back garden (owner): a mono-pitch lean-to against the back wall, the plot's full width and about 4 m deep, rising to the full height of that wall (its eaves are a guess).
 * Its end wall is a party wall, so it has no end windows and no stone boundary wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX } from "../../garden.js";
import { houseDepth } from "../picton-road-terrace.js";
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

const twoStoreyDepth = 3500;
const singleDepth = 3000;

export default backStreetHouse({
  slug: "back-3",
  name: "3 Culver Park",
  plot: terracePlot(3),
  ...straightHouseSizes,
  extension: true,
  extWidth: houseDepth,
  extDepth: twoStoreyDepth,
  rearSingleDepth: singleDepth,
  extGableWindows: 3,
  // Its extensions' walls stand on the party line behind the main house, so the fence stops at their rear wall.
  fenceEndX: gardenOuterX + straightHouseSizes.plotLength - straightHouseSizes.mainDepth - twoStoreyDepth - singleDepth,
  // A large shed against the back wall, the plot's full width and about 4 m deep, its roof as high as the wall: the garden wall of the
  // house in front, 4.5 m above its garden (owner).
  shed: { depth: 4000, wallHeight: 4500 },
  endOfTerrace: false,
});
