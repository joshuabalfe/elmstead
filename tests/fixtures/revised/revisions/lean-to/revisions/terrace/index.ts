// A nested folder revision: the lean-to opened up into a terrace, its north wall taken down.
import { remove, revise } from "../../../../../../../src/backend/model/index.js";
import parent from "../../index.js";

export default revise(parent, [remove("wall-lean-to-north")]);
