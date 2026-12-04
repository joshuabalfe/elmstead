/**
 * A one-storey model carrying every structural test case: a level beam wholly above the plan cut,
 * a sloped beam that crosses it, and a collar truss whose chords cross the cut while its collar sits
 * above it. The walls and room are a plain 12 m × 6 m shell so the IFC, plan and viewer tests have a
 * host storey and a comparable extent.
 */
import { beam, defineBuilding, deg, m, mm, pt, rectRoom, rectWalls, truss } from "../../src/backend/model/index.js";

const width = m(12);
const depth = m(6);
const wallH = m(2.4);

const walls = rectWalls("wall", pt(mm(0), mm(0)), width, depth, {
  thickness: mm(200),
  height: wallH,
});
const inner = { west: mm(200), east: mm(11800), south: mm(200), north: mm(5800) };

export default defineBuilding({
  project: { id: "project-structural", name: "Structural fixture" },
  site: { id: "site-structural", name: "Structural site", frontAngle: deg(180) },
  building: { id: "building-structural", name: "Structural fixture" },
  storeys: [
    {
      id: "storey-structural",
      name: "Structural storey",
      elevation: mm(0),
      walls: [walls.south, walls.east, walls.north, walls.west],
      openings: [],
      slabs: [
        {
          id: "slab-structural",
          name: "Floor",
          outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
          thickness: mm(150),
          elevationOffset: mm(0),
        },
      ],
      rooms: [rectRoom("room-structural", "Room", inner)],
      beams: [
        // Wholly overhead: its underside is above the 1200 mm cut, so the plan dashes it.
        beam("beam-level", pt(mm(0), mm(1000)), pt(width, mm(1000)), {
          startTop: mm(2400),
          endTop: mm(2400),
          width: mm(200),
          depth: mm(300),
          name: "Level beam",
        }),
        // Crosses the cut: the plan draws it solid.
        beam("beam-sloped", pt(mm(0), mm(3000)), pt(mm(6000), mm(3000)), {
          startTop: mm(1200),
          endTop: mm(2400),
          width: mm(150),
          depth: mm(200),
          name: "Sloped beam",
        }),
      ],
      trusses: [
        // The chords cross the cut; the collar's underside is above it, so only the collar is dashed.
        truss("truss-a", pt(mm(9000), mm(0)), pt(mm(9000), depth), pt(mm(9000), mm(3000)), {
          baseTop: mm(0),
          apexTop: mm(2400),
          collarTop: mm(1500),
          width: mm(150),
          depth: mm(200),
          name: "Collar truss",
        }),
      ],
    },
  ],
});
