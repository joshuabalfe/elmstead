/**
 * One of every kind: a small two-storey model with at least one element in every storey collection
 * and every component collection, and so every node kind the id walk yields (a door and a doorway, a
 * window and a roof window, each stair segment kind, a roof plane). Tests that claim to cover every
 * kind use this, not a building model, so a model edit never changes what they cover.
 * tests/every-kind.test.ts fails when a kind is added that this fixture has none of.
 *
 *   +-------------------------------------+   north: the rear roof plane, with a roof window
 *   |                               +-----+ |
 *   |   [sofa]                      |wind-| |   the winder stair against the east wall: a
 *   |                               | er  | |   winder, then a flight climbing south
 *   d                               +-----+ |
 *   d  ----beam (overhead)----      |     | |   d: a doorway in the west wall
 *   |                               |flt  | |
 *   |          ==railing==+---+     +-----+ |
 *   |          <- flight  |lan|           r |   the half-turn stair: flight, landing, flight
 *   |          flight ->  |ding           r |   r: a recess in the east wall's inner face
 *   +-----door------------------window------+   south: the front roof plane, with a dormer
 *
 * The attic is a gable roof over the footprint with a collar truss and a gutter along the front eave; a
 * downpipe runs down from the front gutter's low end. The house is 8 m by 6 m.
 */
import {
  add,
  canopy,
  centredOn,
  surround,
  chimney,
  contextModel,
  defineBuilding,
  deg,
  door,
  doorComponent,
  doorway,
  dormer,
  downpipe,
  face,
  furnishing,
  tree,
  gutter,
  m,
  mid,
  mm,
  pt,
  railing,
  recess,
  rectRoom,
  rectWalls,
  roof,
  roofPlane,
  roofWindow,
  stair,
  stairFlight,
  stairLanding,
  stairWinder,
  sub,
  truss,
  wall,
  beam,
  window,
  windowComponent,
  type Storey,
} from "../../src/backend/model/index.js";

const width = m(8);
const depth = m(6);
const extT = mm(200);
const wallH = m(2.4);
const atticFloor = mm(300);
const atticElevation = add(wallH, atticFloor);
const ridgeY = mid(mm(0), depth);
const ridgeHeight = mm(2500);
const pitch = deg((Math.atan(ridgeHeight / ridgeY) * 180) / Math.PI);
const roofT = mm(200);

const externalDoor = doorComponent("door-type-every-kind", "External door");
const sash = windowComponent("window-type-every-kind", "Sash window");

const ext = rectWalls("wall", pt(mm(0), mm(0)), width, depth, { thickness: extT, height: wallH });
const inner = {
  west: face(ext.west, "east"),
  east: face(ext.east, "west"),
  south: face(ext.south, "north"),
  north: face(ext.north, "south"),
};

// ── Stairs ───────────────────────────────────────────────────────────────────
// A half-turn stair: two flights of 8 either side of a landing at the east end.
const lowerFlight = stairFlight("stair-flight-lower", pt(mm(2600), mm(1400)), pt(mm(4400), mm(1400)), {
  width: mm(800),
  risers: 8,
});
const upperFlight = stairFlight("stair-flight-upper", pt(mm(4400), mm(2200)), pt(mm(2600), mm(2200)), {
  width: mm(800),
  risers: 8,
});
const halfLanding = stairLanding(
  "stair-landing-half",
  [pt(mm(4400), mm(1000)), pt(mm(5200), mm(1000)), pt(mm(5200), mm(2600)), pt(mm(4400), mm(2600))],
  { thickness: mm(150) },
);

// A winder stair against the east wall: three treads turning from the south-west corner of a
// 900 mm square, then a flight of 8 climbing south.
const winderWest = mm(6700);
const winderSouth = mm(3900);
const winderNorth = mm(4800);
const winder = stairWinder(
  "stair-winder-turn",
  [pt(winderWest, winderSouth), pt(inner.east, winderSouth), pt(inner.east, winderNorth), pt(winderWest, winderNorth)],
  { pivot: pt(winderWest, winderSouth), entry: pt(winderWest, winderNorth), risers: 3 },
);
const winderFlight = stairFlight("stair-flight-winder", pt(mm(7150), winderSouth), pt(mm(7150), mm(2150)), {
  width: mm(900),
  risers: 8,
});

// ── Attic: a gable roof with a dormer on the front slope and a roof window on the rear ──────────
const frontPlane = roofPlane(
  "roof-plane-front",
  [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, ridgeY), pt(mm(0), ridgeY)],
  { eaves: { start: pt(mm(0), mm(0)), end: pt(width, mm(0)) }, eavesHeight: mm(0), pitch, thickness: roofT },
);
const rearPlane = roofPlane(
  "roof-plane-rear",
  [pt(mm(0), ridgeY), pt(width, ridgeY), pt(width, depth), pt(mm(0), depth)],
  { eaves: { start: pt(width, depth), end: pt(mm(0), depth) }, eavesHeight: mm(0), pitch, thickness: roofT },
);
const gable = [
  { along: mm(0), up: mm(0) },
  { along: ridgeY, up: ridgeHeight },
  { along: depth, up: mm(0) },
];
const atticWalls = [
  wall("wall-attic-west", pt(mm(0), depth), pt(mm(0), mm(0)), {
    thickness: extT,
    justification: "left",
    profile: gable,
  }),
  wall("wall-attic-east", pt(width, mm(0)), pt(width, depth), {
    thickness: extT,
    justification: "left",
    profile: gable,
  }),
];

const attic: Storey = {
  id: "storey-attic",
  name: "Attic",
  elevation: atticElevation,
  walls: atticWalls,
  openings: [
    roofWindow("roof-window-rear", rearPlane, { alongEaves: mm(3000), upSlope: mm(1000) }, sash, {
      width: mm(780),
      height: mm(980),
    }),
  ],
  slabs: [
    {
      id: "slab-attic",
      name: "Attic floor",
      outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
      thickness: atticFloor,
      elevationOffset: mm(0),
    },
  ],
  rooms: [
    rectRoom("room-attic", "Attic", {
      west: face(atticWalls[0]!, "east"),
      east: face(atticWalls[1]!, "west"),
      south: mm(0),
      north: depth,
    }),
  ],
  trusses: [
    truss("truss-attic", pt(mm(4000), mm(0)), pt(mm(4000), depth), pt(mm(4000), ridgeY), {
      baseTop: mm(0),
      apexTop: mm(2200),
      collarTop: mm(1800),
      width: mm(150),
      depth: mm(200),
    }),
  ],
  gutters: [
    gutter("gutter-front", pt(mm(0), mm(-60)), pt(width, mm(-60)), {
      width: mm(120),
      depth: mm(100),
      thickness: mm(3),
      startBase: mm(-100),
      endBase: mm(-150),
    }),
  ],
  roofs: [roof("roof-attic", [frontPlane, rearPlane], { name: "Attic roof" })],
  dormers: [
    dormer(
      "dormer-front",
      frontPlane,
      { alongEaves: mm(1000), upSlope: mm(700) },
      { width: mm(1400), depth: mm(1562), frontHeight: mm(1000), wallThickness: mm(100), roofThickness: mm(150) },
      { kind: "gabled", pitch: deg(35) },
      { width: mm(800), height: mm(800), sillHeight: mm(150), component: sash },
    ),
  ],
};

const ground: Storey = {
  id: "storey-ground",
  name: "Ground floor",
  elevation: mm(0),
  walls: [ext.south, ext.east, ext.north, ext.west],
  openings: [
    door("door-front", ext.south, centredOn(ext.south, mm(1500), mm(900)), externalDoor, {
      width: mm(900),
      height: m(2.1),
    }),
    window("window-front", ext.south, centredOn(ext.south, mm(5500), mm(1200)), sash, {
      width: mm(1200),
      height: mm(1200),
      sillHeight: mm(900),
    }),
    doorway("doorway-west", ext.west, centredOn(ext.west, mm(4500), mm(900)), { width: mm(900), height: m(2.1) }),
  ],
  recesses: [recess("recess-east", ext.east, "west", mm(600), { width: mm(700), depth: mm(100), height: mm(2000) })],
  canopies: [
    canopy("canopy-east", ext.east, "east", mm(1000), {
      width: mm(1500),
      bottom: mm(2000),
      projection: mm(250),
      depth: mm(200),
      corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) },
    }),
  ],
  surrounds: [
    surround("surround-front", ext.south, "south", mm(1050), {
      width: mm(900),
      height: mm(2100),
      proud: mm(20),
      bandWidth: mm(200),
    }),
  ],
  slabs: [
    {
      id: "slab-ground",
      name: "Ground floor slab",
      outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
      thickness: mm(150),
      elevationOffset: mm(0),
    },
  ],
  rooms: [rectRoom("room-ground", "Ground floor", inner)],
  stairs: [
    stair("stair-half-turn", attic, [lowerFlight, halfLanding, upperFlight]),
    stair("stair-winder", attic, [winder, winderFlight]),
  ],
  railings: [railing("railing-landing", pt(mm(2600), mm(2600)), pt(mm(4400), mm(2600)), { height: mm(900) })],
  beams: [
    beam("beam-overhead", pt(inner.west, mm(3000)), pt(mm(2400), mm(3000)), {
      startTop: wallH,
      endTop: wallH,
      width: mm(150),
      depth: mm(200),
    }),
  ],
  downpipes: [
    downpipe("downpipe-front", pt(sub(width, mm(60)), mm(-60)), {
      diameter: mm(68),
      thickness: mm(2),
      top: add(atticElevation, mm(-150)),
      bottom: mm(0),
    }),
  ],
  chimneys: [
    chimney("chimney-front", pt(mm(0), mm(-600)), pt(mm(1200), mm(-600)), {
      thickness: mm(600),
      bottom: mm(0),
      top: add(atticElevation, ridgeHeight),
      justification: "left",
    }),
  ],
  furnishings: [furnishing("sofa-ground", "sofa", pt(mm(1500), mm(4500)))],
  trees: [
    tree("tree-ground", "round", pt(mm(-3000), mm(3000)), {
      trunkDiameter: mm(300),
      trunkHeight: mm(2000),
      height: mm(5000),
      canopyDiameter: mm(3500),
    }),
  ],
};

export default defineBuilding({
  project: { id: "project-every-kind", name: "Every kind fixture" },
  site: { id: "site-every-kind", name: "Every kind site", frontAngle: deg(180) },
  building: { id: "building-every-kind", name: "Every kind fixture" },
  components: { doors: [externalDoor], windows: [sash] },
  storeys: [ground, attic],
  // A neighbour model stands against the west wall; the fixture only needs the reference.
  context: [contextModel("context-neighbour", "Neighbour", "neighbour", { at: pt(mm(-8000), mm(0)) })],
});
