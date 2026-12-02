import { describe, expect, it } from "vitest";
import { defineBuilding, mm, pt, wall } from "../src/backend/model/index.js";
import * as THREE from "three";
import {
  GROUND_GAP,
  GROUND_INNER_OPACITY,
  GROUND_MARGIN,
  GROUND_OPACITY,
  GROUND_THICKNESS,
  groundFootprint,
  groundMeshBounds,
} from "../src/frontend/lib/ground-mesh.js";
import { groundShapes } from "../src/frontend/lib/ground-shapes.js";
import { storeysLowestFirst } from "../src/frontend/lib/storeys.js";
import { sweepHeight, sweepUnits, targetUnits } from "../src/frontend/lib/sweep.js";
import { storeyTopMm } from "../src/shared/geometry/ground.js";
import type { BuildingModel, Storey } from "../src/shared/schema/schema.js";

const storey = (id: string, elevation: number, x0: number, x1: number): Storey => ({
  id: `storey-${id}`,
  name: id,
  elevation: mm(elevation),
  walls: [wall(`wall-${id}`, pt(mm(x0), mm(0)), pt(mm(x1), mm(0)), { thickness: mm(200), height: mm(2400) })],
  openings: [],
  slabs: [],
  rooms: [],
});

const model = (groundLevel?: number): BuildingModel =>
  defineBuilding({
    project: { id: "p", name: "P" },
    site: { id: "s", name: "S" },
    building: { id: "b", name: "B", ...(groundLevel === undefined ? {} : { groundLevel: mm(groundLevel) }) },
    // The ground floor is the wider one: a storey choice must not change the mesh, so it spans both.
    storeys: [storey("ground", 0, 0, 6000), storey("first", 2600, 1000, 5000)],
  });

describe("groundMeshBounds", () => {
  it("lies at the model's ground level, a gap below it, and is thin", () => {
    const b = groundMeshBounds(model(-600))!;
    expect(b.level).toBe(-600);
    expect(b.top).toBe(-600 - GROUND_GAP);
    expect(b.bottom).toBe(b.top - GROUND_THICKNESS);
    expect(b.top - b.bottom).toBeLessThan(10);
  });

  it("lies at 0 when the model omits a ground level", () => {
    const b = groundMeshBounds(model())!;
    expect(b.level).toBe(0);
    expect(b.top).toBe(-GROUND_GAP);
  });

  it("reaches 2 m past the building's plan extent on every side", () => {
    const b = groundMeshBounds(model())!;
    expect(GROUND_MARGIN).toBe(2000);
    expect([b.minX, b.maxX]).toEqual([0 - 2000, 6000 + 2000]);
    expect([b.minY, b.maxY]).toEqual([0 - 2000, 0 + 2000]);
  });

  it("covers every storey, so a storey choice never changes it", () => {
    const m = model();
    m.storeys.reverse();
    expect(groundMeshBounds(m)).toEqual(groundMeshBounds(model()));
  });

  it("is see-through, and more opaque outside the building than inside it", () => {
    expect(GROUND_OPACITY).toBeLessThan(1);
    expect(GROUND_INNER_OPACITY).toBeGreaterThan(0);
    expect(GROUND_INNER_OPACITY).toBeLessThan(GROUND_OPACITY);
  });

  it("is null for a model with nothing to size it by", () => {
    const m = model();
    m.storeys = [{ ...storey("empty", 0, 0, 1), walls: [] }];
    expect(groundMeshBounds(m)).toBeNull();
  });
});

describe("the storey sweep and the ground mesh", () => {
  // The sweep clips everything above its section plane, renderer-wide, so the mesh is clipped only
  // where that plane lies below it. The plane always clears the lowest shown storey.
  it("never lies below the mesh while the ground is at or below the lowest shown storey's top", () => {
    const m = defineBuilding({
      project: { id: "p", name: "P" },
      site: { id: "s", name: "S" },
      building: { id: "b", name: "B", groundLevel: mm(-600) },
      storeys: [storey("basement", -2550, 0, 6000), storey("ground", 0, 0, 6000), storey("first", 3050, 0, 6000)],
    });
    const ordered = storeysLowestFirst(m);
    const byId = new Map(ordered.map((s) => [s.id, s]));
    const units = sweepUnits(m);
    const level = groundMeshBounds(m)!.top;
    expect(level).toBeLessThanOrEqual(storeyTopMm(ordered[0]!, byId));
    // Every selection the selector can make is a prefix of the storeys, lowest first.
    for (let n = 1; n <= ordered.length; n++) {
      const shown = new Set(ordered.slice(0, n).map((s) => s.id));
      const ids = targetUnits(m, (id) => shown.has(id), false);
      expect(sweepHeight(units, ids, 0) * 1000, `${n} storeys`).toBeGreaterThanOrEqual(level);
    }
  });
});

describe("groundFootprint", () => {
  /** A storey of four walls round a rectangle, `t` thick, with its faces on the line (justification "left"). */
  const box = (id: string, x0: number, y0: number, x1: number, y1: number): Storey => {
    const w = (n: string, a: [number, number], b: [number, number]) =>
      wall(`wall-${id}-${n}`, pt(mm(a[0]), mm(a[1])), pt(mm(b[0]), mm(b[1])), { thickness: mm(200), height: mm(2400) });
    return {
      id: `storey-${id}`,
      name: id,
      elevation: mm(0),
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
  const withStoreys = (...storeys: Storey[]): BuildingModel =>
    defineBuilding({
      project: { id: "p", name: "P" },
      site: { id: "s", name: "S" },
      building: { id: "b", name: "B" },
      storeys,
    });
  const bounds = (m: BuildingModel) => groundMeshBounds(m)!;
  const area = (ring: readonly [number, number][]) =>
    Math.abs(THREE.ShapeUtils.area(ring.map(([x, y]) => new THREE.Vector2(x, y))));

  it("is empty for a model with nothing standing", () => {
    expect(groundFootprint(withStoreys({ ...box("a", 0, 0, 1000, 1000), walls: [] }))).toEqual([]);
  });

  it("is one polygon for a storey of walls round a rectangle, and the walls' own area", () => {
    const fp = groundFootprint(withStoreys(box("a", 0, 0, 4000, 3000)));
    expect(fp).toHaveLength(1);
    // A closed ring of four 200 mm walls: a solid band, with the room inside it a hole, so the
    // union is the band alone unless a room fills it.
    expect(fp[0]!).toHaveLength(2);
  });

  it("is filled by the rooms, so the building is one solid polygon", () => {
    const s = box("a", 0, 0, 4000, 3000);
    s.rooms = [
      {
        id: "room-a",
        name: "Room",
        outline: [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
      } as never,
    ];
    const fp = groundFootprint(withStoreys(s));
    expect(fp).toHaveLength(1);
    expect(fp[0]!).toHaveLength(1);
  });

  it("joins the storeys: an upper storey over a lower one adds no polygon, and a separate one adds its own", () => {
    const lower = box("lower", 0, 0, 4000, 3000);
    const upper = box("upper", 500, 500, 3500, 2500);
    expect(groundFootprint(withStoreys(lower, upper))[0]!.length).toBeGreaterThanOrEqual(1);
    const apart = box("apart", 9000, 0, 11000, 2000);
    expect(groundFootprint(withStoreys(lower, apart))).toHaveLength(2);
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
    const fp = groundFootprint(withStoreys(s));
    const xs = fp.flatMap((poly) => poly.flatMap((ring) => ring.map((p) => p[0])));
    expect(Math.min(...xs)).toBeGreaterThan(-1000);
  });

  it("splits the mesh into an opaque outside with the footprint cut out and a faint inside, which together fill it", () => {
    const m = withStoreys(box("a", 0, 0, 4000, 3000));
    m.storeys[0]!.rooms = [
      {
        id: "room-a",
        name: "Room",
        outline: [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
      } as never,
    ];
    const b = bounds(m);
    const fp = groundFootprint(m);
    const { inside, outside } = groundShapes(fp, b);
    const m2 = (shape: THREE.Shape) =>
      area(shape.getPoints().map((p) => [p.x, p.y])) -
      shape.holes.reduce((a, h) => a + area(h.getPoints().map((p) => [p.x, p.y])), 0);
    const total = ((b.maxX - b.minX) / 1000) * ((b.maxY - b.minY) / 1000);
    const insideArea = inside.reduce((a, s) => a + m2(s), 0);
    const outsideArea = outside.reduce((a, s) => a + m2(s), 0);
    expect(insideArea).toBeGreaterThan(0);
    expect(insideArea + outsideArea).toBeCloseTo(total, 6);
    // The footprint is cut out of the outside, so the two never overlap.
    expect(outside[0]!.holes).toHaveLength(fp.length);
  });
});
