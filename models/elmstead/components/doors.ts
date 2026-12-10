/** Elmstead's door designs. Sizes are each door's own (../basement/openings.ts, ../ground/openings.ts). */
import { doorComponent, mm } from "../../../src/backend/model/index.js";

/** The front door's frame; the owner measured 50 mm, within a 1 m opening. */
export const frontDoor = doorComponent("door-type-front", "Front door", { frame: { width: mm(50) } });
/** Every internal door, the narrow one in the lobby screen included. */
export const internalDoor = doorComponent("door-type-internal", "Internal door");
/**
 * The basement's front door: three lights over a 900 mm solid base. The solid height and pane
 * layout are modelling choices, not measurements. It is PVC, as are the basement's back and patio
 * doors; the rest of the house's doors are wooden.
 */
export const basementFrontDoor = doorComponent("door-type-basement-front", "Basement front door", {
  glazing: { columns: [1, 1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
  material: "pvc",
});
/** The basement's back door: two lights over a 900 mm solid base. */
export const glazedBackDoor = doorComponent("door-type-back", "Glazed back door", {
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
  material: "pvc",
});
/** The garden room's patio pair: fully glazed, one pane per leaf. */
export const patioDoor = doorComponent("door-type-patio", "Patio door", {
  glazing: { columns: [1], rows: [1], barWidth: mm(60) },
  material: "pvc",
});
