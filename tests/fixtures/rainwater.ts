/**
 * A two-storey model carrying every rainwater test case: a 700 mm parapet along the upper storey's
 * south edge with an open gutter behind it that falls to a small raised hole through the parapet, and
 * a downpipe on the ground floor that stands outside the hole and runs down to the ground. The gutter
 * names the hole and so does the pipe. The walls and rooms are plain 12 m × 6 m shells so the IFC, plan
 * and viewer tests have host storeys and a comparable extent.
 */
import {
  defineBuilding,
  deg,
  div,
  doorway,
  downpipe,
  gutter,
  m,
  mm,
  pt,
  rectRoom,
  rectWalls,
  sub,
  wall,
} from "../../src/backend/model/index.js";

const width = m(12);
const depth = m(6);
const wallH = m(2.4);
const upperElevation = m(2.7);
const slabT = mm(300);

const ground = rectWalls("wall", pt(mm(0), mm(0)), width, depth, { thickness: mm(200), height: wallH });
const inner = { west: mm(200), east: mm(11800), south: mm(200), north: mm(5800) };

// The parapet's body is the 200 mm north of its line (y 0 to 200); its outside is south, y < 0.
const parapet = wall("wall-parapet", pt(mm(0), mm(0)), pt(width, mm(0)), {
  thickness: mm(200),
  height: mm(700),
  justification: "left",
});

// A 100 mm × 80 mm hole through the parapet, centred 1 m from its east end, its sill 340 mm up.
const holeAt = mm(11000);
const holeWidth = mm(100);
const hole = doorway("hole-parapet", parapet, sub(holeAt, div(holeWidth, 2)), {
  width: holeWidth,
  height: mm(80),
  sillHeight: mm(340),
});

export default defineBuilding({
  project: { id: "project-rainwater", name: "Rainwater fixture" },
  site: { id: "site-rainwater", name: "Rainwater site", frontAngle: deg(180) },
  building: { id: "building-rainwater", name: "Rainwater fixture" },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [ground.south, ground.east, ground.north, ground.west],
      openings: [],
      slabs: [
        {
          id: "slab-ground",
          name: "Ground slab",
          outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
          thickness: mm(150),
          elevationOffset: mm(0),
        },
      ],
      rooms: [rectRoom("room-ground", "Ground room", inner)],
      downpipes: [
        // Stands just outside the parapet's south face, under the hole, from the ground to just above
        // the hole's sill (the upper storey is 2700 mm up, the sill 340 mm above that).
        downpipe("downpipe-front", pt(holeAt, mm(-40)), {
          top: mm(3060),
          bottom: mm(0),
          diameter: mm(68),
          thickness: mm(2),
          outletId: hole.id,
          name: "Front downpipe",
        }),
      ],
    },
    {
      id: "storey-upper",
      name: "Upper floor",
      elevation: upperElevation,
      walls: [parapet],
      openings: [hole],
      slabs: [
        {
          id: "slab-upper",
          name: "Upper floor",
          outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
          thickness: slabT,
          elevationOffset: mm(0),
        },
      ],
      rooms: [rectRoom("room-upper", "Upper room", inner)],
      gutters: [
        // Behind the parapet's inner face (y = 200), its centre 60 mm further in, falling 50 mm
        // over 10 m to the hole.
        gutter("gutter-front", pt(mm(1000), mm(260)), pt(holeAt, mm(260)), {
          startBase: mm(380),
          endBase: mm(330),
          width: mm(120),
          depth: mm(100),
          thickness: mm(3),
          outletId: hole.id,
          name: "Parapet gutter",
        }),
      ],
    },
  ],
});
