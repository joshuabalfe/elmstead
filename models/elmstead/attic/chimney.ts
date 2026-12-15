/**
 * Elmstead's external chimney stack on the exposed end wall, centred on the gable's apex and so in
 * line with the ridge (x = `atticRidgeX`, 4512): 1200 mm wide, 610 mm deep, from 10 mm proud of the
 * end wall's outside face (y = −10) to the breast face (y = 600). The 10 mm projection keeps its
 * outside face off the wall's, which would otherwise be coplanar and z-fight; it is well inside the
 * provisional tolerance. The stack starts at the first-floor breast's top, at the attic slab's
 * soffit (200 mm below the attic floor), and finishes 5800 mm above the attic floor, 1900 mm above
 * the ridge's top surface, so it reads clearly against the roof from ordinary angles. A 150 mm cap
 * stands 75 mm proud on every side, and two 200 mm pots rise 400 mm from it.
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
    thickness: mm(610),
    bottom: mm(-200),
    top: mm(5800),
    justification: "left",
    cap: { projection: mm(75), thickness: mm(150) }, // provisional
    pots: { count: 2, diameter: mm(200), height: mm(400) }, // provisional
    name: "End chimney",
  }),
];
