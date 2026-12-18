/**
 * Example cottage, landscaped: an illustrative proposal that plants one of each kind of tree
 * (proof of concept) in the garden round the cottage, to show how trees are written.
 *
 *   plan x east, y north, mm; the cottage is 8 m by 6 m with its front door to the south
 *
 *   conical  (-3, -3.5)  front garden, south-west
 *   round    (-4,  3)    west side
 *   palm     ( 7, 11)    behind the cottage, north
 *   cordyline(12,  3)    east side: a forked cabbage palm, 9 m tall
 *
 * Every tree stands clear of the cottage and of the rear-extension revision's lean-to.
 */
import { addTo, m, mm, pt, revise, tree } from "../../../../../src/backend/model/index.js";
import base from "../../index.js";

export default revise(base, [
  addTo("storey-ground", {
    trees: [
      tree("tree-cordyline", "cordyline", pt(m(12), m(3)), {
        trunkDiameter: mm(500),
        trunkHeight: m(7),
        height: m(9),
        canopyDiameter: m(7.5),
      }),
      tree("tree-palm", "palm", pt(m(7), m(11)), {
        trunkDiameter: mm(350),
        trunkHeight: m(5),
        height: m(6.5),
        canopyDiameter: m(4.5),
      }),
      tree("tree-round", "round", pt(m(-4), m(3)), {
        trunkDiameter: mm(300),
        trunkHeight: m(2),
        height: m(5),
        canopyDiameter: m(3.5),
      }),
      tree("tree-conical", "conical", pt(m(-3), m(-3.5)), {
        trunkDiameter: mm(250),
        trunkHeight: m(1),
        height: m(4.5),
        canopyDiameter: m(2.5),
      }),
    ],
  }),
]);
