/**
 * Elmstead's external chimney stack on the exposed end wall, centred on the gable's apex and so in
 * line with the ridge (x = `atticRidgeX`, 4512): 1200 mm wide and 450 mm deep, the end wall's own
 * thickness, from 10 mm proud of its outside face (y = −10) to y = 440, just inside its inner face.
 * The 10 mm projection keeps the stack's outside face off the wall's, which would otherwise be
 * coplanar and z-fight; it is well inside the provisional tolerance. The stack starts at the
 * first-floor breast's top, at the attic slab's soffit (200 mm below the attic floor), its masonry
 * finishing 4460 mm above the attic floor: about 3960 is the ridge's top surface, and the stack
 * stands 500 mm above it. A 150 mm cap stands 75 mm proud on every side, and four 200 mm pots rise
 * 400 mm from it, so they reach 900 mm above the ridge.
 *
 * Every dimension is provisional: the owner's photo gives proportions, not measurements. When the
 * owner measures the stack, each value becomes a constraint with a `note` saying where it came from.
 */
import { add, chimney, divRound, mm, pt, sub } from "../../../src/backend/model/index.js";
import { atticRidgeX } from "../shared.js";

const stackWidth = mm(1200); // provisional
const halfWidth = divRound(stackWidth, 2); // provisional

export const chimneys = [
  chimney("chimney-end", pt(sub(atticRidgeX, halfWidth), mm(-10)), pt(add(atticRidgeX, halfWidth), mm(-10)), {
    thickness: mm(450),
    bottom: mm(-200),
    top: mm(4460),
    justification: "left",
    cap: { projection: mm(75), thickness: mm(150) }, // provisional
    pots: { count: 4, diameter: mm(200), height: mm(400) }, // provisional
    name: "End chimney",
  }),
];
