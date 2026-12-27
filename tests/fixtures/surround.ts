/**
 * A one-storey model carrying every surround test case: a U band framing the front door on the
 * south wall's outside face, a full ring around a window on the west wall's outside face, and a U
 * on the left face of a freestanding porch screen (so both schema faces are carried). The walls and
 * room are a plain 6 m × 5 m shell so the IFC, plan and viewer tests have host storeys and a
 * comparable extent. The failing cases are mutations of this model in tests/checks.test.ts.
 */
import {
  defineBuilding,
  deg,
  door,
  m,
  mm,
  pt,
  rectRoom,
  rectWalls,
  slab,
  surround,
  wall,
  window,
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

const frontDoor = door("door-front", walls.south, mm(1000), { width: mm(1000), height: mm(1900) });
const westWindow = window("window-west", walls.west, mm(1000), {
  width: mm(1200),
  height: mm(1200),
  sillHeight: mm(900),
});

export default defineBuilding({
  project: { id: "project-surround", name: "Surround fixture" },
  site: { id: "site-surround", name: "Surround site", frontAngle: deg(180) },
  building: { id: "building-surround", name: "Surround fixture" },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [walls.south, walls.east, walls.north, walls.west, porch],
      openings: [frontDoor, westWindow],
      slabs: [slab("slab-ground", outline, { thickness: mm(150) })],
      rooms: [rectRoom("room-ground", "Ground room", inner)],
      surrounds: [
        surround("surround-front", walls.south, "south", mm(1000), {
          width: mm(1000),
          height: mm(2100),
          proud: mm(20),
          bandWidth: mm(200),
          name: "Door architrave",
        }),
        surround("surround-west", walls.west, "west", mm(1000), {
          width: mm(1200),
          height: mm(1200),
          sillHeight: mm(900),
          proud: mm(20),
          bandWidth: mm(200),
        }),
        surround("surround-porch", porch, "west", mm(200), {
          width: mm(800),
          height: mm(2000),
          proud: mm(20),
          bandWidth: mm(150),
        }),
      ],
    },
  ],
});
