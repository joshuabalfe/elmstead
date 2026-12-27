// A folder revision with a nested revision: the cottage without its bathroom window.
import { remove, revise } from "../../../../../src/backend/model/index.js";
import base from "../../index.js";

export default revise(base, [remove("window-bathroom")]);
