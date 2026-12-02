/**
 * The dormer fixture with a shed dormer added on the gable's front plane, for the Diff picture.
 */
import { addTo, deg, dormer, mm, revise } from "../../../../src/backend/model/index.js";
import base from "../index.js";

const front = base.storeys[0]!.roofs![0]!.planes[0]!;

export default revise(base, [
  addTo("storey-ground", {
    dormers: [
      dormer(
        "dormer-front",
        front,
        { alongEaves: mm(1200), upSlope: mm(1000) },
        {
          width: mm(1500),
          depth: mm(1500),
          frontHeight: mm(1400),
          wallThickness: mm(100),
          roofThickness: mm(150),
        },
        { kind: "shed", pitch: deg(15) },
        { width: mm(900), height: mm(1000), sillHeight: mm(300) },
        { name: "Front dormer" },
      ),
    ],
  }),
]);
