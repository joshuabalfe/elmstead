/** Door and window designs, shared by both floors. From the listing photos; sizes are on the openings. */
import { doorComponent, mm, windowComponent } from "../../src/backend/model/index.js";

export const externalDoor = doorComponent("door-type-external", "External door", { frame: { width: mm(60) } });
export const internalDoor = doorComponent("door-type-internal", "Internal door", { frame: { width: mm(30) } });
/** White uPVC windows, as in the photos of the front, the dining room and the kitchen. */
export const upvcWindow = windowComponent("window-type-upvc", "uPVC window", { frame: { width: mm(70) } });

export const components = { doors: [externalDoor, internalDoor], windows: [upvcWindow] };
