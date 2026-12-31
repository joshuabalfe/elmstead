/**
 * Elmstead, stairwell extension: how the proposal changes the owner's measurements. The rear hall,
 * measured 2 m across from the extension's right wall to the party wall, becomes 3.1 m in the
 * proposal (owner, 31 December 2026: 300 mm wider than the first 2.8 m proposal).
 */
import { m, replaceConstraint, reviseConstraints } from "../../../../src/backend/constraints/index.js";
import base from "../../constraints.js";

const rearHallDepth = base.flatMap((g) => g.constraints).find((c) => c.id === "rear-hall-depth")!;

export default reviseConstraints(base, [
  replaceConstraint({
    ...rearHallDepth,
    note: "Stairwell extension proposal (owner, 31 December 2026): 3.1 m clear, extension right wall to party wall (2.8 m plus 300 mm)",
    distance: m(3.1),
  }),
]);
