/**
 * No 4: the house after No 3 - Sutherlands on Elmstead's terrace, as a model of its own that Elmstead refers to as grey
 * context. It has a number and no name (owner). It is Sutherlands again, built by `terraceHouse` (../picton-road-terrace.ts), except that it
 * also has a rear extension like Elmstead's (owner): Elmstead's kind of split-level one, but bigger: about 2.5 m deep by 3.5 m wide (owner), against Elmstead's 1.4 x 2.5 m, from the basement
 * up to a roof that continues the main rear slope, with a door in its rear wall. It does not have Sevenoaks's, the full-width one at
 * basement level, so no lantern, bifold glazing or garden steps. Everything else is Sutherlands's: gabled dormers like
 * Elmstead's but with the rear dormer's window half as wide and a Velux roof window beside it, towards No 5 and 300 mm nearer it than the middle of the gap, and the dormer itself 300 mm nearer No 3 (owner), a patio (smaller, see below) and a 3.5 x 2.5 m shed in the garden, turned 90 degrees (owner): its long side faces the rear wall, with the ridge across the garden.
 *
 * INDICATIVE, NOT MEASURED: "the same as Sutherlands" and "like Elmstead's" are all the owner has said, so these are guesses to replace
 * as they are known:
 * - the extension is against the party wall with the next house (the high-y side), as Elmstead's is against Sevenoaks;
 * - the rear windows the extension stands in front of, the second on the ground and first floors and the basement's, are left out;
 * - the 2.5 x 3.5 m is the extension's outside, from the rear wall's outer face and along the party wall's outer face;
 * - the patio is smaller than Sutherlands's 2 m (owner): it runs only from the rear wall to the extension's rear face, beside the extension, so the garden's level joins the extension there;
 * - the main rear wall is left whole across the extension, and its floors, stair and glazing are not modelled.
 *
 * Its origin is its outside south-west corner, on the party wall's outer face with Sutherlands, so Elmstead places it one
 * frontage past Sutherlands's origin: (0, 8425 + 2 x 7425).
 */
import { terraceHouse } from "../picton-road-terrace.js";

export default terraceHouse({
  slug: "no4",
  name: "No 4",
  basementExtension: false,
  splitExtension: { depth: 2500, width: 3500 },
  patioDepth: 2500,
  basementRearOpenings: true,
  shed: { length: 3500, width: 2500, clearance: 2000, towardsPrevious: 1000, rotated: true },
  rearWallHeight: 4500,
  dormers: "gable",
  rearGableWindowWidth: 1000,
  rearRoofWindow: true,
  rearDormerTowardsPrevious: 300,
  rearRoofWindowTowardsNext: 300,
});
