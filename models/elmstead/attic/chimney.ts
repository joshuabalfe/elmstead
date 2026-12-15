/**
 * Elmstead's external chimney stack on the exposed end wall, centred on the gable's apex and so in
 * line with the ridge (x = `atticRidgeX`, 4512): 1200 mm wide and 440 mm deep, from 5 mm inside the
 * end wall's outside face (y = 5) to 5 mm inside its inner face (y = 445), so the stack never
 * stands proud of the wall. The inset keeps its faces off the wall's, which would otherwise be
 * coplanar and z-fight; it is well inside the provisional tolerance. The stack starts at the
 * first-floor breast's top, at the attic slab's soffit (200 mm below the attic floor), its masonry
 * finishing 4460 mm above the attic floor: about 3960 is the ridge's top surface, and the stack
 * stands 500 mm above it. A 150 mm cap stands 75 mm proud on every side, and four 250 mm pots rise
 * 300 mm from it, so they reach 800 mm above the ridge.
 *
 * Every dimension is provisional: the owner's photo gives proportions, not measurements. When the
 * owner measures the stack, each value becomes a constraint with a `note` saying where it came from.
 */
import { add, chimney, divRound, mm, pt, sub } from "../../../src/backend/model/index.js";
import { atticRidgeX } from "../shared.js";

const stackWidth = mm(1200); // provisional
const halfWidth = divRound(stackWidth, 2); // provisional
// Clear of the end wall's faces on both sides, so no face of the stack is coplanar with the wall's.
const stackInset = mm(5);
const stackDepth = mm(440); // provisional: the wall's 450, less the inset each side

export const chimneys = [
  chimney("chimney-end", pt(sub(atticRidgeX, halfWidth), stackInset), pt(add(atticRidgeX, halfWidth), stackInset), {
    thickness: stackDepth,
    bottom: mm(-200),
    top: mm(4460),
    justification: "left",
    cap: { projection: mm(75), thickness: mm(150) }, // provisional
    pots: { count: 4, diameter: mm(250), height: mm(300) }, // provisional
    name: "End chimney",
  }),
];
