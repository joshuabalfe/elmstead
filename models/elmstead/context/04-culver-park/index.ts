/**
 * No 4 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 4 Picton Road, then given what the owner's photo of the backs of the houses shows of it. INDICATIVE, NOT MEASURED: everything
 * here is read off one photo from Elmstead's side, so sizes and positions are estimates.
 *
 * It is like house 2 (the owner's reading): a two-storey extension on the low-y side, and a single-storey one filling the rest of the
 * plot's width, but split half and half, and both have flat roofs (owner: the two-storey one too, so no gable; 150 mm slabs, GUESS). Depths are house 2's (6.5 m, GUESS). No openings are read off the photo yet, so the
 * extension has the plain copy's one window on its first floor and one on its ground floor.
 * It has a large shed in its back garden (owner): a mono-pitch lean-to against the back wall, the plot's full width and about 4 m deep, rising to the full height of that wall (its eaves are a guess).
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
  // Both extensions have flat roofs (owner).
  extRoofKind: "flat",
  sideRoofKind: "flat",
  // The single-storey extension's party wall stands on the line behind the main house: the fence stops at its rear wall.
  fenceEndX: gardenOuterX + straightHouseSizes.plotLength - straightHouseSizes.mainDepth - straightHouseSizes.extDepth,
  // A large shed against the back wall, the plot's full width and about 4 m deep, its roof as high as the wall: the garden wall of the
  // house in front, 4.5 m above its garden (owner).
  shed: { depth: 4000, wallHeight: 4500 },
  endOfTerrace: false,
});
