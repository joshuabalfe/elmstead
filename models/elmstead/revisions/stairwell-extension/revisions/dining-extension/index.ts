/**
 * The dining extension (elm-83): a two-storey infill filling the rear gap between the stairwell
 * extension's compass-north face and the house's end wall — one room behind the basement Garden
 * Room ("Patio Room", provisional name) and one above it that will eventually be the dining room.
 *
 * Only two walls per storey are new: the north wall follows the tapered plot boundary, and the
 * rear wall stands flush with the parent extension's rear face so the rear elevation reads as one
 * continuous addition. The parent's extension right walls already close the south side at every
 * level (its basement back door opens into the new basement room), and the core's rear walls close
 * the west side, keeping their measured openings as internal openings into the new rooms.
 *
 * The flat roof's top stands 100 mm below the first-floor rear window's sill (user). The roof
 * lantern is a later revision of this one; furnishings and rainwater goods are not here yet.
 *
 * Everything existing is read from the parent via lookups: the parent's outline constants are
 * module-private, so its faces are the source of truth.
 */
import parent from "../../index.js";
import {
  add,
  addComponents,
  addTo,
  centredOn,
  deg,
  door,
  downpipe,
  face,
  gutter,
  m,
  mm,
  pt,
  replace,
  revise,
  roof,
  roofPlane,
  slab,
  sub,
  update,
  wall,
  wallOf,
  window,
  windowComponent,
  type Door,
  type Downpipe,
  type Slab,
} from "../../../../../../src/backend/model/index.js";
import { coreW, partyT, plotBoundaryY } from "../../../../shared.js";
import { gardenOuterX } from "../../../../garden.js";
import { internalDoor } from "../../../../components/index.js";

// The parent's grown outline, read off its own walls (elmstead@stairwell-extension).
const rearX = face(wallOf(parent, "wall-extension-rear"), "east"); // 12175 outside
const rearIn = face(wallOf(parent, "wall-extension-rear"), "west"); // 11825 inside
const rightY = face(wallOf(parent, "wall-extension-right"), "south"); // 4925 outside
const endIn = face(wallOf(parent, "wall-end-basement"), "north"); // 450, the end wall's inner face
const taperY = plotBoundaryY(rearX, gardenOuterX); // 168, the plot boundary at the rear face
// The new north wall's inner face at the rear wall: the taper plus the wall's thickness.
const roomNorthEast = add(plotBoundaryY(rearIn, gardenOuterX), partyT); // 500

// The dining room's clear height: the flat roof's top 100 mm below the first-floor sill, less
// the 150 mm roof slab. 3350 mm of clear height, deliberately taller than the house's 2900.
const groundWallH = mm(3350);
const roofTop = mm(3500);
const roofT = mm(150);

// The new walls carry no covering (user, 18 Dec 2026): the infill reads as bare masonry against
// the parent extension's green. The pipeline also does not render coverings on diagonal walls,
// so the tapered north wall could not take one anyway.
const northOpts = {
  thickness: partyT,
  justification: "right", // body inside the plot, south-east of the boundary line
};
const rearOpts = {
  thickness: partyT,
  justification: "left", // body west, inside the block; outside face east at rearX
};

const northBasement = wall("wall-dining-north-basement", pt(coreW, mm(0)), pt(rearX, taperY), {
  ...northOpts,
  height: m(2.4),
});
const northGround = wall("wall-dining-north-ground", pt(coreW, mm(0)), pt(rearX, taperY), {
  ...northOpts,
  height: groundWallH,
});
const rearBasement = wall("wall-dining-rear-basement", pt(rearX, taperY), pt(rearX, rightY), {
  ...rearOpts,
  height: m(2.4),
});
const rearGround = wall("wall-dining-rear-ground", pt(rearX, taperY), pt(rearX, rightY), {
  ...rearOpts,
  height: groundWallH,
});

/** The block's footprint, north edge along the plot boundary's taper. */
const blockOutline = [pt(coreW, mm(0)), pt(rearX, taperY), pt(rearX, rightY), pt(coreW, rightY)];
/** The rooms' clear outline, inside the new walls and against the core's rear wall face. */
const roomOutline = [pt(coreW, endIn), pt(rearIn, roomNorthEast), pt(rearIn, rightY), pt(coreW, rightY)];

// How far the boundary walls' starts move along their own line: the gate moves with its wall,
// so its offset comes back by this much in the same revision.
const boundaryShift = mm(Math.round(Math.hypot(rearX - coreW, taperY))); // 3154

// The garden glazing (user): mostly the room's width, ~800 mm of return wall each side. Four
// equal panels stand in for the sliding leaves at basement and the picture window's panes above.
// The sliding set is a window at sill 0, as the neighbour's bifold glass door is: a door element
// would draw a default swing arc on the plan, and sliding leaves have none.
const glazing = { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) };
const slider = windowComponent("window-type-patio-slider", "Sliding patio doors", {
  frame: { width: mm(60) },
  glazing,
});
const picture = windowComponent("window-type-dining-picture", "Dining room glazing", {
  frame: { width: mm(60) },
  glazing,
});
const glazeW = mm(2800);
const glazeCentre = mm(2713); // centre of the rear wall's clear span, y 500-4925

export default revise(parent, [
  addComponents({ windows: [slider, picture] }),
  // The basement floor grows under the new block, its north edge following the taper.
  update("slab-basement", (s: Slab) => ({
    ...s,
    outline: [s.outline[0]!, s.outline[1]!, pt(rearX, taperY), s.outline[4]!, s.outline[5]!],
  })),
  // The patio keeps only what is east of the new rear wall: the strip with the garden steps.
  update("slab-basement-patio", (s: Slab) => ({
    ...s,
    outline: [pt(rearX, taperY), s.outline[1]!, s.outline[2]!, s.outline[3]!],
  })),
  // The boundary's west segments become the new north wall, full height; the east stays.
  replace({ ...wallOf(parent, "wall-patio-retaining-end"), start: pt(rearX, taperY) }),
  replace({ ...wallOf(parent, "wall-garden-boundary"), start: pt(rearX, taperY) }),
  update("gate-garden", (o: Door) => ({
    ...o,
    offsetAlongWall: sub(o.offsetAlongWall, boundaryShift),
  })),
  update("downpipe-rear", (d: Downpipe) => ({ ...d, bottom: roofTop })),
  addTo("storey-basement", {
    walls: [northBasement, rearBasement],
    rooms: [{ id: "room-patio-room", name: "Patio Room", outline: roomOutline }],
    // Sliding patio set: a window at sill 0 (the neighbour's bifold precedent), no swing.
    openings: [
      window("window-patio-room-garden", rearBasement, centredOn(rearBasement, glazeCentre, glazeW), slider, {
        width: glazeW,
        height: mm(2100),
        sillHeight: mm(0),
        externalSill: false,
      }),
    ],
  }),
  addTo("storey-ground", {
    walls: [northGround, rearGround],
    slabs: [slab("slab-ground-dining", blockOutline, { thickness: roofT, name: "Dining floor" })],
    // The flat roof is a roof, not a slab: the viewer draws a storey's roofs only once the Roof
    // notch or a storey above is shown, so looking at the ground floor alone sees into the room.
    // Underside at the wall tops (3350), 150 thick, top at 3500 — 100 below the first-floor sill.
    roofs: [
      roof(
        "roof-dining",
        [
          roofPlane("roof-dining-plane", blockOutline, {
            eaves: { start: pt(coreW, rightY), end: pt(rearX, rightY) },
            eavesHeight: groundWallH,
            pitch: deg(0),
            thickness: roofT,
          }),
        ],
        { name: "Dining flat roof" },
      ),
    ],
    // The main roof's rear downpipe used to drop to the basement through what is now the dining
    // room (user, 18 Dec 2026): it stops at the flat roof and discharges onto it. The flat roof
    // falls to its own gutter on the rear edge, down a pipe at the rear-north corner.
    gutters: [
      gutter("gutter-dining-rear", pt(add(rearX, mm(60)), mm(200)), pt(add(rearX, mm(60)), rightY), {
        startBase: sub(roofTop, mm(55)),
        endBase: sub(roofTop, mm(55)),
        width: mm(100),
        depth: mm(55),
        thickness: mm(3),
        name: "Dining roof gutter",
      }),
    ],
    downpipes: [
      downpipe("downpipe-dining-rear", pt(add(rearX, mm(60)), mm(250)), {
        top: sub(roofTop, mm(55)),
        bottom: mm(-2550),
        diameter: mm(50),
        thickness: mm(3),
        name: "Dining roof downpipe",
      }),
    ],
    rooms: [{ id: "room-dining", name: "Dining Room", outline: roomOutline }],
    openings: [
      window("window-dining-garden", rearGround, centredOn(rearGround, glazeCentre, glazeW), picture, {
        width: glazeW,
        height: mm(2200),
        sillHeight: mm(450),
      }),
      // The dining room's door from the bedroom, beside the kept bedroom window.
      door(
        "door-bedroom-dining",
        wallOf(parent, "wall-rear"),
        centredOn(wallOf(parent, "wall-rear"), mm(1500), mm(768)),
        internalDoor,
        { width: mm(768), height: mm(2100) },
        { opensInto: "east", hingeAt: "south" },
      ),
    ],
  }),
]);
