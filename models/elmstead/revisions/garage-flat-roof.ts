/**
 * Elmstead, "Garage - Flat Roof": a proposal (owner, 27 December 2026) for a flat-roofed garage
 * over the raised paving at the far end of the rear garden, its roller shutter opening onto the
 * side street through the end-wall-side boundary.
 *
 *              party line (plan north)
 *   ───fence──┬──────────────────────┐
 *             │                      │
 *    lawn  D  │       Garage         │ rear boundary
 *     steps ▶ │                      │
 *             │                      │
 *   ──────────┴─────[ roller ]───────┘
 *          tapered boundary, onto the side street (plan south)
 *
 * The owner's decisions:
 *   - the garage fills the whole paved area, about 5 m deep and the plot's width; both sheds go;
 *   - the door is a roller shutter, 3.0 m wide and 2.2 m high, in the street-side boundary;
 *   - the garden gate goes: the garage door replaces it as the way out to the street;
 *   - the garage floor is at street level, 600 mm above the garden, so a car drives straight in.
 *
 * Provisional, not the owner's (see openspec/changes/elm-90-add-garage-roller-door/design.md):
 * the dry stone 350 mm walls, standing 2.6 m above the garage floor; the 150 mm flat roof, with
 * no overhang because the street and the party line are both boundaries; the 900 mm garden door
 * in the front wall, with four steps up from the lawn to it; the white PVC shutter.
 *
 * The garage is drawn on the garden storey, like the sheds it replaces. Its floor is a solid
 * 600 mm build-up from the garden's level between the walls, as the paving's was, and its doors
 * stand at its level with a 600 mm sill. The paving's outline is the garage's footprint, read from the base.
 */
import {
  add,
  addComponents,
  addTo,
  deg,
  div,
  divRound,
  door,
  m,
  mm,
  pt,
  remove,
  replace,
  revise,
  roof,
  roofPlane,
  slab,
  slabOf,
  stair,
  stairFlight,
  sub,
  update,
  wall,
  wallLength,
  wallOf,
  type DoorComponent,
  type Mm,
  type Wall,
} from "../../../src/backend/model/index.js";
import base from "../index.js";
import { gardenTop, streetFloor } from "../shared.js";

// ── Footprint: the paving ────────────────────────────────────────────────────
const paving = slabOf(base, "slab-rear-garden-paving");
/** The paving's corners: near on the tapered boundary, far on it, far on the party line, near on it. */
const [nearStreet, farStreet, farParty, nearParty] = paving.outline as [
  (typeof paving.outline)[0],
  (typeof paving.outline)[0],
  (typeof paving.outline)[0],
  (typeof paving.outline)[0],
];

const boundary = wallOf(base, "wall-garden-boundary");
const fence = wallOf(base, "wall-garden-party-fence");

/** The garage walls' thickness and substance: the dry stone boundary's. */
const garageT = boundary.thickness;
/** The garage floor: street level (owner), 600 mm above the garden. */
const floorRise = sub(streetFloor.elevation, gardenTop);
/** The walls' top, 2.6 m above the garage floor (provisional), measured from the garden storey's floor. */
const wallHeight = add(floorRise, m(2.6));
const stone = { thickness: garageT, height: wallHeight, material: "stone" as const };

// ── Walls ────────────────────────────────────────────────────────────────────
/**
 * The street wall: the tapered boundary's stretch along the garage, on the same line and with its
 * body inside the plot, raised to the garage's height. The boundary itself now stops at the
 * garage's front, so nothing on it moves.
 */
const streetWall = wall("wall-garage-street", nearStreet, farStreet, {
  ...stone,
  justification: "left",
  name: "Garage street wall",
});
/** The party-side wall: on the party line, its body inside the plot, where the fence ran. */
const partyWall = wall("wall-garage-party", nearParty, farParty, {
  ...stone,
  justification: "right",
  name: "Garage party wall",
});
/** The front wall facing the lawn, its outer face on the paving's near edge and its body in the garage. */
const frontWall = wall("wall-garage-front", nearStreet, nearParty, {
  ...stone,
  justification: "right",
  name: "Garage front wall",
});

// ── Floor and room ───────────────────────────────────────────────────────────
/** The tapered boundary's plan y at `x`, and the same line moved `t` inside the plot, square to it. */
const taperSlope = (farStreet.y - nearStreet.y) / (farStreet.x - nearStreet.x);
const insideTaper = (x: Mm, t: Mm): Mm =>
  mm(Math.round(nearStreet.y + taperSlope * (x - nearStreet.x) + t * Math.hypot(1, taperSlope)));
const inNearX = add(nearStreet.x, garageT);
const inFarX = sub(farStreet.x, garageT);
const inPartyY = sub(nearParty.y, garageT);
const garageRoom = {
  id: "room-garage",
  name: "Garage",
  outline: [
    pt(inNearX, insideTaper(inNearX, garageT)),
    pt(inFarX, insideTaper(inFarX, garageT)),
    pt(inFarX, inPartyY),
    pt(inNearX, inPartyY),
  ],
};

/**
 * The garage floor: a solid 600 mm build-up from the garden's level to the street's, between the
 * walls' inner faces. Laid under the walls it would share their outer faces, and the viewer would
 * draw the concrete over the stone along the lawn.
 */
const garageFloor = slab("slab-garage-floor", garageRoom.outline, {
  thickness: floorRise,
  elevationOffset: floorRise,
  name: "Garage floor",
  material: "concrete",
});

// ── Doors ────────────────────────────────────────────────────────────────────
/** The roller shutter's design: a 60 mm frame for its guides and head, in white PVC (provisional). */
const roller: DoorComponent = {
  id: "door-type-garage-roller",
  name: "Roller shutter garage door",
  frame: { width: mm(60) },
  material: "pvc",
};
const rollerWidth = m(3);
const rollerHeight = m(2.2);

/** The roller shutter (owner, 3.0 × 2.2 m), centred along the street wall, standing on the garage floor. */
const garageDoor = {
  ...door("door-garage", streetWall, sub(divRound(wallLength(streetWall), 2), div(rollerWidth, 2)), roller, {
    width: rollerWidth,
    height: rollerHeight,
  }),
  sillHeight: floorRise,
  rolling: true,
  name: "Garage roller door",
};

const gardenDoorWidth = mm(900);
/** The garden door's centre along the front wall, and its plan y. */
const gardenDoorCentre = divRound(wallLength(frontWall), 2);
const gardenDoorY = add(nearStreet.y, gardenDoorCentre);

/** The garden door (provisional): 900 × 2100, centred in the front wall, opening into the garage. */
const gardenDoor = {
  ...door(
    "door-garage-garden",
    frontWall,
    sub(gardenDoorCentre, div(gardenDoorWidth, 2)),
    { width: gardenDoorWidth, height: mm(2100) },
    { opensInto: "east", hingeAt: "north" },
  ),
  sillHeight: floorRise,
  name: "Garage garden door",
};

/** Four 150 mm risers from the lawn up to the garden door's threshold, at the street's level. */
const stepRisers = 4;
const stepGoing = mm(250);
const gardenSteps = stair(
  "stair-garage-garden",
  "storey-street",
  [
    stairFlight(
      "stair-flight-garage-garden",
      pt(sub(nearStreet.x, mm(stepGoing * (stepRisers - 1))), gardenDoorY),
      pt(nearStreet.x, gardenDoorY),
      { width: m(1), risers: stepRisers },
    ),
  ],
  { name: "Garage steps" },
);

// ── Flat roof ────────────────────────────────────────────────────────────────
/** One flat plane over the walls' outer faces, its underside on their tops; no overhang. */
const garageRoof = roof(
  "roof-garage",
  [
    roofPlane("roof-garage-plane", paving.outline, {
      eaves: { start: nearStreet, end: nearParty },
      eavesHeight: wallHeight,
      pitch: deg(0),
      thickness: mm(150),
    }),
  ],
  { name: "Garage flat roof" },
);

// ── The sheds the garage replaces ────────────────────────────────────────────
const shedWalls = ["back", "gate", "front", "house"]
  .map((s) => `wall-garden-shed-1-${s}`)
  .concat(["south", "east", "north", "west"].map((s) => `wall-garden-shed-2-${s}`));

export default revise(base, [
  remove(...shedWalls, "roof-garden-shed-1", "roof-garden-shed-2", "gate-garden", "slab-rear-garden-paving"),
  // The boundary and the fence now stop at the garage's front; their starts are unchanged.
  replace({ ...boundary, end: nearStreet } satisfies Wall),
  replace({ ...fence, end: nearParty } satisfies Wall),
  // The rear boundary becomes the garage's back wall, at the garage's height.
  update("wall-garden-rear-boundary", (w: Wall) => ({ ...w, height: wallHeight, name: "Garage rear wall" })),
  addComponents({ doors: [roller] }),
  addTo("storey-garden", {
    walls: [streetWall, partyWall, frontWall],
    openings: [garageDoor, gardenDoor],
    slabs: [garageFloor],
    rooms: [garageRoom],
    stairs: [gardenSteps],
    roofs: [garageRoof],
  }),
]);
