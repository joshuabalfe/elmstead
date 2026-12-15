/**
 * Elmstead, stairwell extension: how the proposal changes the owner's measurements. The rear hall,
 * measured 2 m across from the extension's right wall to the party wall, becomes 2.8 m in the
 * proposal (user, 15 December 2026). The main stair's two flight widths were measured from its spine
 * wall, which the proposal removes (user, 15 December 2026), so they go with it.
 */
import {
  m,
  removeConstraint,
  replaceConstraint,
  reviseConstraints,
} from "../../../../src/backend/constraints/index.js";
import base from "../../constraints.js";

const rearHallDepth = base.flatMap((g) => g.constraints).find((c) => c.id === "rear-hall-depth")!;

export default reviseConstraints(base, [
  replaceConstraint({
    ...rearHallDepth,
    note: "Stairwell extension proposal (user, 15 December 2026): 2.8 m clear, extension right wall to party wall",
    distance: m(2.8),
  }),
  ...["stair-flight-width", "stair-flight-width-right"].map((id) =>
    removeConstraint(
      id,
      "Stairwell extension proposal (user, 15 December 2026): the stair spine wall it was measured from is removed",
    ),
  ),
]);
