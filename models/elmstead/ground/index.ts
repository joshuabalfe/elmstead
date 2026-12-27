/**
 * Elmstead ground floor, traced from the owner's ground-floor plan image (first pass).
 *
 *   +----------------------------+--------+   party wall
 *   |  Hallway        | stairs   | rear   |
 *   |                 | (flight) | hall   |
 *   +--------------+ \ +----------+--------+
 *   |              | Lobby| Bathroom |
 *   |  Living room |  +---+----------+
 *   |              |  |   Bedroom   |
 *   +--------------+--+-------------+   end wall
 *   front door in the front wall
 *
 *   walls.ts      walls, and the plan positions everything else derives from
 *   openings.ts   doors and windows: component, wall, position, swing
 *   recesses.ts   the living room's two alcoves, cut into the end wall
 *   rooms.ts      room outlines along the wall faces
 *   stair.ts      the provisional half-turn stair to the first floor, and its half-landing storey
 *
 * The extension is no longer on this floor: it is the rear hall's storey (../rear-hall/index.ts), at
 * the building's ground level. The ground slab ends at the four-step flight's top edge and is open
 * over the rear hall and the stairwell under the half landing, where both lower stairs arrive; the
 * slab stops over the spine so the wall keeps its base.
 *
 * Left out for now: hearths and radiators. The front, rear and extension downpipes
 * (../attic/rainwater.ts) end here. The alcoves beside the living-room chimney breast are built-ins,
 * so they are not part of the room: they are recesses in the end wall, which is its full thickness.
 */
import { canopy, face, mm, pt, slab, type Storey } from "../../../src/backend/model/index.js";
import { extensionDownpipe, frontDownpipe, rearDownpipe } from "../attic/rainwater.js";
import { stairBottomX, stepsTopX } from "../rear-hall/layout.js";
import { coreD, coreW, groundFloor, groundSlabT } from "../shared.js";
import { openings } from "./openings.js";
import { recesses } from "./recesses.js";
import { rooms } from "./rooms.js";
import { stairs, groundStairRailings } from "./stair.js";
import { bathLeft, front, partyIn, spine, walls } from "./walls.js";

/**
 * The slab's outline, with the rear-hall and stairwell opening cut in from its rear-east corner. It
 * is open over the whole basement stair and the spine's line beside it, from the stair's foot to the
 * rear wall.
 */
const groundSlabOutline = [
  pt(mm(0), mm(0)),
  pt(coreW, mm(0)),
  pt(coreW, face(bathLeft, "north")),
  pt(stepsTopX, face(bathLeft, "north")),
  pt(stepsTopX, face(spine, "south")),
  // Open over the basement stair from its foot, where the wall below carries the slab's edge (owner),
  // and across the spine's line there too: the spine stops at the same point on this floor.
  pt(stairBottomX, face(spine, "south")),
  pt(stairBottomX, partyIn),
  pt(coreW, partyIn),
  pt(coreW, coreD),
  pt(mm(0), coreD),
];

export const ground: Storey = {
  id: "storey-ground",
  name: "Ground floor",
  elevation: groundFloor.elevation,
  walls,
  openings,
  recesses,
  slabs: [slab("slab-ground", groundSlabOutline, { thickness: groundSlabT, name: "Ground floor slab" })],
  rooms,
  stairs,
  railings: groundStairRailings,
  downpipes: [frontDownpipe, rearDownpipe, extensionDownpipe],
  canopies: [
    // The decorative hood over the front door (owner's photo, 2026-12-27): a flat fascia board on
    // two console corbels flanking the fanlight, centred on the door (owner, 2026-12-27). Dimensions
    // estimated from the photo against the owner's 1 m door, provisional as the roof's pitch and the
    // chimney's stack already are; no measurements recorded yet. The board's top stays 50 mm below
    // the 2900 mm wall top, and the left corbel between the party wall and the fanlight's near jamb.
    // The front downpipe passes through the hood's left end; the owner accepts that.
    canopy("canopy-front", front, "west", mm(0), {
      width: mm(1300),
      bottom: mm(2650),
      projection: mm(250),
      depth: mm(200),
      corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) },
      name: "Front door hood",
    }),
  ],
};
