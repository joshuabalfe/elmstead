/** Elmstead's door and window components (the building's `components`), one file per kind. */
import type { Components } from "../../../src/backend/model/index.js";
import { frontDoor, internalDoor } from "./doors.js";
import {
  bayWindow,
  crossBarWindow,
  crossWindow,
  dormerWindow,
  frontDormerWindow,
  fanlight,
  framedWindow,
  frontWindow,
  roofWindow,
  smallPaneWindow,
  standardWindow,
} from "./windows.js";

export * from "./doors.js";
export * from "./windows.js";

export const components: Components = {
  doors: [frontDoor, internalDoor],
  windows: [
    frontWindow,
    bayWindow,
    crossBarWindow,
    crossWindow,
    dormerWindow,
    frontDormerWindow,
    fanlight,
    framedWindow,
    roofWindow,
    smallPaneWindow,
    standardWindow,
  ],
};
