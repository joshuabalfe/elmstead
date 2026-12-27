/**
 * The pavement: grey context, a model of its own that Elmstead refers to. It runs along the front of the terrace, from Elmstead
 * to the far end of Bay House (No 5), turns Elmstead's front corner and runs back along its end wall, past the garden's gate, to the
 * line of the garden's rear boundary wall.
 *
 * Everything here is a guess (the owner has given no measurements): 2.4 m wide, which clears the front steps' 900 mm and leaves 1.5 m to
 * walk, and a plain paved slab 100 mm thick whose top stands 100 mm above the street, as a kerb. Its origin is Elmstead's, the outside
 * south-west corner of its front wall at the street, so Elmstead places it at (0, 0).
 */
import { add, defineBuilding, mm, pt, slab, sub, type Storey } from "../../../../src/backend/model/index.js";
import { gardenOuterX } from "../../garden.js";
import { coreD, streetFloor } from "../../shared.js";
import { houseDepth } from "../picton-road-terrace.js";

/** How wide the pavement is, from the building line out to the kerb. */
const width = mm(2400);
/** The kerb: how far the pavement's top stands above the street. */
const kerb = mm(100);
/** The far end of the terrace, plan y: Elmstead and four houses of one frontage each. */
const terraceEndY = add(coreD, add(houseDepth, add(houseDepth, houseDepth)));
const kerbX = sub(mm(0), width);
const kerbY = sub(mm(0), width);

const pavement: Storey = {
  id: "storey-pavement",
  name: "Pavement",
  elevation: add(streetFloor.elevation, kerb),
  walls: [],
  openings: [],
  rooms: [],
  // An L: the front run along the street, then the end wall's run back to the garden's rear line, with Elmstead's corner cut out.
  slabs: [
    slab(
      "slab-pavement",
      [
        pt(kerbX, kerbY),
        pt(gardenOuterX, kerbY),
        pt(gardenOuterX, mm(0)),
        pt(mm(0), mm(0)),
        pt(mm(0), terraceEndY),
        pt(kerbX, terraceEndY),
      ],
      { thickness: mm(100), material: "paving", name: "Pavement" },
    ),
  ],
};

export default defineBuilding({
  project: { id: "project-pavement", name: "Pavement" },
  site: { id: "site-pavement", name: "Pavement site" },
  building: { id: "building-pavement", name: "Pavement", groundLevel: streetFloor.elevation },
  components: { doors: [], windows: [] },
  storeys: [pavement],
});
