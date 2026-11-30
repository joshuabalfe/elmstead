/**
 * Attic: the unconverted roof space over the first floor, under the main roof (./roof.ts). It has no
 * rooms or stair; the listing shows no loft room or ladder.
 *
 * Its floor is the first floor's ceiling joists: one slab between the external walls' inner faces,
 * hanging down onto the first-floor partitions. The external walls rise past it to the attic floor
 * and carry the roof. The slab starts where the rear slope rises through the attic floor, so the roof
 * never cuts it; behind that line the rear rooms' ceilings are the slope itself.
 */
import { mm, pt, type Storey } from "../../../src/backend/model/index.js";
import { atticElevation, atticFloorStructure, frontIn, northIn, southIn } from "../shared.js";
import { openings } from "./openings.js";
import { atticFloorRearX, roofs } from "./roof.js";
import { walls } from "./walls.js";

export const attic: Storey = {
  id: "storey-attic",
  name: "Attic",
  elevation: atticElevation,
  walls,
  openings,
  slabs: [
    {
      id: "slab-attic",
      name: "Attic floor",
      outline: [pt(atticFloorRearX, southIn), pt(frontIn, southIn), pt(frontIn, northIn), pt(atticFloorRearX, northIn)],
      thickness: atticFloorStructure,
      elevationOffset: mm(0),
    },
  ],
  rooms: [],
  stairs: [],
  roofs,
};
