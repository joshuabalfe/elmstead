/**
 * Example cottage: ground floor and attic, 8 m × 6 m overall, south-facing front.
 *
 *   +-----------+------+------------+   north
 *   |  Kitchen  |      |  Bathroom  |
 *   +-----------+ Hall +------------+
 *   |  Living   |      |  Bedroom   |
 *   +-----------+------+------------+   south (front door)
 *
 * Above it, a gable roof rises from the eaves at the floor of one attic room, its ridge running
 * east–west, with a dormer over the living room and one over the bedroom on the front slope.
 *
 * Plan origin is the outside south-west corner. x east, y north, mm.
 */
import {
  add,
  centredOn,
  defineBuilding,
  deg,
  door,
  doorComponent,
  dormer,
  downpipe,
  face,
  gutter,
  m,
  mid,
  mm,
  pitchFrom,
  pt,
  rectRoom,
  rectWalls,
  roof,
  roofPlane,
  slab,
  sub,
  tree,
  truss,
  wall,
  window,
  windowComponent,
  type Opening,
} from "../../../src/backend/model/index.js";

// ── Key dimensions ────────────────────────────────────────────────────────────
const houseWidth = m(8);
const houseDepth = m(6);
const extWallT = mm(200);
const intWallT = mm(100);
const wallH = m(2.4);

// The attic floor sits one structure thickness above the ground walls' tops, so its slab hangs
// down onto them. The ridge is provisional: a 2.5 m rise over the 3 m half-depth, about 40°.
const atticFloorStructure = mm(300);
const atticElevation = add(wallH, atticFloorStructure);
const atticRidgeHeight = mm(2500);
const atticRidgeY = mid(mm(0), houseDepth);
const atticPitch = pitchFrom(atticRidgeHeight, atticRidgeY);
const roofT = mm(200);

const hallWestX = m(3.8); // centreline of the hall's west wall
const hallEastX = m(5); //   centreline of the hall's east wall
const livingDepth = m(3.4); // centreline of the living/kitchen wall, from the outside south face
const bedroomDepth = m(3.8); // centreline of the bedroom/bathroom wall

// ── Openings ─────────────────────────────────────────────────────────────────
const windowW = m(1.2); // every window shares this width
const windowH = m(1.2);
const windowSill = mm(900);
const extDoor = { width: mm(900), height: m(2.1) };
const intDoor = { width: mm(800), height: m(2.1) };

// Door and window designs (the building's `components`): each opening says which one it is.
const externalDoor = doorComponent("door-type-external", "External door");
const internalDoor = doorComponent("door-type-internal", "Internal door");
const sash = windowComponent("window-type-sash", "Sash window");

// ── Walls ────────────────────────────────────────────────────────────────────
const ext = rectWalls("wall", pt(mm(0), mm(0)), houseWidth, houseDepth, { thickness: extWallT, height: wallH });
const inner = { thickness: intWallT, height: wallH };

const southIn = face(ext.south, "north");
const northIn = face(ext.north, "south");
const westIn = face(ext.west, "east");
const eastIn = face(ext.east, "west");

const hallWest = wall("wall-hall-west", pt(hallWestX, southIn), pt(hallWestX, northIn), inner);
const hallEast = wall("wall-hall-east", pt(hallEastX, southIn), pt(hallEastX, northIn), inner);
const livingKitchen = wall(
  "wall-living-kitchen",
  pt(westIn, livingDepth),
  pt(face(hallWest, "west"), livingDepth),
  inner,
);
const bedroomBathroom = wall(
  "wall-bedroom-bathroom",
  pt(face(hallEast, "east"), bedroomDepth),
  pt(eastIn, bedroomDepth),
  inner,
);

// ── Rooms (outlines are wall faces, so they follow any thickness change) ─────
const hall = rectRoom("room-hall", "Hall", {
  west: face(hallWest, "east"),
  east: face(hallEast, "west"),
  south: southIn,
  north: northIn,
});
const living = rectRoom("room-living", "Living room", {
  west: westIn,
  east: face(hallWest, "west"),
  south: southIn,
  north: face(livingKitchen, "south"),
});
const kitchen = rectRoom("room-kitchen", "Kitchen", {
  west: westIn,
  east: face(hallWest, "west"),
  south: face(livingKitchen, "north"),
  north: northIn,
});
const bedroom = rectRoom("room-bedroom", "Bedroom", {
  west: face(hallEast, "east"),
  east: eastIn,
  south: southIn,
  north: face(bedroomBathroom, "south"),
});
const bathroom = rectRoom("room-bathroom", "Bathroom", {
  west: face(hallEast, "east"),
  east: eastIn,
  south: face(bedroomBathroom, "north"),
  north: northIn,
});

/** Room-outline centres in each axis — used to centre windows and doors on rooms. */
const xMid = (r: typeof hall) => mid(r.outline[0]!.x, r.outline[1]!.x);
const yMid = (r: typeof hall) => mid(r.outline[1]!.y, r.outline[2]!.y);

const win = { width: windowW, height: windowH, sillHeight: windowSill };

const openings: Opening[] = [
  // External doors open inwards.
  door("door-front", ext.south, centredOn(ext.south, xMid(hall), extDoor.width), externalDoor, extDoor, {
    opensInto: "north",
    hingeAt: "west",
  }),
  door("door-back", ext.north, centredOn(ext.north, xMid(hall), extDoor.width), externalDoor, extDoor, {
    opensInto: "south",
    hingeAt: "west",
  }),

  // Each room's door opens into it from the hall.
  door("door-living", hallWest, centredOn(hallWest, yMid(living), intDoor.width), internalDoor, intDoor, {
    opensInto: "west",
    hingeAt: "south",
  }),
  door("door-kitchen", hallWest, centredOn(hallWest, yMid(kitchen), intDoor.width), internalDoor, intDoor, {
    opensInto: "west",
    hingeAt: "north",
  }),
  door("door-bedroom", hallEast, centredOn(hallEast, yMid(bedroom), intDoor.width), internalDoor, intDoor, {
    opensInto: "east",
    hingeAt: "south",
  }),
  door("door-bathroom", hallEast, centredOn(hallEast, yMid(bathroom), intDoor.width), internalDoor, intDoor, {
    opensInto: "east",
    hingeAt: "north",
  }),

  window("window-living", ext.south, centredOn(ext.south, xMid(living), windowW), sash, win),
  window("window-bedroom", ext.south, centredOn(ext.south, xMid(bedroom), windowW), sash, win),
  window("window-kitchen", ext.north, centredOn(ext.north, xMid(kitchen), windowW), sash, win),
  window("window-bathroom", ext.east, centredOn(ext.east, yMid(bathroom), windowW), sash, win),
];

// ── Attic: a gable roof over the footprint, with two dormers on the front slope ──────────────
const frontRoof = roofPlane(
  "roof-attic-front",
  [pt(mm(0), mm(0)), pt(houseWidth, mm(0)), pt(houseWidth, atticRidgeY), pt(mm(0), atticRidgeY)],
  {
    eaves: { start: pt(mm(0), mm(0)), end: pt(houseWidth, mm(0)) },
    eavesHeight: mm(0),
    pitch: atticPitch,
    thickness: roofT,
  },
);
const rearRoof = roofPlane(
  "roof-attic-rear",
  [pt(mm(0), atticRidgeY), pt(houseWidth, atticRidgeY), pt(houseWidth, houseDepth), pt(mm(0), houseDepth)],
  {
    eaves: { start: pt(houseWidth, houseDepth), end: pt(mm(0), houseDepth) },
    eavesHeight: mm(0),
    pitch: atticPitch,
    thickness: roofT,
  },
);

// The gable ends, their tops following the roof's underside from the floor at the eaves to the ridge.
const atticGable = [
  { along: mm(0), up: mm(0) },
  { along: atticRidgeY, up: atticRidgeHeight },
  { along: houseDepth, up: mm(0) },
];
const atticWalls = [
  wall("wall-attic-west", pt(mm(0), houseDepth), pt(mm(0), mm(0)), {
    thickness: extWallT,
    justification: "left",
    profile: atticGable,
  }),
  wall("wall-attic-east", pt(houseWidth, mm(0)), pt(houseWidth, houseDepth), {
    thickness: extWallT,
    justification: "left",
    profile: atticGable,
  }),
];

// Matching dormers on the front slope, each centred over a front room. One opening is 1.4 m wide
// and 1.4 m up the slope; the gable rises 35°, so it stays below the host ridge.
const dormerSize = {
  width: mm(1400),
  // Chosen so the gable's level eave meets the host roof at the back: depth = frontHeight / sin p.
  depth: mm(1562),
  frontHeight: mm(1000),
  wallThickness: mm(100),
  roofThickness: mm(150),
};
const dormerRoof = { kind: "gabled" as const, pitch: deg(35) };
const dormerWindow = { width: mm(800), height: mm(800), sillHeight: mm(150), component: sash };
const frontDormer = (id: string, centreX: number, name: string) =>
  dormer(
    id,
    frontRoof,
    { alongEaves: sub(mm(centreX), mm(700)), upSlope: mm(700) },
    dormerSize,
    dormerRoof,
    dormerWindow,
    { name },
  );

// One attic room between the gable walls; the roof meets the floor at its south and north edges.
const atticRoom = rectRoom("room-attic", "Attic", {
  west: face(atticWalls[0]!, "east"),
  east: face(atticWalls[1]!, "west"),
  south: mm(0),
  north: houseDepth,
});

// A demo collar truss in the middle of the attic: it spans the gable from the front eave to the
// rear eave, its apex sits just under the ridge (the roof's underside at the ridge is about
// 2240 mm), and its collar's top face is at ceiling height. It shows the structural type in a real
// model; Elmstead's own truss comes later.
const atticTruss = truss(
  "truss-attic",
  pt(mid(mm(0), houseWidth), mm(0)),
  pt(mid(mm(0), houseWidth), houseDepth),
  pt(mid(mm(0), houseWidth), atticRidgeY),
  {
    baseTop: mm(0),
    apexTop: mm(2200),
    collarTop: mm(1800),
    width: mm(150),
    depth: mm(200),
    name: "Attic truss",
  },
);

// Demo rainwater goods: a gutter hung along each eave, falling 50 mm to the east on the front and to
// the west on the rear, with a downpipe from its low end to the ground. Each gutter is 120 mm wide
// and sits just outside the wall, its underside 100 to 150 mm below the attic floor. They show the
// drainage types in a real model.
const gutterSize = { width: mm(120), depth: mm(100), thickness: mm(3) };
const pipeSize = { diameter: mm(68), thickness: mm(2) };
const gutterOutside = mm(60); // from the wall's outside face to the gutter's centre line
const pipeInset = mm(60); // from the corner to the downpipe's centre
const gutterLow = mm(-150); // the underside at the low end, below the attic floor
const gutterHigh = mm(-100);
const pipeTop = add(atticElevation, gutterLow); // the low end's underside, from the ground floor
const eaveGutters = [
  gutter("gutter-front", pt(mm(0), mm(-gutterOutside)), pt(houseWidth, mm(-gutterOutside)), {
    ...gutterSize,
    startBase: gutterHigh,
    endBase: gutterLow,
    name: "Front gutter",
  }),
  gutter("gutter-rear", pt(houseWidth, add(houseDepth, gutterOutside)), pt(mm(0), add(houseDepth, gutterOutside)), {
    ...gutterSize,
    startBase: gutterHigh,
    endBase: gutterLow,
    name: "Rear gutter",
  }),
];
const eavePipes = [
  downpipe("downpipe-front", pt(sub(houseWidth, pipeInset), mm(-gutterOutside)), {
    ...pipeSize,
    top: pipeTop,
    bottom: mm(0),
    name: "Front downpipe",
  }),
  downpipe("downpipe-rear", pt(pipeInset, add(houseDepth, gutterOutside)), {
    ...pipeSize,
    top: pipeTop,
    bottom: mm(0),
    name: "Rear downpipe",
  }),
];

export default defineBuilding({
  project: { id: "project-elmstead", name: "Elmstead" },
  site: { id: "site-default", name: "Default site", frontAngle: deg(180) },
  building: { id: "building-cottage", name: "Example cottage" },
  components: { doors: [externalDoor, internalDoor], windows: [sash] },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [ext.south, ext.east, ext.north, ext.west, hallWest, hallEast, livingKitchen, bedroomBathroom],
      openings,
      slabs: [
        slab(
          "slab-ground",
          [pt(mm(0), mm(0)), pt(houseWidth, mm(0)), pt(houseWidth, houseDepth), pt(mm(0), houseDepth)],
          { thickness: mm(150), name: "Ground floor slab" },
        ),
      ],
      rooms: [living, hall, kitchen, bedroom, bathroom],
      downpipes: eavePipes,
      // Proof of concept: one of each crown form in the garden, clear of the house and the rear extension.
      trees: [
        tree("tree-cordyline", "cordyline", pt(m(12), m(3)), {
          trunkDiameter: mm(500),
          trunkHeight: m(7),
          height: m(9),
          canopyDiameter: m(7.5),
        }),
        tree("tree-palm", "palm", pt(m(7), m(11)), {
          trunkDiameter: mm(350),
          trunkHeight: m(5),
          height: m(6.5),
          canopyDiameter: m(4.5),
        }),
        tree("tree-round", "round", pt(m(-4), m(3)), {
          trunkDiameter: mm(300),
          trunkHeight: m(2),
          height: m(5),
          canopyDiameter: m(3.5),
        }),
        tree("tree-conical", "conical", pt(m(-3), m(-3.5)), {
          trunkDiameter: mm(250),
          trunkHeight: m(1),
          height: m(4.5),
          canopyDiameter: m(2.5),
        }),
      ],
    },
    {
      id: "storey-attic",
      name: "Attic",
      elevation: atticElevation,
      walls: atticWalls,
      openings: [],
      slabs: [
        slab(
          "slab-attic",
          [pt(mm(0), mm(0)), pt(houseWidth, mm(0)), pt(houseWidth, houseDepth), pt(mm(0), houseDepth)],
          { thickness: atticFloorStructure, name: "Attic floor" },
        ),
      ],
      rooms: [atticRoom],
      roofs: [roof("roof-attic", [frontRoof, rearRoof], { name: "Attic roof" })],
      dormers: [
        frontDormer("dormer-living", xMid(living), "Living room dormer"),
        frontDormer("dormer-bedroom", xMid(bedroom), "Bedroom dormer"),
      ],
      trusses: [atticTruss],
      gutters: eaveGutters,
    },
  ],
});
