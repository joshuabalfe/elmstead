// A hand-built nested revision with a storey its parent, the lean-to, does not have.
import { mm, type BuildingModel } from "../../../../../../src/backend/model/index.js";
import parent from "../index.js";

const revision: BuildingModel = structuredClone(parent);
revision.storeys.push({
  id: "storey-loft",
  name: "Loft",
  elevation: mm(2600),
  walls: [],
  openings: [],
  slabs: [],
  rooms: [],
});
export default revision;
