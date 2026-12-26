/**
 * No 3 - Sutherlands: the next house along Elmstead's terrace, past No 2 - Sevenoaks, as a model of its own that Elmstead
 * refers to as grey context. It is Sevenoaks again, built by `terraceHouse` (../elmstead-neighbour/house.ts), except that it has
 * no basement extension (owner): no rear extension, lantern, sunken patio or garden steps, so its rear wall stands on the garden.
 *
 * INDICATIVE, NOT MEASURED: "almost identical to Sevenoaks" is all the owner has said, so its frontage, levels, front, windows
 * and roof are Sevenoaks's, which are themselves indicative (see house.ts). Replace each with a measurement as it is known.
 *
 * Its dormers are not Sevenoaks's flat-roofed boxes (owner): they are gabled, the same as Elmstead's (2 m windows under 32 degree gables,
 * centred over the first-floor bay).
 *
 * Its origin is its outside south-west corner, which stands on the party wall's outer face with Sevenoaks, so Elmstead places
 * it one Sevenoaks frontage past Sevenoaks's own origin: (0, 8425 + 7425).
 */
import { terraceHouse } from "../elmstead-neighbour/house.js";

export default terraceHouse({
  slug: "sutherlands",
  name: "No 3 - Sutherlands",
  basementExtension: false,
  dormers: "gable",
});
