/**
 * The Trafalgar Road terrace (models/elmstead/context/trafalgar-road): a plain two-storey block with no doors or windows, its front wall 7.5 m
 * from Elmstead's end wall (owner), under a gabled roof whose ridge runs along the road.
 */
import { describe, expect, it } from "vitest";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreW } from "../models/elmstead/shared.js";
import terrace, { extDepth, extensions, houseWidth, runOn } from "../models/elmstead/context/trafalgar-road/index.js";
import elmsteadSource from "../models/elmstead/index.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const model = parse(terrace);
const storey = model.storeys[0]!;
const x1 = gardenOuterX + 25500 + runOn;

describe("the Trafalgar Road terrace", () => {
  it("is placed at Elmstead's origin", () => {
    const ref = (parse(elmsteadSource).context ?? []).find((c) => c.model === "trafalgar-road");
    expect(ref).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
  });

  it("has no doors or windows", () => {
    expect(storey.openings).toEqual([]);
    expect(model.components?.doors).toEqual([]);
    expect(model.components?.windows).toEqual([]);
  });

  const wall = (id: string) => storey.walls.find((w) => w.id === id)!;

  it("has its front wall's outer face 7.5 m from Elmstead's end wall (owner), level with it", () => {
    // The walls' lines are their outer faces (see `box` in back-street.ts).
    const front = wall("wall-trafalgar-near-north");
    expect([front.start.y, front.end.y]).toEqual([-7500, -7500]);
  });

  it("follows the taper of the garden past the end wall, keeping its 8 m depth", () => {
    const shift = Math.round(((x1 - coreW) * gardenTaper) / (gardenOuterX - coreW));
    expect(shift).toBeGreaterThan(0);
    const front = wall("wall-trafalgar-north");
    const rear = wall("wall-trafalgar-south");
    expect(front.start).toMatchObject({ x: x1, y: -7500 + shift });
    expect(front.end).toMatchObject({ x: coreW, y: -7500 });
    expect(rear.start).toMatchObject({ x: coreW, y: -15500 });
    expect(rear.end).toMatchObject({ x: x1, y: -15500 + shift });
  });

  it("is two storeys under a gabled roof, in two blocks that meet at the end wall's far corner", () => {
    expect(wall("wall-trafalgar-near-north").height).toBe(5000);
    expect(wall("wall-trafalgar-north").height).toBe(5000);
    expect((storey.roofs ?? []).map((r) => r.planes.length)).toEqual([2, 2]);
  });

  it("has an 800 mm pavement along its front, bending with it", () => {
    const paving = storey.slabs.find((sl) => sl.id === "slab-trafalgar-pavement")!;
    expect(paving.material).toBe("paving");
    const ys = (x: number) => paving.outline.filter((q) => q.x === x).map((q) => q.y);
    expect(ys(-runOn)).toEqual([-7500, -6700]);
    expect(ys(coreW)).toEqual([-7500, -6700]);
    const shift = Math.round(((x1 - coreW) * gardenTaper) / (gardenOuterX - coreW));
    expect(ys(x1)).toEqual([-7500 + shift, -6700 + shift]);
  });

  it("alternates the extensions: full-width two-storey, full-width single-storey, three-quarter-width two-storey", () => {
    expect(extensions.length).toBeGreaterThan(10);
    // None straddles the corner where the taper starts.
    for (const { xa, xb } of extensions) expect(coreW > xa && coreW < xb).toBe(false);
    extensions.forEach((e, i) => {
      const kind = [
        { width: houseWidth, height: 5000 },
        { width: houseWidth, height: 2600 },
        { width: (houseWidth * 3) / 4, height: 5000 },
      ][i % 3]!;
      expect({ width: e.xb - e.xa, height: e.height }).toEqual(kind);
      // Each ends on a house boundary, its east party wall.
      expect(Math.abs((e.xb - coreW) % houseWidth)).toBe(0);
    });
    const roofs = storey.slabs.filter((sl) => sl.id.startsWith("slab-trafalgar-ext-roof-"));
    expect(roofs).toHaveLength(extensions.length);
    // Each roof is just over its walls' eaves.
    expect(roofs.map((r) => r.elevationOffset)).toEqual(extensions.map((e) => e.height + 150));
    // The first, on the flat part: 3 m deep, level with the rear wall.
    const first = roofs[0]!;
    const ys = first.outline.map((q) => q.y);
    expect(Math.max(...ys)).toBe(-15500);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(extDepth);
    expect(wall("wall-trafalgar-ext-1-south").height).toBe(2600);
    expect(wall("wall-trafalgar-ext-2-south").height).toBe(5000);
  });
});
