/**
 * The Trafalgar Road terrace (models/elmstead/context/trafalgar-road): a plain two-storey block with no doors or windows, its front wall 7.5 m
 * from Elmstead's end wall (owner), under a gabled roof whose ridge runs along the road.
 */
import { describe, expect, it } from "vitest";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreW } from "../models/elmstead/shared.js";
import terrace, {
  extDepth,
  extensionEnds,
  extensionWidth,
  houseWidth,
  runOn,
} from "../models/elmstead/context/trafalgar-road/index.js";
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

  it("has a two-storey flat-roofed extension half a house wide at the rear of each whole house", () => {
    expect(extensionWidth).toBe(houseWidth / 2);
    expect(extensionEnds.length).toBeGreaterThan(10);
    // None straddles the corner where the taper starts, and they stand a house apart.
    for (const xb of extensionEnds) expect(coreW > xb - extensionWidth && coreW < xb).toBe(false);
    expect(extensionEnds.slice(1).map((xb, i) => xb - extensionEnds[i]!)).toEqual(
      extensionEnds.slice(1).map(() => houseWidth),
    );
    const roofs = storey.slabs.filter((sl) => sl.id.startsWith("slab-trafalgar-ext-roof-"));
    expect(roofs).toHaveLength(extensionEnds.length);
    // The first one, on the flat part: half a house wide, 3 m deep, level with the rear wall, its roof just over the eaves.
    const first = roofs.find((sl) => sl.id === "slab-trafalgar-ext-roof-0")!;
    const xs = first.outline.map((q) => q.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(extensionWidth);
    const ys = first.outline.map((q) => q.y);
    expect(Math.max(...ys)).toBe(-15500);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(extDepth);
    expect(first.elevationOffset).toBe(5150);
    expect(wall("wall-trafalgar-ext-0-south").height).toBe(5000);
  });
});
