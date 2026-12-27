/**
 * No 3 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 3 Picton Road. It has no rear extension for now (it may have one: the neighbours' do not all). It is a placeholder for the house's own details, which are to follow, so nothing here is measured.
 * Its end wall is a party wall, so it has no end windows and no stone boundary wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-3",
  name: "3 Culver Park",
  plot: terracePlot(3),
  ...straightHouseSizes,
  endOfTerrace: false,
  nextHasExtension: false,
});
