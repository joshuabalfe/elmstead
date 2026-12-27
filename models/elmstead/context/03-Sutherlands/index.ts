/**
 * No 3 - Sutherlands: the next house along Elmstead's terrace, past No 2 - Sevenoaks, as a model of its own that Elmstead
 * refers to as grey context. It is Sevenoaks again, built by `terraceHouse` (../picton-road-terrace.ts), except that it has
 * no basement extension (owner): no rear extension, lantern or bifold glazing. It has a sunken patio, but a much smaller one, 2 m deep (owner), against Sevenoaks's 3.5 m, with no garden steps from it (none are known), so its rear wall stands on the patio. That wall has a door and a window at basement level, in line with the windows above (owner); the window is the one nearer Sevenoaks and the door the one nearer No 4 (owner, swapped from the first guess).
 *
 * INDICATIVE, NOT MEASURED: "almost identical to Sevenoaks" is all the owner has said, so its frontage, levels, front, windows
 * and roof are Sevenoaks's, which are themselves indicative (see picton-road-terrace.ts). Replace each with a measurement as it is known.
 *
 * Its garden has a 3.5 x 2.5 m shed (owner), lengthways along the garden with its short side towards the rear wall. It stands 2 m
 * from the rear wall (owner). It is moved 1 m from the middle of the garden towards Sevenoaks (owner). Its 2.2 m height and slope are estimates.
 *
 * It has a Velux roof window on its rear slope (owner), beside the dormer towards No 4, like No 4's: Elmstead's 780 x 980 mm, 300 mm past the middle of the gap towards No 4; its height up the slope is a guess.
 *
 * Its dormers are not Sevenoaks's flat-roofed boxes (owner): they are gabled, the same as Elmstead's (2 m windows under 32 degree gables,
 * centred over the first-floor bay).
 *
 * Its origin is its outside south-west corner, which stands on the party wall's outer face with Sevenoaks, so Elmstead places
 * it one Sevenoaks frontage past Sevenoaks's own origin: (0, 8425 + 7425).
 */
import { terraceHouse } from "../picton-road-terrace.js";

export default terraceHouse({
  slug: "sutherlands",
  name: "No 3 - Sutherlands",
  basementExtension: false,
  splitExtension: null,
  patioDepth: 2000,
  basementRearOpenings: true,
  basementDoorAtHighY: true,
  shed: { length: 3500, width: 2500, clearance: 2000, towardsPrevious: 1000 },
  rearWallHeight: 4500,
  dormers: "gable",
  rearRoofWindow: true,
  rearRoofWindowTowardsNext: 300,
});
