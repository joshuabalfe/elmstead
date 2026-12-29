/**
 * The pavement past the end of Bay House (No 5), along the front of the placeholder No 6 and of 6 Culver Park behind it, as a model of its own that Elmstead refers to as grey
 * context, faded out with it (openspec change elm-103-fade-out-terrace). The pavement itself (../pavement) stops at No 5's end; this is
 * its front run carried on along one more frontage, at the same width, kerb and level, so the street does not stop where the house
 * does. It is a model of its own so the pavement beside Elmstead is unchanged, and has no ground cut for it: the ground stays whole
 * under a fading model, and this slab is drawn over it.
 *
 * Everything here is a guess, as the pavement's is. Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import { add, defineBuilding, mm, pt, slab, type Storey } from "../../../../src/backend/model/index.js";
import { streetFloor } from "../../shared.js";
import { houseDepth } from "../picton-road-terrace.js";
import { backKerbX, kerbX, railingX, streetX, terraceEndY } from "../pavement/index.js";

const pavement: Storey = {
  id: "storey-pavement-next",
  name: "Pavement (continued)",
  elevation: streetFloor.elevation,
  walls: [],
  openings: [],
  rooms: [],
  slabs: [
    slab(
      "slab-pavement-next",
      [
        pt(kerbX, terraceEndY),
        pt(railingX, terraceEndY),
        pt(railingX, add(terraceEndY, houseDepth)),
        pt(kerbX, add(terraceEndY, houseDepth)),
      ],
      { thickness: mm(100), material: "paving", name: "Pavement (continued)" },
    ),
    // The street behind's pavement, along the front of its houses, carried on along the same frontage: 6 Culver Park's.
    slab(
      "slab-pavement-next-back",
      [
        pt(streetX, terraceEndY),
        pt(backKerbX, terraceEndY),
        pt(backKerbX, add(terraceEndY, houseDepth)),
        pt(streetX, add(terraceEndY, houseDepth)),
      ],
      { thickness: mm(100), material: "paving", name: "Pavement (continued, street behind)" },
    ),
  ],
};

export default defineBuilding({
  project: { id: "project-pavement-next", name: "Pavement (continued)" },
  site: { id: "site-pavement-next", name: "Pavement (continued) site" },
  building: { id: "building-pavement-next", name: "Pavement (continued)", groundLevel: streetFloor.elevation },
  components: { doors: [], windows: [] },
  storeys: [pavement],
});
