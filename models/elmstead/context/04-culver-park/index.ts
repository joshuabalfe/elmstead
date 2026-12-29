/**
 * No 4 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 4 Picton Road, then given what the owner's photo of the backs of the houses shows of it. INDICATIVE, NOT MEASURED: everything
 * here is read off one photo from Elmstead's side, so sizes and positions are estimates.
 *
 * It is like house 2 (the owner's reading): a two-storey extension on the low-y side under a gable facing the rear, and a single-storey one
 * filling the rest of the plot's width, but split half and half, and the single-storey one has a flat roof (GUESS: that it is the
 * single-storey one, 2.6 m high, with a 150 mm slab). Depths are house 2's (6.5 m, GUESS). No openings are read off the photo yet, so the
 * extension has the plain copy's one window on its first floor and one on its ground floor.
 * Its end wall is a party wall, so it has no end windows and no stone boundary wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX } from "../../garden.js";
import { houseDepth } from "../picton-road-terrace.js";
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-4",
  name: "4 Culver Park",
  plot: terracePlot(4),
  ...straightHouseSizes,
  extension: true,
  extWidth: Math.round(houseDepth / 2),
  sideExtension: true,
  sideRoofKind: "flat",
  // The single-storey extension's party wall stands on the line behind the main house: the fence stops at its rear wall.
  fenceEndX: gardenOuterX + straightHouseSizes.plotLength - straightHouseSizes.mainDepth - straightHouseSizes.extDepth,
  endOfTerrace: false,
});
