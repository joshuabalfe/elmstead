/**
 * No 1 on the street behind: the house whose rear garden backs onto Elmstead's. It is the end of its terrace, a model of its own that
 * Elmstead refers to as grey context, built by `backStreetHouse` (../back-street.ts).
 *
 * Its plot is Elmstead's continued (owner): the party line stays straight and the other boundary keeps the garden's taper, so the plot
 * narrows from 7.4 m at Elmstead's rear wall to about 6 m at the street, 25.5 m on (owner). The main house is about 6 x 8 m (owner)
 * with a gabled roof, its gable showing at the end of the terrace, and a two-storey rear extension about 3 x 6.5 m (owner) with its
 * gable facing the rear. The ground outside the house is all patio (owner).
 *
 * INDICATIVE, NOT MEASURED: the 1 m front yard, the 35 degree pitch, the 5 m eaves, the walls' thickness, the windows and door, and the
 * extension standing against the party wall (the high-y side) rather than the end side are guesses to replace as they are known.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { gardenOuterX, gardenTaper } from "../../garden.js";
import { coreD, coreW } from "../../shared.js";
import { backStreetHouse, firstHouseSizes } from "../back-street.js";

export default backStreetHouse({
  slug: "back-1",
  name: "Back Street No 1",
  plot: {
    startX: gardenOuterX,
    length: firstHouseSizes.plotLength,
    highY: coreD,
    lowY: gardenTaper,
    taper: gardenTaper / (gardenOuterX - coreW),
  },
  ...firstHouseSizes,
  endOfTerrace: true,
});
