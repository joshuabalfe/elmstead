/** Ground floor: living and dining rooms, hall and stair, and the kitchen in the rear outrigger under its lean-to roof (./roof.ts). */
import { mm, pt, slab, type Storey } from "../../../src/backend/model/index.js";
import { frontOut, groundElevation, groundSlabT, kitchenOut, kitchenSouthOut, northOut } from "../shared.js";
import { openings } from "./openings.js";
import { roofs } from "./roof.js";
import { rooms } from "./rooms.js";
import { mainStair } from "./stair.js";
import { walls } from "./walls.js";

export const groundStorey = (first: Storey): Storey => ({
  id: "storey-ground",
  name: "Ground floor",
  elevation: groundElevation,
  walls,
  openings,
  slabs: [
    slab(
      "slab-ground",
      [
        pt(mm(0), mm(0)),
        pt(frontOut, mm(0)),
        pt(frontOut, northOut),
        pt(kitchenOut, northOut),
        pt(kitchenOut, kitchenSouthOut),
        pt(mm(0), kitchenSouthOut),
      ],
      { thickness: groundSlabT, name: "Ground floor slab" },
    ),
  ],
  rooms,
  stairs: [mainStair(first)],
  roofs,
});
