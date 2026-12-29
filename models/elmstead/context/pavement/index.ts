/**
 * The pavement: grey context, a model of its own that Elmstead refers to. It runs along the front of the terrace, from Elmstead
 * to the far end of Bay House (No 5), outside the front railings (`frontRailingGap` from the front walls, which stand round the steps), turns
 * Elmstead's front corner and runs back along its end wall, past the garden's gate, beside the tapered boundary wall to the rear
 * boundary wall's outer face, and on: past Elmstead's rear wall beside the plot of the street behind (the boundary carries on at the same
 * taper) to that street's front, where it turns the corner and runs along the front of the street's houses. So far that is the first house's frontage.
 *
 * Everything here is a guess (the owner has given no measurements): 1.3 m wide along the front and 800 mm along the end wall, and a plain paved slab 100 mm thick with its top at
 * the street's level. Its origin is Elmstead's, the outside south-west corner of its front wall at the street, so Elmstead places it
 * at (0, 0).
 */
import { add, defineBuilding, mm, pt, scale, slab, sub, type Storey } from "../../../../src/backend/model/index.js";
import { gardenOuterX, gardenTaper } from "../../garden.js";
import { coreD, coreW, frontRailingGap, streetFloor } from "../../shared.js";
import { firstHouseSizes } from "../back-street.js";
import { houseDepth } from "../picton-road-terrace.js";

/** How wide the pavement is along the front of the terrace, and along Elmstead's end wall. */
export const frontWidth = mm(1300);
const sideWidth = mm(800);
/** Where the front railings stand, clear of the front walls: the pavement starts outside them. */
export const railingX = sub(mm(0), frontRailingGap);
/**
 * The far end of the terrace, plan y: Elmstead and its four neighbours, one frontage each. The four are the context houses
 * placed in ../../index.ts (Nos 2 to 5): add a house there and change the count here.
 */
export const terraceEndY = add(coreD, scale(houseDepth, 4));
export const kerbX = sub(railingX, frontWidth);
const kerbY = sub(mm(0), sideWidth);

// The end wall's run keeps its width past the tapered boundary wall: its outer edge is the wall's line moved out by `sideWidth` at right
// angles, cut where it meets the kerb line (y = −sideWidth) and, past Elmstead's rear wall and the plot of the street behind (the
// boundary carries on at the same taper), the line of the back street's front moved out by `frontWidth`, where the pavement turns the corner.
const wallDx = Number(gardenOuterX) - Number(coreW);
const wallDy = Number(gardenTaper);
const wallLength = Math.hypot(wallDx, wallDy);
const outX = wallDy / wallLength; // the wall line's normal, on the pavement's side
const outY = -wallDx / wallLength;
const w = Number(sideWidth);
const taperStartX = mm(Math.round(Number(coreW) + (w - -w * outY) / outX));
/** The boundary's line, and the pavement's edge moved out from it, at plan x. */
const boundaryY = (x: number) => ((x - Number(coreW)) * wallDy) / wallDx;
const edgeY = (x: number) => ((x - Number(coreW) - w * outX) * wallDy) / wallDx + w * outY;
/** The back street's front: the street line of its houses' plots (back-street.ts), and the pavement along it, as far as house 5's plot ends: level with No 5's. */
export const streetX = add(gardenOuterX, mm(firstHouseSizes.plotLength));
export const backKerbX = add(streetX, frontWidth);
const backEndY = terraceEndY;
// The offset line must meet the kerb line before the back street's front, and the corner's outer edge must stay below the party line, or the outline would fold.
if (!(taperStartX < streetX && edgeY(backKerbX) > Number(kerbY) && edgeY(backKerbX) < Number(coreD)))
  throw new RangeError(
    "the pavement's edge beside the tapered boundary no longer fits between the kerb line and the back street's front",
  );

const pavement: Storey = {
  id: "storey-pavement",
  name: "Pavement",
  elevation: streetFloor.elevation,
  walls: [],
  openings: [],
  rooms: [],
  // The front run along the street, then the end wall's run back, its inner edge the end wall and then the boundary line, on past the rear wall to the back street's front, round the corner and along it.
  slabs: [
    slab(
      "slab-pavement",
      [
        pt(kerbX, kerbY),
        pt(taperStartX, kerbY),
        pt(backKerbX, mm(Math.round(edgeY(Number(backKerbX))))),
        pt(backKerbX, backEndY),
        pt(streetX, backEndY),
        pt(streetX, mm(Math.round(boundaryY(Number(streetX))))),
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
