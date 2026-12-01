// A helper for the lean-to's nested revisions: a folder under revisions/ without an index.ts is not a revision.
import { furnishing, mm, pt } from "../../../../../../../src/backend/model/index.js";

export const bench = furnishing("bench-lean-to", "sofa", pt(mm(4500), mm(7100)), {
  name: "Bench",
  width: mm(1600),
  depth: mm(600),
});
