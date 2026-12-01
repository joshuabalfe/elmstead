// A nested folder revision that no longer applies: it removes a wall the lean-to does not have.
import { remove, revise } from "../../../../../../../src/backend/model/index.js";
import parent from "../../index.js";

export default revise(parent, [remove("wall-lean-to-south")]);
