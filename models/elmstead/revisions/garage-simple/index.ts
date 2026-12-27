/**
 * Elmstead, "Garage - Simple": a proposal (owner, 27 December 2026) for a flat-roofed garage
 * over the raised paving at the far end of the rear garden, its roller shutter opening onto the
 * side street through the end-wall-side boundary.
 *
 *              party line (plan north)
 *   ───fence──┬──────────────────────┐
 *  border     │                      │
 *    steps ▶ D│                      │
 *    lawn     │       Garage         │ rear boundary
 *             │                      │
 *   ──────────┴─────[ roller ]───────┘
 *          tapered boundary, onto the side street (plan south)
 *
 * The owner's decisions:
 *   - the garage fills the whole paved area, about 5 m deep and the plot's width; both sheds go;
 *   - the door is a roller shutter, 3.0 m wide and 2.2 m high, in the street-side boundary;
 *   - the garden gate goes: the garage door replaces it as the way out to the street;
 *   - the garage floor is at street level, 600 mm above the garden, so a car drives straight in;
 *   - the roof falls from the street side, highest, to the party side, where its top is level
 *     with No 2's rear boundary wall;
 *   - the garden door is at the party end of the front wall, its steps beside the soil border.
 *
 * Provisional, not the owner's (see openspec/changes/elm-90-add-garage-roller-door/design.md):
 * the dry stone 350 mm walls; the 150 mm roof, with no overhang because the street and the party
 * line are both boundaries; its 1:40 fall; the garden door's 900 × 2100 size and its four steps
 * up from the lawn; the white PVC shutter.
 *
 * The garage is drawn on the garden storey, like the sheds it replaces. Its floor is a solid
 * 600 mm build-up from the garden's level between the walls, as the paving's was, and its doors
 * stand at its level with a 600 mm sill. The paving's outline is the garage's footprint, read
 * from the base.
 */
import {
  add,
  addComponents,
  addTo,
  div,
  divRound,
  door,
  m,
  mm,
  pitchFrom,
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
  type Point,
  type Wall,
} from "../../../../src/backend/model/index.js";
import base from "../../index.js";
import sevenoaks from "../../context/02-Sevenoaks/index.js";
import { gardenTop, streetFloor } from "../../shared.js";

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
// ── The roof's fall ──────────────────────────────────────────────────────────
/**
 * The flat roof falls across the garage at 1:40 (provisional), from the street side down to the
 * party side (owner, 27 December 2026). Its top at the party edge is level with the top of No 2's
 * rear boundary wall, which meets the garage's back corner there (owner). Both gardens' storeys
 * stand at the same level, so that wall's height above its garden is the height here. Every
 * height below is measured from the garden storey's floor.
 */
const roofT = mm(150);
const fall = pitchFrom(1, 40);
const no2RearWallTop = wallOf(sevenoaks, "wall-sevenoaks-garden-rear-boundary").height!;
/** The roof's underside along the party line: its eaves. */
const eavesHeight = sub(no2RearWallTop, roofT);
/** The roof's underside at plan y, rising 1 in 40 away from the party line. */
/** Rounded down, so a wall top set from it never stands above the roof, even by a fraction. */
const undersideAt = (y: number): Mm => mm(Math.floor(eavesHeight + (nearParty.y - y) / 40));

/** The tapered boundary's plan y at `x`, and the same line moved `t` inside the plot, square to it. */
const taperSlope = (farStreet.y - nearStreet.y) / (farStreet.x - nearStreet.x);
const insideTaper = (x: Mm, t: Mm): Mm =>
  mm(Math.round(nearStreet.y + taperSlope * (x - nearStreet.x) + t * Math.hypot(1, taperSlope)));

/** A wall's top edge along its length, under the roof: straight, since the roof is one plane. */
const topEdge = (length: Mm, startUp: Mm, endUp: Mm) => [
  { along: mm(0), up: startUp },
  { along: length, up: endUp },
];
const stone = { thickness: garageT, material: "stone" as const };

/** A stone wall from `start` to `end` whose top runs straight from `startUp` to `endUp`. */
function slopedWall(
  id: string,
  start: Point,
  end: Point,
  justification: Wall["justification"],
  startUp: Mm,
  endUp: Mm,
  name: string,
): Wall {
  const length = wallLength(wall(id, start, end, { ...stone, height: mm(1), justification }));
  return wall(id, start, end, { ...stone, profile: topEdge(length, startUp, endUp), justification, name });
}

// ── Walls ────────────────────────────────────────────────────────────────────
/**
 * The street wall: the tapered boundary's stretch along the garage, on the same line and with its
 * body inside the plot, raised to the roof. The boundary itself now stops at the garage's front,
 * so nothing on it moves. It runs nearly parallel to the roof's eaves, so the roof's underside
 * changes by only about 7 mm along it: its top is level, at the underside's lowest point over its
 * inner face (the lower of its two ends), so it stays under the roof everywhere. A sloped top cannot span it
 * anyway: a profile's points are whole millimetres and the tapered wall's length is not.
 */
const streetWall = wall("wall-garage-street", nearStreet, farStreet, {
  ...stone,
  height: mm(Math.min(undersideAt(insideTaper(nearStreet.x, garageT)), undersideAt(insideTaper(farStreet.x, garageT)))),
  justification: "left",
  name: "Garage street wall",
});
/** The party-side wall: on the party line, its body inside the plot, where the fence ran; level, at the eaves. */
const partyWall = wall("wall-garage-party", nearParty, farParty, {
  ...stone,
  height: eavesHeight,
  justification: "right",
  name: "Garage party wall",
});
/**
 * The front wall facing the lawn, its outer face on the paving's near edge and its body in the
 * garage; it falls towards the party side. Its square street end starts where its inner face meets
 * the tapered boundary (rounded up), so no corner of it stands outside the plot: the street wall's
 * body fills the corner behind it (review, 27 December 2026).
 */
const frontStart = pt(nearStreet.x, mm(Math.ceil(nearStreet.y + taperSlope * garageT)));
const frontWall = slopedWall(
  "wall-garage-front",
  frontStart,
  nearParty,
  "right",
  undersideAt(frontStart.y),
  undersideAt(nearParty.y),
  "Garage front wall",
);

// ── Floor and room ───────────────────────────────────────────────────────────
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
/** The garden steps' width across the door. */
const stepWidth = m(1);
/**
 * The soil border along the party fence: its edge in the lawn, where it meets the garage's front
 * wall. Read from the base's border slab, the lowest of its corners on the paving's near edge.
 */
const partyBorderCorners = slabOf(base, "slab-rear-garden-border")
  .outline.filter((p) => p.x === nearStreet.x)
  .map((p) => p.y);
if (!partyBorderCorners.length)
  throw new Error(
    `garage-simple: slab-rear-garden-border has no corner on the garage front at x ${nearStreet.x}, so the garden door has no border to stand beside`,
  );
const partyBorderEdgeY = mm(Math.min(...partyBorderCorners));
/**
 * The garden door's plan y (owner, 27 December 2026: at the party end, next to the border): the
 * steps' party-side edge on the border's edge, so they stand on the lawn beside it, and the door
 * centred on them. Its centre along the front wall follows.
 */
const gardenDoorY = sub(partyBorderEdgeY, div(stepWidth, 2));
const gardenDoorCentre = sub(gardenDoorY, frontStart.y);

/** The garden door (provisional size): 900 × 2100, at the party end of the front wall, opening into the garage. */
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
      { width: stepWidth, risers: stepRisers },
    ),
  ],
  { name: "Garage steps" },
);

// ── Flat roof ────────────────────────────────────────────────────────────────
/**
 * One plane over the walls' outer faces with no overhang, its eaves along the party line and
 * rising 1 in 40 towards the street. The sloped front and rear walls meet its underside; the level
 * party and street walls stand just under it, leaving a gap of at most about 16 mm where the
 * underside rises over them (invisible at this scale, and never a clash).
 */
const garageRoof = roof(
  "roof-garage",
  [
    roofPlane("roof-garage-plane", paving.outline, {
      // Run west along the party line, so the plane rises to its left: south, towards the street.
      eaves: { start: farParty, end: nearParty },
      eavesHeight,
      pitch: fall,
      thickness: roofT,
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
  update("wall-garden-rear-boundary", (w: Wall): Wall => {
    const { height: _flat, ...rest } = w;
    return {
      ...rest,
      profile: topEdge(wallLength(w), undersideAt(w.start.y), undersideAt(w.end.y)),
      name: "Garage rear wall",
    };
  }),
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
