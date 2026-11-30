/**
 * Elmstead's attic roof: a dual-pitch gable roof over the core, its ridge parallel to the street.
 * The front slope rises from the floor at the front edge (x = 0) and the rear slope from the floor at
 * the core's rear edge (x = coreW), meeting at the ridge (see ../shared.ts). Each plane's underside
 * runs along the gable walls' top edges, and its outline spans the gables' outer faces.
 *
 * The front slope stops at the 700 mm parapet's inner face (x = frontT) rather than running through
 * it: its eaves line stays at the front edge, so the pitch and every height are unchanged, and the
 * roof meets the parapet's back about 320 mm up, below its top, as a parapet gutter would. The gutter
 * itself is out of scope. The thickness and the ridge position are provisional. The extension's roof
 * is a later pass.
 */
import { add, mm, pt, roof, roofPlane } from "../../../src/backend/model/index.js";
import {
  atticRidgeX,
  atticRoofPitch,
  atticRoofThickness,
  coreD,
  coreW,
  extRightY,
  frontT,
  gutterOverhang,
} from "../shared.js";

const floor = mm(0);

export const front = roofPlane(
  "roof-attic-front",
  // From the parapet's inner face to the ridge.
  [pt(frontT, mm(0)), pt(atticRidgeX, mm(0)), pt(atticRidgeX, coreD), pt(frontT, coreD)],
  {
    // Along the front edge, so the slope rises to its left: inwards, towards the ridge. The outline
    // starts behind the parapet, a parapet's thickness uphill of this line.
    eaves: { start: pt(mm(0), coreD), end: pt(mm(0), mm(0)) },
    eavesHeight: floor,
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
    pt(atticRidgeX, mm(0)),
    pt(rearOut, mm(0)),
    pt(rearOut, extRightY),
    pt(coreW, extRightY),
    pt(coreW, coreD),
    pt(atticRidgeX, coreD),
  ],
  {
    eaves: { start: pt(coreW, mm(0)), end: pt(coreW, coreD) },
    eavesHeight: floor,
    pitch: atticRoofPitch.rear,
    thickness: atticRoofThickness,
  },
);

export const roofs = [roof("roof-attic", [front, rear], { name: "Attic roof" })];
