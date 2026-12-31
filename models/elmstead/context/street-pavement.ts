/**
 * The pavement: grey context, two models that Elmstead refers to, one for each street, so the viewer can show and hide
 * them with the street's other context (`group` in ../index.ts). It is one pavement, cut across at the garden's rear wall:
 *
 * - **Picton Road** (`pavement-picton-road/`) runs along the front of the terrace, from Elmstead to the far end of Bay House (No 5),
 *   outside the front railings (`frontRailingGap` from the front walls, which stand round the steps), turns Elmstead's front corner and
 *   runs back along its end wall, past the garden's gate and beside the tapered boundary wall, as far as the garden's rear wall
 *   (`gardenOuterX`). It is the pavement beside Elmstead's plot, which fronts Picton Road.
 * - **Culver Park** (`pavement-culver-park/`) is the rest: on from the garden's rear wall beside the plot of the street behind (the
 *   boundary carries on at the same taper), to that street's front, where it turns the corner and runs along the front of the street's
 *   houses, as far as No 5's plot ends: level with No 5's.
 *
 * Everything here is a guess (the owner has given no measurements): 1.3 m wide along the front of Picton Road's terrace, 800 mm along Culver Park's (owner) and along the end wall, and a
 * plain paved slab 100 mm thick with its top at the street's level. The origin of both is Elmstead's, the outside south-west corner
 * of its front wall at the street, so Elmstead places each at (0, 0).
 *
 * The cut is the line x = `gardenOuterX`, straight across from the pavement's outer edge to the boundary's end at the garden's rear wall,
 * (`gardenOuterX`, `gardenTaper`), which is a whole millimetre. The outer end, where the pavement's outer edge crosses the line, is
 * rounded to the millimetre like every point, which bends the kerb by under half a millimetre there; the two slabs share the edge exactly.
 */
import {
  add,
  defineBuilding,
  mm,
  pt,
  scale,
  slab,
  sub,
  type Point,
  type Storey,
} from "../../../src/backend/model/index.js";
import { gardenOuterX, gardenTaper } from "../garden.js";
import { coreD, coreW, frontRailingGap, streetFloor } from "../shared.js";
import { firstHouseSizes } from "./back-street.js";
import { houseDepth } from "./picton-road-terrace.js";

/** How wide the pavement is along the front of the terrace, and along Elmstead's end wall. */
export const frontWidth = mm(1300);
/** The pavement along the front of Culver Park's houses is narrower, 800 mm (owner). */
export const culverFrontWidth = mm(800);
export const sideWidth = mm(800);
/** Where the front railings stand, clear of the front walls: the pavement starts outside them. */
export const railingX = sub(mm(0), frontRailingGap);
/**
 * The far end of the terrace, plan y: Elmstead and its four neighbours, one frontage each. The four are the context houses
 * placed in ../index.ts (Nos 2 to 5): add a house there and change the count here.
 */
export const terraceEndY = add(coreD, scale(houseDepth, 4));
export const kerbX = sub(railingX, frontWidth);
const kerbY = sub(mm(0), sideWidth);

// The end wall's run keeps its width past the tapered boundary wall: its outer edge is the wall's line moved out by `sideWidth` at right
// angles, cut where it meets the kerb line (y = −sideWidth) and, past the garden's rear wall and the plot of the street behind (the
// boundary carries on at the same taper), the line of the back street's front moved out by `culverFrontWidth`, where the pavement turns the corner.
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
export const backKerbX = add(streetX, culverFrontWidth);
const backEndY = terraceEndY;
// The offset line must meet the kerb line before the back street's front, and the corner's outer edge must stay below the party line, or the outline would fold.
if (!(taperStartX < streetX && edgeY(backKerbX) > Number(kerbY) && edgeY(backKerbX) < Number(coreD)))
  throw new RangeError(
    "the pavement's edge beside the tapered boundary no longer fits between the kerb line and the back street's front",
  );
// The cut at the garden's rear wall must be on the slanting part of the kerb, before the street behind's plot.
if (!(taperStartX <= gardenOuterX && gardenOuterX < streetX))
  throw new RangeError(
    "the garden's rear wall is no longer between where the pavement's edge turns and the back street's front",
  );

/** Where the pavement's outer edge crosses the garden's rear wall, and where the boundary wall ends at it: the two ends of the cut. */
const cutOuter = pt(gardenOuterX, mm(Math.round(edgeY(Number(gardenOuterX)))));
const cutInner = pt(gardenOuterX, gardenTaper);

/** Picton Road's: the front run, round Elmstead's corner and back along its end wall and the boundary, as far as the garden's rear wall. */
export const pictonRoadOutline: Point[] = [
  pt(kerbX, kerbY),
  pt(taperStartX, kerbY),
  cutOuter,
  cutInner,
  pt(coreW, mm(0)),
  pt(railingX, mm(0)),
  pt(railingX, terraceEndY),
  pt(kerbX, terraceEndY),
];

/** Culver Park's: on from the garden's rear wall beside the street behind's plot, round its corner and along the front of its houses. */
export const culverParkOutline: Point[] = [
  cutOuter,
  pt(backKerbX, mm(Math.round(edgeY(Number(backKerbX))))),
  pt(backKerbX, backEndY),
  pt(streetX, backEndY),
  pt(streetX, mm(Math.round(boundaryY(Number(streetX))))),
  cutInner,
];

/**
 * The pavement carried on along one more frontage past No 5, at the same width, kerb and level, so the street does not stop where the house
 * does (openspec change elm-103-fade-out-terrace): along the front of the placeholder No 6, which is Picton Road's, and along the front of 6
 * Culver Park, which is Culver Park's. Each is a model of its own that Elmstead refers to with the terrace's `fade`, so the pavement beside
 * Elmstead is unchanged, and has no ground cut for it: the ground stays whole under a fading model.
 */
export const nextPictonRoadOutline: Point[] = [
  pt(kerbX, terraceEndY),
  pt(railingX, terraceEndY),
  pt(railingX, add(terraceEndY, houseDepth)),
  pt(kerbX, add(terraceEndY, houseDepth)),
];
export const nextCulverParkOutline: Point[] = [
  pt(streetX, terraceEndY),
  pt(backKerbX, terraceEndY),
  pt(backKerbX, add(terraceEndY, houseDepth)),
  pt(streetX, add(terraceEndY, houseDepth)),
];

/** A pavement model: one plain paved slab, 100 mm thick with its top at the street's level, on a storey of its own. */
export function pavementModel(street: { id: string; name: string }, outline: Point[]) {
  const storey: Storey = {
    id: "storey-pavement",
    name: "Pavement",
    elevation: streetFloor.elevation,
    walls: [],
    openings: [],
    rooms: [],
    slabs: [
      slab(`slab-pavement-${street.id}`, outline, {
        thickness: mm(100),
        material: "paving",
        name: `Pavement - ${street.name}`,
      }),
    ],
  };
  return defineBuilding({
    project: { id: `project-pavement-${street.id}`, name: `Pavement - ${street.name}` },
    site: { id: `site-pavement-${street.id}`, name: `Pavement site - ${street.name}` },
    building: {
      id: `building-pavement-${street.id}`,
      name: `Pavement - ${street.name}`,
      groundLevel: streetFloor.elevation,
    },
    components: { doors: [], windows: [] },
    storeys: [storey],
  });
}
