/**
 * Elmstead attic (top storey), first pass: an empty floor at a provisional level (see
 * ../shared.ts). The slab is a clean rectangle over the core with the stair well cut out of its
 * rear-left corner; it does not extend into the rear extension. The well is the first floor's
 * rectangle (../first/walls.ts), clipped to the core: the rear is open at floor level, so the cut
 * runs out to the core's rear edge, and the left band stays under the gable. The layout, traced from
 * the owner's attic plan, is in ./layout.ts, with its doors in ./openings.ts, rooms in ./rooms.ts and
 * the two dormers in ./dormers.ts. The roof over it is in ./roof.ts, and the collar truss under it in ./truss.ts. The stair up to this floor is in ../first/stair.ts.
 */
import { mm, pt, slab, type Storey } from "../../../src/backend/model/index.js";
import { atticFloor, atticFloorStructure, coreD, coreW } from "../shared.js";
import { chimneys } from "./chimney.js";
import { stairArrivalX, stairLeftY, stairRightY } from "../first/walls.js";
import { dormers } from "./dormers.js";
import { openings } from "./openings.js";
import { parapetGutter, parapetHole, rearGutter } from "./rainwater.js";
import { roofs } from "./roof.js";
import { rooms } from "./rooms.js";
import { trusses } from "./truss.js";
import { parapetCap, walls } from "./walls.js";

export const attic: Storey = {
  id: "storey-attic",
  name: "Attic",
  elevation: atticFloor.elevation,
  walls,
  openings: [...openings, parapetHole],
  gutters: [parapetGutter, rearGutter],
  chimneys,
  slabs: [
    slab(
      "slab-attic",
      [
        pt(mm(0), mm(0)),
        pt(coreW, mm(0)),
        pt(coreW, stairRightY),
        pt(stairArrivalX, stairRightY),
        pt(stairArrivalX, stairLeftY),
        pt(coreW, stairLeftY),
        pt(coreW, coreD),
        pt(mm(0), coreD),
      ],
      { thickness: atticFloorStructure, name: "Attic slab" },
    ),
    parapetCap,
  ],
  rooms,
  roofs,
  dormers,
  trusses,
};
