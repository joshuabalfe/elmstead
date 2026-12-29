/**
 * No 1 Culver Park, the street behind: the house whose rear garden backs onto Elmstead's. It is the end of its terrace, a model of its own that
 * Elmstead refers to as grey context, built by `backStreetHouse` (../back-street.ts).
 *
 * Its plot is Elmstead's continued (owner): the party line stays straight and the other boundary keeps the garden's taper, so the plot
 * narrows from 7.4 m at Elmstead's rear wall to about 6 m at the street, 25.5 m on (owner). The main house is 8 m deep (owner) and stands at the
 * front of the plot with its end wall right along the tapered boundary (owner), so it is about 6 m wide at the front and wider behind,
 * with a gabled roof, its gable showing at the end of the terrace and its front on the street line (owner), and a two-storey rear extension about 3.5 x 6.5 m (owner) on the end side, with its
 * gable facing the rear. The ground outside the house is all patio (owner).
 *
 * INDICATIVE, NOT MEASURED: the 35 degree pitch, the 5 m eaves, the walls' thickness, and the windows and door are guesses to replace as they are known.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX, gardenTaper } from "../../garden.js";
import { coreD, coreW } from "../../shared.js";
import { backStreetHouse, firstHouseSizes } from "../back-street.js";

export default backStreetHouse({
  slug: "back-1",
  name: "1 Culver Park",
  plot: {
    startX: gardenOuterX,
    length: firstHouseSizes.plotLength,
    highY: coreD,
    lowY: gardenTaper,
    taper: gardenTaper / (gardenOuterX - coreW),
  },
  ...firstHouseSizes,
  endOfTerrace: true,
  // House 2's extension (see ../02-culver-park) stands on this line from its rear wall, 14.5 m behind the street line.
  fenceEndX: gardenOuterX + firstHouseSizes.plotLength - 14500,
});
