/**
 * Elmstead's attic roof: a dual-pitch gable roof over the core, its ridge parallel to the street.
 * The front slope rises from the floor at the front edge (x = 0) and the rear slope from the floor at
 * the core's rear edge (x = coreW), meeting at the ridge (see ../shared.ts). Each plane's underside
 * runs along the gable walls' top edges, and its outline spans the gables' outer faces.
 *
 * The roof passes through the 700 mm front parapet near the floor; a parapet gutter is out of scope.
 * The thickness and the ridge position are provisional. The extension's roof is a later pass.
 */
import { mm, pt, roof, roofPlane } from "../../../src/backend/model/index.js";
import { atticRidgeX, atticRoofPitch, atticRoofThickness, coreD, coreW } from "../shared.js";

const floor = mm(0);

export const front = roofPlane(
  "roof-attic-front",
  [pt(mm(0), mm(0)), pt(atticRidgeX, mm(0)), pt(atticRidgeX, coreD), pt(mm(0), coreD)],
  {
    // Along the front edge, so the slope rises to its left: inwards, towards the ridge.
    eaves: { start: pt(mm(0), coreD), end: pt(mm(0), mm(0)) },
    eavesHeight: floor,
    pitch: atticRoofPitch.front,
    thickness: atticRoofThickness,
  },
);

export const rear = roofPlane(
  "roof-attic-rear",
  [pt(atticRidgeX, mm(0)), pt(coreW, mm(0)), pt(coreW, coreD), pt(atticRidgeX, coreD)],
  {
    eaves: { start: pt(coreW, mm(0)), end: pt(coreW, coreD) },
    eavesHeight: floor,
    pitch: atticRoofPitch.rear,
    thickness: atticRoofThickness,
  },
);

export const roofs = [roof("roof-attic", [front, rear], { name: "Attic roof" })];
