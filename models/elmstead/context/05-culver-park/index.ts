/**
 * No 5 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 5 Picton Road, then given what the owner's photo of the backs of the houses shows of it. INDICATIVE, NOT MEASURED: everything
 * here is read off one photo from Elmstead's side, so sizes and positions are estimates.
 *
 * It is like house 2 (the owner's reading): a two-storey extension on the low-y side under a rear gable, with glazed double doors under a
 * window, and a single-storey one filling the rest of the plot's width under a low lean-to, but the two-storey one is three quarters of the
 * plot's width (not two thirds) and its walls and ridge are higher (GUESS: eaves 5.6 m, 600 mm over the main house's, so the ridge is as
 * much higher). Depths are house 2's (6.5 m, GUESS). The main house's own walls and roof are the plain copy's.
 * It has a large shed in its back garden (owner): a mono-pitch lean-to against the back wall, the plot's full width and 5 m deep, rising to the full height of that wall (its eaves are a guess).
 * Its end wall is a party wall, so it has no end windows and no stone boundary wall. It is the last house so far, so its fence runs to its own rear wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX } from "../../garden.js";
import { houseDepth } from "../picton-road-terrace.js";
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-5",
  name: "5 Culver Park",
  plot: terracePlot(5),
  ...straightHouseSizes,
  extension: true,
  extWidth: Math.round((houseDepth * 3) / 4),
  extEavesHeight: 5600,
  extFrenchDoors: true,
  sideExtension: true,
  // The single-storey extension's party wall stands on the line behind the main house: the fence stops at its rear wall.
  fenceEndX: gardenOuterX + straightHouseSizes.plotLength - straightHouseSizes.mainDepth - straightHouseSizes.extDepth,
  // A large shed against the back wall, the plot's full width and 5 m deep (owner: it is bigger than the others), its roof as high as the wall: the garden wall of the
  // house in front, 4.5 m above its garden (owner).
  shed: { depth: 5000, wallHeight: 4500 },
  endOfTerrace: false,
});
