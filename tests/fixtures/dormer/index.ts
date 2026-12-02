/**
 * A dormer fixture: the roofed cottage with one shed dormer and one gabled dormer on the gable's
 * rear plane. Built and rendered by the change's integration checks; the `added-dormer` revision
 * adds a third on the front plane.
 */
import { deg, dormer, mm } from "../../../src/backend/model/index.js";
import { dormerCottage } from "../../support/roof.js";

const model = dormerCottage();
const rear = model.storeys[0]!.roofs![0]!.planes[1]!;
model.storeys[0]!.dormers!.push(
  dormer(
    "dormer-gabled",
    rear,
    { alongEaves: mm(3000), upSlope: mm(1000) },
    {
      width: mm(1500),
      depth: mm(1500),
      frontHeight: mm(1400),
      wallThickness: mm(100),
      roofThickness: mm(150),
    },
    { kind: "gabled", pitch: deg(40) },
    { width: mm(900), height: mm(1000), sillHeight: mm(300) },
    { name: "Gabled dormer" },
  ),
);

export default model;
