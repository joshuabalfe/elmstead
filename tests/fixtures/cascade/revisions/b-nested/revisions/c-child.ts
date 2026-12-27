// A nested revision: b-nested without its bedroom window too.
import { remove, revise } from "../../../../../../src/backend/model/index.js";
import parent from "../index.js";

export default revise(parent, [remove("window-bedroom")]);
