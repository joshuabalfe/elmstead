// A nested file revision: the lean-to with a bench in it. Its base is its parent, the lean-to.
import { addTo, revise } from "../../../../../../src/backend/model/index.js";
import parent from "../index.js";
import { bench } from "./shared/bench.js";

export default revise(parent, [addTo("storey-ground", { furnishings: [bench] })]);
