/**
 * A one-storey model carrying every canopy test case: a hood with two console corbels over the
 * front door on the south wall's outside face, a plain board on the west wall's outside face, and
 * a hood on the left face of a freestanding porch screen (so both schema faces are carried). The
 * walls and room are a plain 6 m × 5 m shell so the IFC, plan and viewer tests have host storeys
 * and a comparable extent. The failing cases are mutations of this model in tests/checks.test.ts.
 */
import {
  canopy,
  defineBuilding,
  deg,
  door,
  m,
  mm,
  pt,
  rectRoom,
  rectWalls,
  slab,
  wall,
} from "../../src/backend/model/index.js";

const width = m(6);
const depth = m(5);
const wallH = m(2.4);

const walls = rectWalls("wall", pt(mm(0), mm(0)), width, depth, { thickness: mm(200), height: wallH });
const inner = { west: mm(200), east: mm(5800), south: mm(200), north: mm(4800) };
const outline = [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)];

// A freestanding screen north of the room, running north with its body to the right (east), so its
// west face is the schema's left and no room lies beside either face.
const porch = wall("wall-porch", pt(mm(4000), mm(5000)), pt(mm(4000), mm(6000)), {
  thickness: mm(200),
  height: wallH,
  justification: "right",
});

// The front door: 1000 mm wide, 1900 mm high, 1000 mm along the south wall. The hood's corbels
// flank it (940–1060 and 2140–2260 along), and its board sits 100 mm above the door head.
const frontDoor = door("door-front", walls.south, mm(1000), { width: mm(1000), height: mm(1900) });

export default defineBuilding({
  project: { id: "project-canopy", name: "Canopy fixture" },
  site: { id: "site-canopy", name: "Canopy site", frontAngle: deg(180) },
  building: { id: "building-canopy", name: "Canopy fixture" },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [walls.south, walls.east, walls.north, walls.west, porch],
      openings: [frontDoor],
      slabs: [slab("slab-ground", outline, { thickness: mm(150) })],
      rooms: [rectRoom("room-ground", "Ground room", inner)],
      canopies: [
        canopy("canopy-front", walls.south, "south", mm(800), {
          width: mm(1500),
          bottom: mm(2000),
          projection: mm(250),
          depth: mm(200),
          corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) },
          name: "Front hood",
        }),
        canopy("canopy-west", walls.west, "west", mm(1000), {
          width: mm(1200),
          bottom: mm(2000),
          projection: mm(200),
          depth: mm(150),
        }),
        canopy("canopy-porch", porch, "west", mm(200), {
          width: mm(800),
          bottom: mm(2000),
          projection: mm(200),
          depth: mm(150),
          corbels: { width: mm(100), drop: mm(300), projection: mm(150), inset: mm(50) },
        }),
      ],
    },
  ],
});
