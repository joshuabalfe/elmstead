/**
 * Elmstead's attic collar truss (owner): one large A-frame across the attic, front to back, in the
 * vertical plane through the two dormers' centres. At the front its chord is buried in
 * wall-small-room-right-attic, whose centreline runs halfway across the front dormer; at the rear
 * the chord runs down under the roof through the middle of the rear dormer. Its collar is in the
 * ceiling, its underside flush with the rooms' flat 2.4 m ceiling.
 *
 * The chords' top faces lie on the roof's underside, meeting at the ridge. At the rear the chord
 * sits on the short wall that carries the wall plate (owner), notched over it (a birdsmouth): its
 * plumb-cut end is over the wall's middle, and the part of the chord that overlaps the wall stands
 * for the notch, which is not modelled as a cut (owner). A truss has one foot height, so the front
 * foot is at the same height, just behind the parapet. How the front chord bears is still to be
 * found out.
 * The section is provisional (not measured); it is narrower than the wall the front chord is
 * buried in.
 */
import { add, divRound, mm, pt, sub, truss } from "../../../src/backend/model/index.js";
import { atticFloor, atticRidgeHeight, atticRidgeX, coreW, rearT } from "../shared.js";
import { frontDormerCentreY, slopeXAt, undersideAt } from "./layout.js";

const width = mm(150); // provisional
const depth = mm(200); // provisional

// The rear foot's end over the middle of the plate wall; the top face there is on the underside.
const baseTop = mm(Math.round(undersideAt(sub(coreW, divRound(rearT, 2)))));
const frontFootX = mm(Math.round(slopeXAt(baseTop, "front")));
const rearFootX = mm(Math.round(slopeXAt(baseTop, "rear")));

export const trusses = [
  truss(
    "truss-attic",
    pt(frontFootX, frontDormerCentreY),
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
