/**
 * A two-storey model carrying every chimney test case: a stack that starts below its storey and
 * finishes above the walls (left-justified), a right-justified one, a centre-justified one, and one
 * wholly above the 1200 mm plan cut. The walls and rooms are plain 6 m × 5 m shells so the IFC, plan
 * and viewer tests have host storeys and a comparable extent.
 */
import { chimney, defineBuilding, deg, m, mm, pt, rectRoom, rectWalls, slab } from "../../src/backend/model/index.js";

const width = m(6);
const depth = m(5);
const wallH = m(2.4);
const upperElevation = m(3);
const slabT = mm(200);

const groundWalls = rectWalls("wall-ground", pt(mm(0), mm(0)), width, depth, {
  thickness: mm(200),
  height: wallH,
});
const upperWalls = rectWalls("wall-upper", pt(mm(0), mm(0)), width, depth, {
  thickness: mm(200),
  height: wallH,
});
const inner = { west: mm(200), east: mm(5800), south: mm(200), north: mm(4800) };
const outline = [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)];

export default defineBuilding({
  project: { id: "project-chimney", name: "Chimney fixture" },
  site: { id: "site-chimney", name: "Chimney site", frontAngle: deg(180) },
  building: { id: "building-chimney", name: "Chimney fixture" },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [groundWalls.south, groundWalls.east, groundWalls.north, groundWalls.west],
      openings: [],
      slabs: [slab("slab-ground", outline, { thickness: slabT })],
      rooms: [rectRoom("room-ground", "Ground room", inner)],
    },
    {
      id: "storey-upper",
      name: "Upper floor",
      elevation: upperElevation,
      walls: [upperWalls.south, upperWalls.east, upperWalls.north, upperWalls.west],
      openings: [],
      slabs: [slab("slab-upper", outline, { thickness: slabT })],
      rooms: [rectRoom("room-upper", "Upper room", inner)],
      chimneys: [
        // Starts on the ground floor and finishes 5600 mm above the upper floor's walls.
        chimney("chimney-left", pt(mm(1000), mm(0)), pt(mm(2200), mm(0)), {
          thickness: mm(600),
          bottom: mm(-3200),
          top: mm(8000),
          justification: "left",
          name: "Left stack",
        }),
        chimney("chimney-right", pt(mm(3000), mm(0)), pt(mm(4200), mm(0)), {
          thickness: mm(600),
          bottom: mm(0),
          top: mm(4200),
          justification: "right",
        }),
        chimney("chimney-centre", pt(mm(1000), mm(4300)), pt(mm(2200), mm(4300)), {
          thickness: mm(600),
          bottom: mm(0),
          top: mm(4200),
          justification: "centre",
        }),
        // Wholly above the 1200 mm cut, so the plan draws it dashed; capped, with two pots.
        chimney("chimney-high", pt(mm(3000), mm(4300)), pt(mm(4200), mm(4300)), {
          thickness: mm(600),
          bottom: mm(2000),
          top: mm(5000),
          justification: "left",
          cap: { projection: mm(75), thickness: mm(150) },
          pots: { count: 2, diameter: mm(200), height: mm(400) },
        }),
      ],
    },
  ],
});
