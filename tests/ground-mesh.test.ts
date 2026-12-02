import { describe, expect, it } from "vitest";
import { defineBuilding, mm, pt, wall } from "../src/backend/model/index.js";
import {
  GROUND_GAP,
  GROUND_MARGIN,
  GROUND_OPACITY,
  GROUND_THICKNESS,
  groundMeshBounds,
} from "../src/frontend/lib/ground-mesh.js";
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

  it("is see-through", () => {
    expect(GROUND_OPACITY).toBeGreaterThan(0);
    expect(GROUND_OPACITY).toBeLessThan(1);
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
