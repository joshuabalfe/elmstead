/**
 * Elmstead first floor, traced from the owner's first-floor plan (drawing scale about 7.9 mm per
 * px, rounded to 25 mm). External walls stack on the ground floor's; the kitchen/dining wall and
 * the dining/bedroom partition keep the ground floor's measured positions.
 *
 *   +------------------+-----------+-----------+
 *   |     Kitchen      |  Landing  |  stairs   |
 *   |                  |           |  (void)   |
 *   +------------------+           +-----------+
 *   |                  |           |   half    |
 *   |   Dining room    |           |  landing  |
 *   |  (front bay)     +-----------+  (void)   |
 *   |                  |  Ensuite  |           |
 *   +------------------+-----------+-----------+
 *   |                  |        Bedroom        |
 *   +------------------+-----------------------+
 *
 * stair.ts holds the provisional half-turn stair up to the attic, over the stair well, and its
 * half-landing storey.
 *
 * The slab is two rectangles around the stair well and the half landing, because a slab outline is
 * a simple polygon and the stair well is a hole in the middle of the floor. The half landing's
 * window is on the main half landing's storey (../ground/stair.ts), not this one.
 */
import { canopy, face, mm, pt, slab, type Polygon, type Storey } from "../../../src/backend/model/index.js";
import { coreD, coreW, firstFloor, firstFloorStructure } from "../shared.js";
import { openings } from "./openings.js";
import { bayRoof } from "./roof.js";
import { recesses } from "./recesses.js";
import { rooms } from "./rooms.js";
import { atticStairSpine, atticStairSpineLanding, stairs, firstStairRailings } from "./stair.js";
import {
  bayFrontLeftY,
  bayFrontRightY,
  bayLeftY,
  bayOutX,
  bayRightY,
  frontLeft,
  stairArrivalX,
  stairRearX,
  stairLeftY,
  stairRightY,
  stairFrontX,
  walls,
} from "./walls.js";

/** The hole in the first floor: the stair well and the half landing in the extension. */
export const stairwellOutline: Polygon = [
  pt(stairArrivalX, stairRightY),
  pt(stairRearX, stairRightY),
  pt(stairRearX, stairLeftY),
  pt(stairArrivalX, stairLeftY),
];

function slabPiece(id: string, name: string, outline: Polygon) {
  return slab(id, outline, { thickness: firstFloorStructure, name });
}

const slabs = [
  slabPiece("slab-first-front", "First floor front", [
    pt(mm(0), mm(0)),
    pt(stairFrontX, mm(0)),
    pt(stairFrontX, stairRightY),
    pt(stairArrivalX, stairRightY),
    pt(stairArrivalX, stairLeftY),
    pt(stairFrontX, stairLeftY),
    pt(stairFrontX, coreD),
    pt(mm(0), coreD),
    pt(mm(0), bayLeftY),
    pt(bayOutX, bayFrontLeftY),
    pt(bayOutX, bayFrontRightY),
    pt(mm(0), bayRightY),
  ]),
  slabPiece("slab-first-right", "First floor right", [
    pt(stairFrontX, mm(0)),
    pt(coreW, mm(0)),
    pt(coreW, stairRightY),
    pt(stairFrontX, stairRightY),
  ]),
  // Where the stair well runs up to the core's party wall, the cut removes the slab band that
  // normally joins the ground wall top to this floor's wall base, leaving a 200 mm slot between the
  // storeys. Carry the slab over the wall's thickness to close it, from the front slab's cut edge
  // (stairFrontX) to the core's rear wall; the well stays open inside its face. The extension's
  // walls run past this floor unbroken (../extension.ts), so they need none.
  slabPiece("slab-first-left-band", "First floor left band", [
    pt(stairFrontX, stairLeftY),
    pt(coreW, stairLeftY),
    pt(coreW, coreD),
    pt(stairFrontX, coreD),
  ]),
  // The attic stair's spine walls stand in the well, over the ground spine. With no slab there
  // either, the same 200 mm slot would open between the two walls, so carry a band of slab along
  // their footprint, from the well's front edge to the flat section's rear end, to close it.
  slabPiece("slab-first-spine-band", "First floor spine band", [
    pt(atticStairSpine.start.x, face(atticStairSpine, "south")),
    pt(atticStairSpineLanding.end.x, face(atticStairSpine, "south")),
    pt(atticStairSpineLanding.end.x, face(atticStairSpine, "north")),
    pt(atticStairSpine.start.x, face(atticStairSpine, "north")),
  ]),
];

export const first: Storey = {
  id: "storey-first-floor",
  name: "First floor",
  elevation: firstFloor.elevation,
  walls: [...walls, atticStairSpine, atticStairSpineLanding],
  openings,
  recesses,
  slabs,
  rooms,
  stairs,
  railings: firstStairRailings,
  roofs: [bayRoof],
  canopies: [
    // The decorative hood over the front door (owner's photo, 2026-12-27), centred on the door and
    // raised 300 mm then lowered onto the surround head's top (owner, 2026-12-27): with the
    // surround's 10 mm buffer (ELM-93) that top is 2810 above the ground floor, so the underside
    // sits there and the board top is 3010 — above the ground wall's 2900 top, so it hangs on this
    // floor's front wall, 290 mm below this floor. The
    // corbels are 150 mm wide and 100 mm proud (owner, 2026-12-27: 50 narrower and 100 shallower
    // than the first 200 x 200 consoles), set 25 mm in from mid-rail toward the door's centre
    // (owner, 2026-12-27): they sit at 0..150 and 1150..1300, outer faces flush with the door
    // opening's sides, while the buffered jambs run -60..140 and 1160..1360. The
    // board's overhang past the corbels was widened 40 mm at each end (owner, 2026-12-27): the
    // board (-190..1490) carries them 190 mm in from each end and overhangs the surround 130 mm a
    // side. The board overruns the wall's start by 190 mm onto the party wall's end face, which is
    // coplanar with the facade.
    // Dimensions estimated from the photo against the owner's 1 m door, provisional; no measurements
    // recorded yet. The front downpipe passes through the hood's left end; the owner accepts that.
    canopy("canopy-front", frontLeft, "west", mm(-190), {
      width: mm(1680),
      bottom: mm(-290),
      projection: mm(250),
      depth: mm(200),
      corbels: { width: mm(150), drop: mm(450), projection: mm(100), inset: mm(190) },
      name: "Front door hood",
    }),
  ],
};
