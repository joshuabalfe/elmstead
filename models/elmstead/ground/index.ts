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
import { face, mm, pt, slab, surround, type Storey } from "../../../src/backend/model/index.js";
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
  surrounds: [
    // The painted architrave band around the front door and fanlight (owner's photo, 2026-12-27):
    // about 200 mm wide and 20 mm proud, jambs from the step to a head above the fanlight, no
    // threshold band. The owner's approximate dimensions, kept provisional by their choice; no
    // constraints. A 10 mm buffer stands the band off the door and fanlight opening on every side
    // it runs (owner, 2026-12-27): inner 140/1020/0/2610 against the opening's 150/1000/0/2600.
    // The left jamb's outer edge lands 60 mm past the wall's start, into the party wall, as in the
    // photo. The head's top (2810) carries the door hood's underside (../first/index.ts).
    surround("surround-front", front, "west", mm(140), {
      width: mm(1020),
      height: mm(2610),
      proud: mm(20),
      bandWidth: mm(200),
      name: "Front door surround",
    }),
  ],
};
