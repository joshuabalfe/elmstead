/** Door and window designs, shared by both floors. From the listing photos; sizes are on the openings. */
import { doorComponent, mm, windowComponent } from "../../src/backend/model/index.js";

export const externalDoor = doorComponent("door-type-external", "External door", { frame: { width: mm(60) } });
export const internalDoor = doorComponent("door-type-internal", "Internal door", { frame: { width: mm(30) } });
/** White uPVC windows, as in the photos of the front, the dining room and the kitchen. */
export const upvcWindow = windowComponent("window-type-upvc", "uPVC window", { frame: { width: mm(70) } });
/**
 * The front windows: sashes with a single horizontal bar, the meeting rail, half way up (the user).
 * The rail's width is an ESTIMATE.
 */
export const sashWindow = windowComponent("window-type-sash", "Sash window", {
  frame: { width: mm(70) },
  glazing: { columns: [1], rows: [1, 1], barWidth: mm(60) },
});

/** The bathroom's roof window (ESTIMATE: a Velux-style centre-pivot window with a 60 mm frame). */
export const roofWindowDesign = windowComponent("window-type-roof", "Roof window", { frame: { width: mm(60) } });

export const components = { doors: [externalDoor, internalDoor], windows: [upvcWindow, sashWindow, roofWindowDesign] };
