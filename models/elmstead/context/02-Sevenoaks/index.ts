/**
 * No 2 - Sevenoaks: the house attached to Elmstead on its party-wall side, as a model of its own that Elmstead refers to
 * as grey context (openspec change elm-79-add-context-models). It is built by `terraceHouse` (./picton-road-terrace.ts), where what is
 * measured and what is indicative are said. Its origin is its outside south-west corner, which stands on Elmstead's
 * party wall's outer face, so Elmstead places it at (0, 8425).
 */
import { terraceHouse } from "../picton-road-terrace.js";

export default terraceHouse({
  slug: "sevenoaks",
  name: "No 2 - Sevenoaks",
  basementExtension: true,
  splitExtension: null,
  patioDepth: 3500,
  basementRearOpenings: false,
  shed: null,
  dormers: "box",
});
