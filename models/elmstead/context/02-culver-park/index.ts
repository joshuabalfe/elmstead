/**
 * No 2 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 2 Picton Road, then given what the owner's photo of the backs of the houses shows of it. INDICATIVE, NOT MEASURED: everything
 * here is read off one photo from Elmstead's side, so sizes and positions are estimates.
 *
 * What the photo shows of it, against house 1's extension on its right:
 * - a two-storey rear extension on the same side (the party line with No 1, the low-y side), under a gable facing the rear, about two thirds
 *   of the plot's width (the owner's reading), under a roof of about house 1's pitch; its depth is hidden, so it is house 1's 6.5 m (GUESS);
 * - a second, single-storey extension filling the rest of the plot's width beside it (owner), as deep as it (GUESS) under a low lean-to roof
 *   against the main rear wall (GUESS: 2.6 m eaves, 5 degrees); no openings are read off the photo;
 * - on its ground floor, glazed double doors onto the patio (here 1.8 m wide and four lights, GUESS), and above them one window of two lights;
 * - the main rear wall beside it is not seen clearly enough to give windows, so it has none yet.
 * Its end wall is a party wall, so it has no end windows and no stone boundary wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX } from "../../garden.js";
import { houseDepth } from "../picton-road-terrace.js";
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-2",
  name: "2 Culver Park",
  plot: terracePlot(2),
  ...straightHouseSizes,
  // The photo shows an extension (house 1's size, a guess); the other straight houses have none yet.
  extension: true,
  // Two thirds of the plot's width, by the owner's reading of the photo; a single-storey extension fills the rest.
  extWidth: Math.round((houseDepth * 2) / 3),
  sideExtension: true,
  // The single-storey extension's party wall stands on the line behind the main house: the fence stops at its rear wall.
  fenceEndX: gardenOuterX + straightHouseSizes.plotLength - straightHouseSizes.mainDepth - straightHouseSizes.extDepth,
  extFrenchDoors: true,
  endOfTerrace: false,
});
