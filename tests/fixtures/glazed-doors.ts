/**
 * Two doors carrying every glazed-leaf case: one half-glazed over a solid lower leaf, one fully
 * glazed with the default 100 mm bottom rail. The walls, slab and room are plain, so the IFC,
 * round-trip and plan tests have a host storey.
 */
import { defineBuilding, door, doorComponent, mm, pt, rectRoom, rectWalls } from "../../src/backend/model/index.js";

const width = mm(6000);
const depth = mm(3000);
const wallH = mm(2400);
const size = { width: mm(900), height: mm(2100) };

const halfGlazed = doorComponent("door-type-half-glazed", "Half-glazed door", {
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
});
const fullyGlazed = doorComponent("door-type-full-glazed", "Fully glazed door", {
  glazing: { columns: [1], rows: [1, 1], barWidth: mm(60) },
});

const walls = rectWalls("wall", pt(mm(0), mm(0)), width, depth, { thickness: mm(200), height: wallH });

export default defineBuilding({
  project: { id: "project-glazed-doors", name: "Glazed doors fixture" },
  site: { id: "site-glazed-doors", name: "Glazed doors site" },
  building: { id: "building-glazed-doors", name: "Glazed doors fixture" },
  components: { doors: [halfGlazed, fullyGlazed], windows: [] },
  storeys: [
    {
      id: "storey-ground",
      name: "Ground floor",
      elevation: mm(0),
      walls: [walls.south, walls.east, walls.north, walls.west],
      openings: [
        door("door-half-glazed", walls.south, mm(500), halfGlazed, size, { hinge: "start", side: "left" }),
        door("door-full-glazed", walls.south, mm(3000), fullyGlazed, size, { hinge: "start", side: "left" }),
      ],
      slabs: [
        {
          id: "slab-ground",
          name: "Ground slab",
          outline: [pt(mm(0), mm(0)), pt(width, mm(0)), pt(width, depth), pt(mm(0), depth)],
          thickness: mm(150),
          elevationOffset: mm(0),
        },
      ],
      rooms: [
        rectRoom("room-ground", "Ground room", { west: mm(200), east: mm(5800), south: mm(200), north: mm(2800) }),
      ],
    },
  ],
});
