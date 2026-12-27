/**
 * No 5 - Bay House: the house after No 4 on Elmstead's terrace, as a model of its own that Elmstead refers to as grey
 * context. For now it is a copy of No 4 (owner): Sutherlands's house with a split-level rear extension like Elmstead's, 2.5 m deep by
 * 3.5 m wide, a turned shed, and flat-roofed box dormers like Sevenoaks's (owner), not No 4's gabled ones. Its own differences are to be added as the owner gives them.
 *
 * INDICATIVE, NOT MEASURED: every guess listed for No 4 (../no4/index.ts) carries over, since nothing here is measured yet.
 *
 * Its origin is its outside south-west corner, on the party wall's outer face with No 4, so Elmstead places it one
 * frontage past No 4's origin: (0, 8425 + 3 x 7425).
 */
import { terraceHouse } from "../house.js";

export default terraceHouse({
  slug: "bay-house",
  name: "No 5 - Bay House",
  basementExtension: false,
  splitExtension: { depth: 2500, width: 3500 },
  patioDepth: 2500,
  basementRearOpenings: true,
  shed: { length: 3500, width: 2500, clearance: 2000, towardsPrevious: 1000, rotated: true },
  dormers: "box",
});
