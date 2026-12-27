/**
 * No 5 Culver Park, the street behind: house 1 copied (see ../01-culver-park and ../back-street.ts) onto its own plot, which backs onto the
 * garden of No 5 Picton Road. It is a placeholder for the house's own details, which are to follow, so nothing here is measured.
 * The last house of the street so far: its party fence runs on to its own rear wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-5",
  name: "5 Culver Park",
  plot: terracePlot(5),
  ...straightHouseSizes,
  endOfTerrace: false,
  nextHouse: false,
});
