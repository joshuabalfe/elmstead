/**
 * Elmstead's attic roof: a dual-pitch gable roof over the core, its ridge parallel to the street.
 * The front slope rises from the eaves at the front edge (x = 0) and the rear slope from the eaves at
 * the core's rear edge (x = coreW), both at the wall plates' height (see ../shared.ts), meeting at
 * the ridge. Each plane's underside runs along the gable walls' top edges (except at the front, where
 * each gable's parapet return stands up through the slab), and its outline stops 25 mm short of the
 * gables' outer faces.
 *
 * The front slope stops at the 700 mm parapet's inner face (x = frontT) rather than running through
 * it: its eaves line stays at the front edge, so the pitch and every height are unchanged, and the
 * roof meets the parapet's back about 520 mm up, below its top, as a parapet gutter would. The gutter
 * itself is out of scope. The thickness and the ridge position are provisional. The extension's roof
 * is a later pass.
 */
import { add, mm, pt, roof, roofPlane, sub } from "../../../src/backend/model/index.js";
import {
  atticEavesHeight,
  atticRidgeX,
  atticRoofPitch,
  atticRoofThickness,
  coreD,
  coreW,
  extRightY,
  frontT,
  gutterOverhang,
} from "../shared.js";

const verge = mm(25); // how far each plane stops short of a gable's outer face

export const front = roofPlane(
  "roof-attic-front",
  // From the parapet's inner face to the ridge.
  // It stops a little short of each gable's outer face, so its end faces stand clear of the gables'
  // parapet returns, which rise inside the slab (coplanar faces would z-fight).
  [pt(frontT, verge), pt(atticRidgeX, verge), pt(atticRidgeX, sub(coreD, verge)), pt(frontT, sub(coreD, verge))],
  {
    // Along the front edge, so the slope rises to its left: inwards, towards the ridge. The outline
    // starts behind the parapet, a parapet's thickness uphill of this line.
    eaves: { start: pt(mm(0), coreD), end: pt(mm(0), mm(0)) },
    eavesHeight: atticEavesHeight,
    pitch: atticRoofPitch.front,
    thickness: atticRoofThickness,
  },
);

// Past the rear eaves by the gutter overhang, but only beside the extension: over it, the slope
// meets the extension roof, which an overhang would cut into.
const rearOut = add(coreW, gutterOverhang);

export const rear = roofPlane(
  "roof-attic-rear",
  [
    pt(atticRidgeX, verge),
    pt(rearOut, verge),
    pt(rearOut, extRightY),
    pt(coreW, extRightY),
    pt(coreW, sub(coreD, verge)),
    pt(atticRidgeX, sub(coreD, verge)),
  ],
  {
    eaves: { start: pt(coreW, mm(0)), end: pt(coreW, coreD) },
    eavesHeight: atticEavesHeight,
    pitch: atticRoofPitch.rear,
    thickness: atticRoofThickness,
  },
);

export const roofs = [roof("roof-attic", [front, rear], { name: "Attic roof" })];
