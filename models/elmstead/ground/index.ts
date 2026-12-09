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
 * the building's ground level. The ground slab ends at the four-step flight's top edge and at the
 * ten-step stair's first winder, and is open over the rear hall, under the main stair's lower flight
 * and its half landing, so both lower stairs and the rear hall share one stairwell. The slab stops
 * over the spine so the wall keeps its base.
 *
 * Left out for now: hearths and radiators. The front, rear and extension downpipes
 * (../attic/rainwater.ts) end here. The alcoves beside the living-room chimney breast are built-ins,
 * so they are not part of the room: they are recesses in the end wall, which is its full thickness.
 */
import { face, mm, pt, slab, type Storey } from "../../../src/backend/model/index.js";
import { extensionDownpipe, frontDownpipe, rearDownpipe } from "../attic/rainwater.js";
import { stairBottomX, stepsTopX } from "../rear-hall/layout.js";
import { coreD, coreW, groundFloor, groundSlabT } from "../shared.js";
import { openings } from "./openings.js";
import { recesses } from "./recesses.js";
import { rooms } from "./rooms.js";
import { stairs } from "./stair.js";
import { bathLeft, partyIn, spine, spineEndX, spineRearX, walls } from "./walls.js";

/** The slab's outline, with the stairwell opening cut in from its rear-east corner. */
const groundSlabOutline = [
  pt(mm(0), mm(0)),
  pt(coreW, mm(0)),
  pt(coreW, face(bathLeft, "north")),
  pt(stepsTopX, face(bathLeft, "north")),
  pt(stepsTopX, face(spine, "south")),
  pt(spineEndX, face(spine, "south")),
  pt(spineEndX, face(spine, "north")),
  pt(stairBottomX, face(spine, "north")),
  pt(stairBottomX, partyIn),
  pt(spineRearX, partyIn),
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
  downpipes: [frontDownpipe, rearDownpipe, extensionDownpipe],
};
