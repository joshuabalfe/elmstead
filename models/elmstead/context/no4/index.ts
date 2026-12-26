/**
 * No 4: the house after No 3 - Sutherlands on Elmstead's terrace, as a model of its own that Elmstead refers to as grey
 * context. It has a number and no name (owner). It is Sutherlands again, built by `terraceHouse` (../house.ts), except that it
 * also has a rear basement extension like Elmstead's (owner): the same 3.5 m extension with its roof lantern and bifold glazing,
 * as Sevenoaks's is. Everything else is Sutherlands's: gabled dormers like Elmstead's, and a 3.5 x 2.5 m shed in the garden.
 *
 * INDICATIVE, NOT MEASURED: "the same as Sutherlands" is all the owner has said, so these are guesses to replace as they are known:
 * - the patio past the extension is 2 m deep, Sutherlands's (Sevenoaks's, with its extension, is 3.5 m), with the garden steps down from it that the builder gives a house with an extension, whose size and place are Sevenoaks's guess;
 * - there is no door and window in the basement's rear wall, since the extension's bifold glazing is there instead;
 * - the shed is where Sutherlands's is, 2 m from the rear wall and 1 m towards the previous house.
 *
 * Its origin is its outside south-west corner, on the party wall's outer face with Sutherlands, so Elmstead places it one
 * frontage past Sutherlands's origin: (0, 8425 + 2 x 7425).
 */
import { terraceHouse } from "../house.js";

export default terraceHouse({
  slug: "no4",
  name: "No 4",
  basementExtension: true,
  patioDepth: 2000,
  basementRearOpenings: false,
  shed: { length: 3500, width: 2500, clearance: 2000, towardsPrevious: 1000 },
  dormers: "gable",
});
