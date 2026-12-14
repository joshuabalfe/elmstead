/**
 * Elmstead's external chimney stack on the exposed end wall. It continues the living/dining chimney
 * breasts: 1200 mm wide, centred on their 2800 mm run (x 1150–3950), and 610 mm deep, from 10 mm
 * proud of the end wall's outside face (y = −10) to the breast face (y = 600), so its inner face is
 * flush with the breasts below. The 10 mm projection keeps its outside face off the wall's, which
 * would otherwise be coplanar and z-fight; it is well inside the provisional tolerance. The stack
 * starts at the first-floor breast's top, at the attic slab's soffit (200 mm below the attic floor),
 * and finishes 5200 mm above the attic floor, 1240 mm above the ridge's top surface.
 *
 * Every dimension is provisional: the owner's photo gives proportions, not measurements. When the
 * owner measures the stack, each value becomes a constraint with a `note` saying where it came from.
 */
import { chimney, mm, pt } from "../../../src/backend/model/index.js";

export const chimneys = [
  chimney("chimney-end", pt(mm(1950), mm(-10)), pt(mm(3150), mm(-10)), {
    thickness: mm(610),
    bottom: mm(-200),
    top: mm(5200),
    justification: "left",
    name: "End chimney",
  }),
];
