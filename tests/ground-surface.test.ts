/** The ground the IFC and the viewer draw: where it lies, how far it reaches and where the building cuts it out. */
import polygonClipping, { type MultiPolygon } from "polygon-clipping";
import { describe, expect, it } from "vitest";
import {
  defineBuilding,
  deg,
  dormer,
  mm,
  pt,
  roof,
  roofPlane,
  stair,
  stairFlight,
  wall,
} from "../src/backend/model/index.js";
import { storeysLowestFirst } from "../src/frontend/lib/storeys.js";
import { sweepHeight, sweepUnits, targetUnits } from "../src/frontend/lib/sweep.js";
import {
  GROUND_MARGIN,
  GROUND_THICKNESS,
  buildingPlanExtent,
  buildingTopMm,
  groundFootprint,
  groundMargin,
  groundShadowReachMm,
  groundSurface,
  storeyTopMm,
} from "../src/shared/geometry/ground.js";
import { dormerTop } from "../src/shared/geometry/dormer.js";
import { planeTop } from "../src/shared/geometry/roof.js";
import type { BuildingModel, Storey } from "../src/shared/schema/schema.js";

type Ring = [number, number][];

/** A storey of four walls round a rectangle, 200 mm thick, with the faces on the line. */
const box = (id: string, x0: number, y0: number, x1: number, y1: number, elevation = 0): Storey => {
  const w = (n: string, a: [number, number], b: [number, number]) =>
    wall(`wall-${id}-${n}`, pt(mm(a[0]), mm(a[1])), pt(mm(b[0]), mm(b[1])), { thickness: mm(200), height: mm(2400) });
  return {
    id: `storey-${id}`,
    name: id,
    elevation: mm(elevation),
    walls: [
      w("s", [x0, y0], [x1, y0]),
      w("e", [x1, y0], [x1, y1]),
      w("n", [x1, y1], [x0, y1]),
      w("w", [x0, y1], [x0, y0]),
    ],
    openings: [],
    slabs: [],
    rooms: [],
  };
};

const room = (x0: number, y0: number, x1: number, y1: number) =>
  ({
    id: "room-a",
    name: "Room",
    outline: [pt(mm(x0), mm(y0)), pt(mm(x1), mm(y0)), pt(mm(x1), mm(y1)), pt(mm(x0), mm(y1))],
  }) as unknown as Storey["rooms"][number];

/** A storey holding one 2 m × 2 m slab with its corner at `x0, y0` (mm), its top at `top`, with no walls or rooms. */
const slabStorey = (
  top: number,
  material: "ground" | "concrete" | "grass" = "ground",
  elevation = -1000,
  x0 = 0,
  y0 = 0,
): Storey => ({
  id: "storey-slab",
  name: "Slab",
  elevation: mm(elevation),
  walls: [],
  openings: [],
  rooms: [],
  slabs: [
    {
      id: "slab-a",
      outline: [
        pt(mm(x0), mm(y0)),
        pt(mm(x0 + 2000), mm(y0)),
        pt(mm(x0 + 2000), mm(y0 + 2000)),
        pt(mm(x0), mm(y0 + 2000)),
      ],
      thickness: mm(100),
      elevationOffset: mm(top - elevation),
      material,
    },
  ],
});

const withStoreys = (groundLevel: number | undefined, ...storeys: Storey[]): BuildingModel =>
  defineBuilding({
    project: { id: "p", name: "P" },
    site: { id: "s", name: "S" },
    building: { id: "b", name: "B", ...(groundLevel === undefined ? {} : { groundLevel: mm(groundLevel) }) },
    storeys,
  });

/** A storey holding one 2 m × 1 m flight from (0, 0), with no walls, rooms or slabs. */
const stairStorey = (elevation: number): Storey => ({
  id: "storey-stair",
  name: "Stair",
  elevation: mm(elevation),
  walls: [],
  openings: [],
  rooms: [],
  slabs: [],
  stairs: [
    stair("stair-a", "storey-above", [
      stairFlight("flight-a", pt(mm(0), mm(0)), pt(mm(2000), mm(0)), { width: mm(1000), risers: 8 }),
    ]),
  ],
});

/** Area of a ring (mm²), by the shoelace formula. */
const ringArea = (ring: Ring) => {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i]![0] * ring[i + 1]![1] - ring[i + 1]![0] * ring[i]![1];
  return Math.abs(a) / 2;
};
const polygonArea = ([outline, ...holes]: Ring[]) =>
  ringArea(outline!) - holes.reduce((sum, h) => sum + ringArea(h), 0);
const multiArea = (mp: Ring[][]) => mp.reduce((sum, p) => sum + polygonArea(p), 0);

describe("buildingPlanExtent", () => {
  it("covers every storey, whatever order they are in", () => {
    const a = box("a", 0, 0, 6000, 3000);
    const b = box("b", 1000, 500, 5000, 2500);
    expect(buildingPlanExtent(withStoreys(0, a, b))).toEqual(buildingPlanExtent(withStoreys(0, b, a)));
    expect(buildingPlanExtent(withStoreys(0, a, b))).toEqual({ minX: 0, maxX: 6000, minY: 0, maxY: 3000 });
  });

  it("counts a beam and a truss, wherever they are placed", () => {
    const a: any = box("a", 0, 0, 6000, 3000);
    a.beams = [
      {
        id: "b",
        start: { x: -4000, y: 1000 },
        end: { x: 0, y: 1000 },
        startTop: 2400,
        endTop: 2400,
        width: 100,
        depth: 200,
      },
    ];
    a.trusses = [
      {
        id: "t",
        start: { x: 6000, y: 0 },
        end: { x: 9000, y: 0 },
        apex: { x: 7500, y: 4500 },
        baseTop: 2400,
        apexTop: 3400,
        collarTop: 3000,
        width: 50,
        depth: 150,
      },
    ];
    // Each counts by its footprint, as the camera does: the beam's square ends stop at its own end
    // points, and the truss's 50 mm chords reach 25 mm past its feet and apex, square to each chord.
    const k = 25 / Math.hypot(1500, 4500);
    const e = buildingPlanExtent(withStoreys(0, a))!;
    expect(e.minX).toBe(-4000);
    expect(e.maxX).toBeCloseTo(9000 + 4500 * k, 9);
    expect(e.minY).toBeCloseTo(-1500 * k, 9);
    expect(e.maxY).toBeCloseTo(4500 + 1500 * k, 9);
  });

  it("counts a gutter and a downpipe, wherever they are placed", () => {
    const a: any = box("a", 0, 0, 6000, 3000);
    a.gutters = [
      {
        id: "g",
        start: { x: -6000, y: 0 },
        end: { x: -6000, y: 3000 },
        startBase: 2400,
        endBase: 2400,
        width: 200,
        depth: 100,
        thickness: 3,
      },
    ];
    a.downpipes = [{ id: "d", at: { x: 3000, y: -3000 }, top: 2400, bottom: 0, diameter: 100, thickness: 3 }];
    expect(buildingPlanExtent(withStoreys(0, a))).toEqual({ minX: -6100, maxX: 6000, minY: -3050, maxY: 3000 });
  });

  it("is null for a model with nothing to size it by", () => {
    expect(buildingPlanExtent(withStoreys(0, { ...box("a", 0, 0, 1, 1), walls: [] }))).toBeNull();
  });
});

describe("groundFootprint", () => {
  it("is empty for a model with nothing standing", () => {
    expect(groundFootprint(withStoreys(0, { ...box("a", 0, 0, 1000, 1000), walls: [] }))).toEqual([]);
  });

  it("is a band for walls round a rectangle, with the room inside it a hole", () => {
    const fp = groundFootprint(withStoreys(0, box("a", 0, 0, 4000, 3000)));
    expect(fp).toHaveLength(1);
    expect(fp[0]!).toHaveLength(2);
  });

  it("is one solid polygon once a room fills the walls", () => {
    const s = box("a", 0, 0, 4000, 3000);
    s.rooms = [room(0, 0, 4000, 3000)];
    const fp = groundFootprint(withStoreys(0, s));
    expect(fp).toHaveLength(1);
    expect(fp[0]!).toHaveLength(1);
  });

  it("joins storeys: separate buildings stay separate", () => {
    const lower = box("lower", 0, 0, 4000, 3000);
    expect(groundFootprint(withStoreys(0, lower, box("apart", 9000, 0, 11000, 2000)))).toHaveLength(2);
  });

  it("leaves a ground slab out: it is the ground, not the building", () => {
    const s = box("a", 0, 0, 4000, 3000);
    s.slabs = [
      {
        id: "slab-ground",
        outline: [pt(mm(-5000), mm(-5000)), pt(mm(9000), mm(-5000)), pt(mm(9000), mm(8000)), pt(mm(-5000), mm(8000))],
        thickness: mm(50),
        elevationOffset: mm(0),
        material: "ground",
      } as never,
    ];
    const xs = groundFootprint(withStoreys(0, s)).flatMap((p) => p.flatMap((r) => r.map((pt2) => pt2[0])));
    expect(Math.min(...xs)).toBeGreaterThan(-1000);
  });

  it("includes a slab below the ground level, whatever its material", () => {
    expect(multiArea(groundFootprint(withStoreys(0, slabStorey(-1000))) as Ring[][])).toBeCloseTo(2000 * 2000, 3);
    expect(multiArea(groundFootprint(withStoreys(0, slabStorey(-1000, "concrete"))) as Ring[][])).toBeCloseTo(
      2000 * 2000,
      3,
    );
  });

  it("leaves out a ground slab at or above the ground level", () => {
    expect(groundFootprint(withStoreys(0, slabStorey(0)))).toEqual([]);
    expect(groundFootprint(withStoreys(0, slabStorey(500)))).toEqual([]);
  });

  it("cuts a hole over a grass slab at the ground level, unlike the ground material", () => {
    // Grass is a modelled surface, not the ground itself: the derived ground is cut so the lawn shows.
    expect(multiArea(groundFootprint(withStoreys(0, slabStorey(0, "grass"))) as Ring[][])).toBeCloseTo(2000 * 2000, 3);
  });

  it("cuts a stair down into the ground, but not one standing at or above it", () => {
    // A stair in a storey below the ground stands in an open well: the ground must not roof it over.
    expect(multiArea(groundFootprint(withStoreys(0, stairStorey(-1000))) as Ring[][])).toBeCloseTo(2000 * 1000, 3);
    expect(groundFootprint(withStoreys(0, stairStorey(0)))).toEqual([]);
    expect(groundFootprint(withStoreys(-600, stairStorey(-600)))).toEqual([]);
  });

  it("measures a slab's top against the ground level, not zero", () => {
    // The same slab, one below, at and above a ground level of -600.
    expect(multiArea(groundFootprint(withStoreys(-600, slabStorey(-1000))) as Ring[][])).toBeCloseTo(2000 * 2000, 3);
    expect(groundFootprint(withStoreys(-600, slabStorey(-600)))).toEqual([]);
    expect(groundFootprint(withStoreys(-600, slabStorey(-200)))).toEqual([]);
  });
});

describe("groundSurface", () => {
  it("lies at the model's ground level", () => {
    expect(groundSurface(withStoreys(-600, box("a", 0, 0, 4000, 3000)))!.level).toBe(-600);
  });

  it("lies at 0 when the model omits a ground level", () => {
    expect(groundSurface(withStoreys(undefined, box("a", 0, 0, 4000, 3000)))!.level).toBe(0);
  });

  it("reaches the derived margin past the building's plan extent on every side", () => {
    const m = withStoreys(0, box("a", 0, 0, 6000, 3000));
    const margin = groundMargin(m);
    const g = groundSurface(m)!;
    expect(GROUND_MARGIN).toBe(5000);
    expect(margin).toBeGreaterThan(GROUND_MARGIN);
    expect([g.minX, g.maxX, g.minY, g.maxY]).toEqual([-margin, 6000 + margin, -margin, 3000 + margin]);
  });

  it("has a hole where the building stands, and its area plus the footprint's is the whole extent", () => {
    const s = box("a", 0, 0, 4000, 3000);
    s.rooms = [room(0, 0, 4000, 3000)];
    const m = withStoreys(0, s);
    const g = groundSurface(m)!;
    const whole = (g.maxX - g.minX) * (g.maxY - g.minY);
    expect(g.polygons).toHaveLength(1);
    expect(g.polygons[0]!).toHaveLength(2);
    expect(multiArea(g.polygons as Ring[][]) + multiArea(groundFootprint(m) as Ring[][])).toBeCloseTo(whole, 3);
    // No point of the building is in the ground, and a point in the margin is.
    expect(polygonClipping.intersection(g.polygons, groundFootprint(m))).toEqual([]);
    expect(
      polygonClipping.intersection(g.polygons, [
        [
          [
            [3000, 1000],
            [3100, 1000],
            [3100, 1100],
            [3000, 1100],
            [3000, 1000],
          ],
        ],
      ]),
    ).toEqual([]);
    expect(
      polygonClipping.intersection(g.polygons, [
        [
          [
            [-1500, 1000],
            [-1400, 1000],
            [-1400, 1100],
            [-1500, 1100],
            [-1500, 1000],
          ],
        ],
      ]),
    ).toHaveLength(1);
  });

  it("is a separate piece for a courtyard open to the sky, outside the building", () => {
    // A ring of rooms round a 2 m courtyard.
    const s = box("a", 0, 0, 8000, 8000);
    const solid = (x0: number, y0: number, x1: number, y1: number) => room(x0, y0, x1, y1);
    s.rooms = [
      solid(0, 0, 8000, 3000),
      solid(0, 5000, 8000, 8000),
      solid(0, 3000, 3000, 5000),
      solid(5000, 3000, 8000, 5000),
    ].map((r, i) => ({ ...r, id: `room-${i}` }));
    s.walls = []; // rooms alone, so the courtyard's walls do not fill it
    const g = groundSurface(withStoreys(0, s))!;
    // The margin, with the building cut out, and the courtyard on its own.
    expect(g.polygons).toHaveLength(2);
    const courtyard = g.polygons.find((p) => p.length === 1)!;
    expect(polygonArea(courtyard as Ring[])).toBeCloseTo(2000 * 2000, 3);
  });

  it("has a hole over a sunken slab", () => {
    const g = groundSurface(withStoreys(0, slabStorey(-1000)))!;
    const over: MultiPolygon = [
      [
        [
          [1000, 1000],
          [1100, 1000],
          [1100, 1100],
          [1000, 1100],
          [1000, 1000],
        ],
      ],
    ];
    expect(polygonClipping.intersection(g.polygons, over)).toEqual([]);
  });

  it("joins a sunken slab's hole to the building's", () => {
    // A solid building 4 m × 3 m, and a sunken slab 2 m × 2 m touching one side of it.
    const s = box("a", 0, 0, 4000, 3000);
    s.rooms = [room(0, 0, 4000, 3000)];
    const m = withStoreys(0, s, slabStorey(-1000, "concrete", -1000, 4000, 0));
    const g = groundSurface(m)!;
    // One hole, its outline following both the building and the slab: no sliver of ground between.
    expect(g.polygons).toHaveLength(1);
    expect(g.polygons[0]!).toHaveLength(2);
    const whole = (g.maxX - g.minX) * (g.maxY - g.minY);
    expect(multiArea(g.polygons as Ring[][]) + multiArea(groundFootprint(m) as Ring[][])).toBeCloseTo(whole, 3);
    // No ground between or over them: a point in the slab and one in the building are both cut out.
    for (const at of [
      [4500, 1000],
      [1000, 1000],
    ]) {
      const point: MultiPolygon = [
        [
          [
            [at[0]!, at[1]!],
            [at[0]! + 100, at[1]!],
            [at[0]! + 100, at[1]! + 100],
            [at[0]!, at[1]! + 100],
            [at[0]!, at[1]!],
          ],
        ],
      ];
      expect(polygonClipping.intersection(g.polygons, point)).toEqual([]);
    }
  });

  it("is null for a model with nothing to size it by", () => {
    expect(groundSurface(withStoreys(0, { ...box("a", 0, 0, 1, 1), walls: [] }))).toBeNull();
  });

  it("is a thin slab", () => {
    expect(GROUND_THICKNESS).toBeLessThanOrEqual(200);
  });
});

describe("the storey sweep and the ground", () => {
  // The sweep clips everything above its section plane, renderer-wide, so the ground is clipped
  // only where that plane lies below it. The plane always clears the lowest shown storey.
  it("never lies below the ground while the ground is at or below the lowest shown storey's top", () => {
    const m = withStoreys(
      -600,
      box("basement", 0, 0, 6000, 4000, -2550),
      box("ground", 0, 0, 6000, 4000, 0),
      box("first", 0, 0, 6000, 4000, 3050),
    );
    const ordered = storeysLowestFirst(m);
    const byId = new Map(ordered.map((s) => [s.id, s]));
    const units = sweepUnits(m);
    const level = groundSurface(m)!.level;
    expect(level).toBeLessThanOrEqual(storeyTopMm(ordered[0]!, byId));
    // Every selection the selector can make is a prefix of the storeys, lowest first.
    for (let n = 1; n <= ordered.length; n++) {
      const shown = new Set(ordered.slice(0, n).map((s) => s.id));
      const ids = targetUnits(m, (id) => shown.has(id), false);
      expect(sweepHeight(units, ids, 0) * 1000, `${n} storeys`).toBeGreaterThanOrEqual(level);
    }
  });
});

describe("the ground's margin", () => {
  it("covers the building's longest shadow at the sun's lowest elevation, plus the fade margin", () => {
    const m = withStoreys(0, box("a", 0, 0, 4000, 3000)); // 2400 mm walls
    expect(buildingTopMm(m)).toBe(2400);
    expect(groundMargin(m)).toBe(Math.ceil(2400 / Math.tan((20 * Math.PI) / 180)) + 2000);
  });

  it("measures the height above the ground level", () => {
    const m = withStoreys(-600, box("a", 0, 0, 4000, 3000));
    expect(groundMargin(m)).toBe(Math.ceil(3000 / Math.tan((20 * Math.PI) / 180)) + 2000);
  });

  it("never goes below the floor for a building with nothing above the ground", () => {
    const flat: Storey = {
      id: "storey-flat",
      name: "Flat",
      elevation: mm(0),
      walls: [],
      openings: [],
      rooms: [room(0, 0, 4000, 3000)],
      slabs: [],
    };
    expect(buildingTopMm(withStoreys(0, flat))).toBe(0);
    expect(groundMargin(withStoreys(0, flat))).toBe(GROUND_MARGIN);
  });

  it("counts a roof plane's ridge, which the section plane leaves out", () => {
    const roofed = box("a", 0, 0, 4000, 3000);
    roofed.roofs = [
      {
        id: "roof-a",
        planes: [
          {
            id: "plane-a",
            outline: [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
            eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
            eavesHeight: mm(2400),
            pitch: deg(35),
            thickness: mm(200),
          },
        ],
      },
    ];
    const m = withStoreys(0, roofed);
    expect(buildingTopMm(m)).toBeGreaterThan(2400);
    expect(groundMargin(m)).toBeGreaterThan(groundMargin(withStoreys(0, box("b", 0, 0, 4000, 3000))));
  });
});

describe("the ground's margin against the building's height", () => {
  const withWalls = (height: number) => {
    const s = box("a", 0, 0, 4000, 3000);
    s.walls = s.walls.map((w) => ({ ...w, height: mm(height) }));
    return s;
  };

  it("keeps the 5 m floor for a low building with walls above the ground", () => {
    // The floor covers heights up to about 1.09 m: above that the shadow needs more than 2 m.
    const m = withStoreys(0, withWalls(1000));
    expect(buildingTopMm(m)).toBe(1000);
    expect(groundMargin(m)).toBe(GROUND_MARGIN);
  });

  it("gives a 9 m building the 25 m its spec scenario promises", () => {
    const m = withStoreys(0, withWalls(9000));
    expect(buildingTopMm(m)).toBe(9000);
    expect(groundMargin(m)).toBeGreaterThanOrEqual(25000);
    expect(groundShadowReachMm(m)).toBe(Math.ceil(9000 / Math.tan((20 * Math.PI) / 180)));
  });

  it("never shrinks as the building grows", () => {
    const margins = [500, 1000, 2400, 5000, 9000].map((h) => groundMargin(withStoreys(0, withWalls(h))));
    for (let i = 1; i < margins.length; i++) expect(margins[i]!).toBeGreaterThanOrEqual(margins[i - 1]!);
  });

  it("counts a shed dormer's roof, which can stand above its host plane", () => {
    const plane = roofPlane(
      "plane-a",
      [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
      {
        eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
        eavesHeight: mm(2400),
        pitch: deg(45),
        thickness: mm(200),
      },
    );
    const d = dormer(
      "dormer-a",
      plane,
      { alongEaves: mm(500), upSlope: mm(500) },
      {
        width: mm(1500),
        depth: mm(1500),
        frontHeight: mm(2000),
        wallThickness: mm(100),
        roofThickness: mm(1800),
      },
      { kind: "shed", pitch: deg(30) },
      { width: mm(600), height: mm(600), sillHeight: mm(200) },
    );
    const s = box("a", 0, 0, 4000, 3000);
    s.roofs = [roof("roof-a", [plane])];
    s.dormers = [d];
    const m = withStoreys(0, s);
    const top = Math.max(planeTop(plane), dormerTop(d, plane));
    expect(dormerTop(d, plane)).toBeGreaterThan(planeTop(plane));
    expect(buildingTopMm(m)).toBeCloseTo(top, 6);
  });
});
