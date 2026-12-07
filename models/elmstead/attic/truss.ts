/**
 * Elmstead's attic collar truss (owner): one large A-frame across the attic, front to back, in the
 * vertical plane through the two dormers' centres. At the front its chord is buried in
 * wall-small-room-right-attic, whose centreline runs halfway across the front dormer; at the rear
 * the chord runs down under the roof through the middle of the rear dormer. Its collar is in the
 * ceiling, its underside flush with the rooms' flat 2.4 m ceiling.
 *
 * The chords' top faces lie on the roof's underside, meeting at the ridge. Each chord runs down to
 * the wall plate (owner), about 200 mm above the attic floor, where the roof's eaves are: its foot,
 * cut plumb, bears on the plate, so its top face there is one plumb depth above the plate. The
 * plate itself is not modelled. A truss has one foot height, so the front foot is at the same
 * height, inside the front parapet.
 * The section is provisional (not measured); it is narrower than the wall the front chord is
 * buried in.
 */
import { add, mm, pt, sub, truss } from "../../../src/backend/model/index.js";
import { atticEavesHeight, atticFloor, atticRidgeHeight, atticRidgeX, atticRoofPitch, coreW } from "../shared.js";
import { frontDormerCentreY, fromEavesAt } from "./layout.js";

const width = mm(150); // provisional
const depth = mm(200); // provisional

// The foot's bottom corner on the wall plate: the top face is the depth, measured plumb on the
// slope, above it. Each foot is where its slope's underside is at that height.
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
const baseTop = mm(atticEavesHeight + Math.round(depth / Math.cos(rad(atticRoofPitch.rear))));
const frontFootX = mm(Math.round(fromEavesAt(baseTop)));
const rearFootX = sub(coreW, mm(Math.round(fromEavesAt(baseTop, true))));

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
