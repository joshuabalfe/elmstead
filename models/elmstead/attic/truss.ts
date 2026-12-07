/**
 * Elmstead's attic collar truss (owner): one large A-frame across the attic, front to back, in the
 * vertical plane through the two dormers' centres. At the front its chord is buried in
 * wall-small-room-right-attic, whose centreline runs halfway across the front dormer; at the rear
 * the chord runs down under the roof through the middle of the rear dormer. Its collar is in the
 * ceiling, its underside flush with the rooms' flat 2.4 m ceiling.
 *
 * The chords' top faces lie on the roof's underside, meeting at the ridge. The feet stand where the
 * underside comes down to the front parapet's inner face, and at the same height on the rear slope.
 * The section is provisional (not measured); it is narrower than the wall the front chord is
 * buried in.
 */
import { add, mm, pt, sub, truss } from "../../../src/backend/model/index.js";
import { atticFloor, atticRidgeHeight, atticRidgeX, coreW, frontT } from "../shared.js";
import { frontDormerCentreY, undersideAt } from "./layout.js";

const width = mm(150); // provisional
const depth = mm(200); // provisional

// The front foot at the parapet's inner face; the rear foot where the rear slope's underside is at
// the same height.
const baseTop = mm(Math.round(undersideAt(frontT)));
const rearFootX = sub(coreW, mm(Math.round((baseTop * (coreW - atticRidgeX)) / atticRidgeHeight)));

export const trusses = [
  truss(
    "truss-attic",
    pt(frontT, frontDormerCentreY),
    pt(rearFootX, frontDormerCentreY),
    pt(atticRidgeX, frontDormerCentreY),
    {
      baseTop,
      apexTop: atticRidgeHeight,
      collarTop: add(atticFloor.ceilingHeight, depth),
      width,
      depth,
      name: "Attic truss",
    },
  ),
];
