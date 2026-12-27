/**
 * The pavement: grey context, a model of its own that Elmstead refers to. It runs along the front of the terrace, from Elmstead
 * to the far end of Bay House (No 5), outside the front railings (`frontRailingGap` from the front walls, which stand round the steps), turns
 * Elmstead's front corner and runs back along its end wall, past the garden's gate, beside the tapered boundary wall to the rear
 * boundary wall's outer face.
 *
 * Everything here is a guess (the owner has given no measurements): 1.3 m wide along the front and 800 mm along the end wall, and a plain paved slab 100 mm thick with its top at
 * the street's level. Its origin is Elmstead's, the outside south-west corner of its front wall at the street, so Elmstead places it
 * at (0, 0).
 */
import { add, defineBuilding, mm, pt, scale, slab, sub, type Storey } from "../../../../src/backend/model/index.js";
import { gardenOuterX, gardenTaper } from "../../garden.js";
import { coreD, coreW, frontRailingGap, streetFloor } from "../../shared.js";
import { houseDepth } from "../picton-road-terrace.js";

/** How wide the pavement is along the front of the terrace, and along Elmstead's end wall. */
const frontWidth = mm(1300);
const sideWidth = mm(800);
/** Where the front railings stand, clear of the front walls: the pavement starts outside them. */
const railingX = sub(mm(0), frontRailingGap);
/**
 * The far end of the terrace, plan y: Elmstead and its four neighbours, one frontage each. The four are the context houses
 * placed in ../../index.ts (Nos 2 to 5): add a house there and change the count here.
 */
const terraceEndY = add(coreD, scale(houseDepth, 4));
const kerbX = sub(railingX, frontWidth);
const kerbY = sub(mm(0), sideWidth);

// The end wall's run keeps its width past the tapered boundary wall: its outer edge is the wall's line moved out by `sideWidth` at right
// angles, cut where it meets the kerb line (y = −sideWidth) and the rear wall's outer face (x = gardenOuterX).
const wallDx = Number(gardenOuterX) - Number(coreW);
const wallDy = Number(gardenTaper);
const wallLength = Math.hypot(wallDx, wallDy);
const outX = wallDy / wallLength; // the wall line's normal, on the pavement's side
const outY = -wallDx / wallLength;
const w = Number(sideWidth);
const taperStartX = mm(Math.round(Number(coreW) + (w - -w * outY) / outX));
const taperEndY = mm(Math.round((w - wallDx * outX) / outY));
// The offset line must meet the kerb line before the rear wall, and cross the rear wall's face above the kerb line, or the outline would fold.
if (!(taperStartX < gardenOuterX && taperEndY > kerbY))
  throw new RangeError(
    "the pavement's edge beside the tapered wall no longer fits between the kerb line and the rear wall",
  );

const pavement: Storey = {
  id: "storey-pavement",
  name: "Pavement",
  elevation: streetFloor.elevation,
  walls: [],
  openings: [],
  rooms: [],
  // An L: the front run along the street, then the end wall's run back, its inner edge the end wall and then the tapered boundary wall's outer face.
  slabs: [
    slab(
      "slab-pavement",
      [
        pt(kerbX, kerbY),
        pt(taperStartX, kerbY),
        pt(gardenOuterX, taperEndY),
        pt(gardenOuterX, gardenTaper),
        pt(coreW, mm(0)),
        pt(railingX, mm(0)),
        pt(railingX, terraceEndY),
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
