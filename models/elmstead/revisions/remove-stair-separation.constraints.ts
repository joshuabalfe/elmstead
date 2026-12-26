/**
 * Elmstead, stair separation removal: how the proposal changes the owner's measurements. The main
 * stair's two flight widths were measured from its spine wall, which the proposal removes (user,
 * 26 December 2026), so they go with it.
 */
import { removeConstraint, reviseConstraints } from "../../../src/backend/constraints/index.js";
import base from "../constraints.js";

export default reviseConstraints(base, [
  ...["stair-flight-width", "stair-flight-width-right"].map((id) =>
    removeConstraint(
      id,
      "Stair separation removal proposal (user, 26 December 2026): the stair spine wall it was measured from is removed",
    ),
  ),
]);
