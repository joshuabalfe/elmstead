// A revision whose update function has a bug: the report should say where, as well as which id.
import cottage from "../../../models/examples/example-cottage/index.js";
import { revise, update, type Wall } from "../../../src/backend/model/index.js";

const thicker = (w: Wall): Wall => ({
  ...w,
  thickness: (w as unknown as { nope: { value: Wall["thickness"] } }).nope.value,
});
export default revise(cottage, [update("wall-north", thicker)]);
