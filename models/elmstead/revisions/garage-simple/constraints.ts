/**
 * Elmstead, "Garage - Simple": how the proposal changes the owner's measurements. The garage
 * fills the paved area the two garden sheds stood on, and the owner chose to remove both sheds
 * (27 December 2026), so their six measurements go with them.
 */
import { removeConstraint, reviseConstraints } from "../../../../src/backend/constraints/index.js";
import base from "../../constraints.js";

export default reviseConstraints(base, [
  ...[
    "large-shed-length",
    "large-shed-width",
    "large-shed-rear-clearance",
    "large-shed-party-clearance",
    "small-shed-length",
    "small-shed-depth",
  ].map((id) =>
    removeConstraint(id, "Garage - Simple proposal (owner, 27 December 2026): the garage replaces the garden sheds"),
  ),
]);
