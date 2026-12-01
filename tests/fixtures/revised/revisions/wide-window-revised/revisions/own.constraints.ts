import { removeConstraint, reviseConstraints } from "../../../../../../src/backend/constraints/index.js";
import parent from "../constraints.js";

export default reviseConstraints(parent, [
  removeConstraint("living-window-from-east", "illustrative: the nested proposal moves the window"),
]);
