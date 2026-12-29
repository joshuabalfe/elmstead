/**
 * No 6 Culver Park, the street behind: house 5 again (see ../05-culver-park and ../back-street.ts) on the next plot, which backs onto the garden
 * of the placeholder No 6 Picton Road (../06-next-house). Like it, it is only there to say the street carries on, so Elmstead refers to it with the
 * same `fade` (openspec change elm-102-fade-out-terrace): as solid as house 5 at the party line between them, and gone at the end of its frontage.
 * Nothing here is measured. Its party fence is house 5's again, running on to its own rear wall.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { backStreetHouse, straightHouseSizes, terracePlot } from "../back-street.js";

export default backStreetHouse({
  slug: "back-6",
  name: "6 Culver Park",
  plot: terracePlot(6),
  ...straightHouseSizes,
  endOfTerrace: false,
  nextHasExtension: false,
});
