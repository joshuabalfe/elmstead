/**
 * A two-storey model whose stair starts and ends with a winder, to exercise closing winders end to
 * end: schema, checks, IFC, round-trip, plan rendering and the viewer.
 *
 *   +--------------------------------------+   north
 *   |  first floor                         |
 *   |                                      |
 *   |                        +-------------+
 *   |                        | top winder  |   three treads fanning from the north-west,
 *   |                        | (pivot •)   |   turning west onto the first floor
 *   |                        +-------------+
 *   |                        |   flight    |   four risers, climbing north
 *   |                        +-------------+
 *   |                        |bottom winder|   three treads fanning from the north-west,
 *   |                        |             |   entered from the west
 *   +--------------------------------------+   south
 *
 * The first-floor slab is U-shaped around the stairwell, open to the east wall, so no hole is cut
 * in the slab. 10 risers (3 + 4 + 3) over 2000 mm: exactly 200 mm each, so the levels in the tests
 * are round numbers. Both storeys share one wall layout, as in the two-storey fixture.
 */
import {
  defineBuilding,
  m,
  mm,
  pt,
  rectRoom,
  rectWalls,
  stair,
  stairFlight,
  stairWinder,
  sub,
  type Storey,
} from "../../../src/backend/model/index.js";

const outerW = m(4.2);
const outerD = m(7.2);
const extT = mm(200);
const rise = m(2);

const inner = { west: extT, south: extT, east: sub(outerW, extT), north: sub(outerD, extT) };

const shell = (prefix: string, height: typeof rise) =>
  Object.values(rectWalls(prefix, pt(mm(0), mm(0)), outerW, outerD, { thickness: extT, height }));

// ── Stair ────────────────────────────────────────────────────────────────────
// A 900 mm strip against the east wall: a winder at the bottom, four straight risers north, and a
// winder at the top that turns west onto the first floor.
const west = mm(3100);
const east = inner.east;
const bottomSouth = mm(3900);
const bottomNorth = mm(4800);
const flightNorth = mm(5700);
const topNorth = mm(6600);

const bottomWinder = stairWinder(
  "stair-winder-bottom",
  [pt(west, bottomSouth), pt(east, bottomSouth), pt(east, bottomNorth), pt(west, bottomNorth)],
  { pivot: pt(west, bottomNorth), entry: pt(west, bottomSouth), risers: 3 },
);
const flight = stairFlight("stair-flight-main", pt(mm(3550), bottomNorth), pt(mm(3550), flightNorth), {
  width: mm(900),
  risers: 4,
});
const topWinder = stairWinder(
  "stair-winder-top",
  [pt(west, flightNorth), pt(east, flightNorth), pt(east, topNorth), pt(west, topNorth)],
  { pivot: pt(west, flightNorth), entry: pt(east, flightNorth), risers: 3 },
);

const firstFloor: Storey = {
  id: "storey-first",
  name: "First floor",
  elevation: rise,
  walls: shell("wall-first", m(2.2)),
  openings: [],
  slabs: [
    {
      id: "slab-first",
      name: "First floor slab",
      outline: [
        pt(inner.west, inner.south),
        pt(inner.east, inner.south),
        pt(inner.east, bottomSouth),
        pt(west, bottomSouth),
        pt(west, topNorth),
        pt(inner.east, topNorth),
        pt(inner.east, inner.north),
        pt(inner.west, inner.north),
      ],
      thickness: mm(200),
      elevationOffset: mm(0),
    },
  ],
  rooms: [
    rectRoom("room-first", "First floor", {
      west: inner.west,
      east: west,
      south: inner.south,
      north: inner.north,
    }),
  ],
};

const ground: Storey = {
  id: "storey-ground",
  name: "Ground floor",
  elevation: mm(0),
  walls: shell("wall", rise),
  openings: [],
  slabs: [
    {
      id: "slab-ground",
      name: "Ground floor slab",
      outline: [pt(mm(0), mm(0)), pt(outerW, mm(0)), pt(outerW, outerD), pt(mm(0), outerD)],
      thickness: mm(150),
      elevationOffset: mm(0),
    },
  ],
  rooms: [rectRoom("room-hall", "Hall", inner)],
  stairs: [stair("stair-main", firstFloor, [bottomWinder, flight, topWinder])],
};

export default defineBuilding({
  project: { id: "project-example-closing-winder", name: "Example closing winder stair" },
  site: { id: "site-example", name: "Example site" },
  building: { id: "building-example", name: "Example closing winder stair" },
  storeys: [ground, firstFloor],
});
