/**
 * No 6 Culver Park, the street behind: the plain house (see ../01-culver-park and ../back-street.ts, without houses 2 to 5's extensions, sheds and
 * side extensions) on the next plot, which backs onto the garden of the placeholder No 6 Picton Road (../06-next-house). Like it, it is only there
 * to say the street carries on, so Elmstead refers to it with the same `fade` (openspec change elm-103-fade-out-terrace): as solid as house 5 at the
 * party line between them, and gone at the end of its frontage. Nothing here is measured. Its party fence runs on to its own rear wall.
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
});
