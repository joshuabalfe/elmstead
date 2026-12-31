/**
 * The terrace across Culver Park from its houses (models/elmstead/context/culver-opposite.ts, in two runs: culver-opposite and culver-opposite-far): plain two-storey
 * houses with no doors, windows or bays (owner), facing Culver Park's, under a gabled roof whose ridge runs along the street, fading out at the far end.
 */
import { describe, expect, it } from "vitest";
import far from "../models/elmstead/context/culver-opposite-far/index.js";
import middle from "../models/elmstead/context/culver-opposite/index.js";
import {
  far as farRun,
  endLine,
  extDepth,
  extEaves,
  extWidth,
  frontY,
  gatePierLength,
  gateWidth,
  houseWidth,
  gardenDepthAt,
  gardenWallHeight,
  houseX,
  houses,
  middle as middleRun,
  rearY,
  roadWidth,
  runOn,
  startX,
} from "../models/elmstead/context/culver-opposite.js";
import { backKerbX, terraceEndY } from "../models/elmstead/context/street-pavement.js";

import elmsteadSource from "../models/elmstead/index.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const runs = [
  { name: "culver-opposite", model: parse(middle) },
  { name: "culver-opposite-far", model: parse(far) },
];
const storeyOf = (m: ReturnType<typeof parse>) => m.storeys[0]!;
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("the terrace across Culver Park", () => {
  const ctx = (name: string) => (parse(elmsteadSource).context ?? []).find((c) => c.model === name)!;

  it("is two runs in Culver Park's group, turned a quarter turn, the far one fading out along the street", () => {
    expect(ctx("culver-opposite")).toMatchObject({ at: { x: 0, y: 0 }, rotation: 90, group: "Culver Park" });
    expect(ctx("culver-opposite").fade).toBeUndefined();
    const f = ctx("culver-opposite-far");
    expect(f).toMatchObject({ at: { x: 0, y: 0 }, rotation: 90, group: "Culver Park" });
    expect([f.fade!.from.y, f.fade!.to.y]).toEqual([farRun.from, farRun.to]);
    // The fade is measured along the line down the middle of the block: plan x is minus the run's own y.
    expect(f.fade!.from.x).toBe(-(frontY + rearY) / 2);
  });

  it("starts at Culver Park's No 1 end wall, covers Nos 1 to 5, and the far run carries it on four houses", () => {
    expect(middleRun.from).toBe(startX);
    expect(middleRun.to).toBeGreaterThanOrEqual(Number(terraceEndY));
    expect(middleRun.to - middleRun.from).toBe(houses * houseWidth);
    expect(farRun.from).toBe(middleRun.to);
    expect(farRun.to - farRun.from).toBe(runOn);
  });

  it("faces Culver Park across the road: its front wall is a road's width and a pavement from the far kerb, its rear 8 m behind", () => {
    expect(-frontY).toBe(Number(backKerbX) + roadWidth + 800);
    expect(frontY - rearY).toBe(8000);
  });

  it("has no doors, windows or other openings", () => {
    for (const { model } of runs) {
      const s = storeyOf(model);
      expect(s.openings).toEqual([]);
      expect(model.components?.doors).toEqual([]);
      expect(model.components?.windows).toEqual([]);
    }
  });

  it("has a roof for each house, a wall at the terrace's start and a unique id on everything", () => {
    const m = storeyOf(runs[0]!.model);
    expect((m.roofs ?? []).filter((r) => !r.id.includes("-ext-"))).toHaveLength(houses);
    expect(ids(m.walls)).toContain("wall-culver-opposite-end-start");
    const f = storeyOf(runs[1]!.model);
    expect(ids(f.walls)).toContain("wall-culver-opposite-far-end-far");
    expect(ids(f.walls)).not.toContain("wall-culver-opposite-far-end-start");
    for (const s of [m, f]) {
      const all = [...ids(s.walls), ...ids(s.roofs ?? []), ...ids(s.slabs)];
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it("builds each party boundary once, at the join between the runs", () => {
    const m = storeyOf(runs[0]!.model);
    const f = storeyOf(runs[1]!.model);
    expect(m.walls.some((w) => w.id === `wall-culver-opposite-party-${houses}`)).toBe(false);
    expect(f.walls.some((w) => w.id === `wall-culver-opposite-far-party-${houses}`)).toBe(true);
  });

  it("has a pavement along the front and a garden behind each house", () => {
    const m = storeyOf(runs[0]!.model);
    const pavement = m.slabs.find((s) => s.id === "slab-culver-opposite-pavement")!;
    expect(Math.max(...pavement.outline.map((p) => p.y))).toBe(frontY + 800);
    expect(m.slabs.filter((s) => s.id.startsWith("slab-culver-opposite-garden-"))).toHaveLength(houses);
  });

  it("has angled gardens: 17 m behind the first house, 10 m behind the fifth, 8 m behind the eighth, level beyond", () => {
    const m = storeyOf(runs[0]!.model);
    const lawn = (i: number) => m.slabs.find((s) => s.id === `slab-culver-opposite-garden-${i}`)!;
    const minY = (i: number) => Math.min(...lawn(i).outline.map((p) => p.y));
    expect(rearY - minY(0)).toBe(17000);
    expect(rearY - minY(4)).toBe(gardenDepthAt(houseX(4)));
    expect(gardenDepthAt(houseX(0))).toBe(17000);
    expect(gardenDepthAt(houseX(4))).toBe(10000);
    expect(gardenDepthAt(houseX(7))).toBe(8000);
    expect(gardenDepthAt(houseX(10))).toBe(8000);
  });

  it("is cut by the garden's boundary carried on, so Trafalgar Road keeps its width: the first house is as wide as the rest in front and narrower behind", () => {
    const m = storeyOf(runs[0]!.model);
    const end = m.walls.find((w) => w.id === "wall-culver-opposite-end-start")!;
    // The end wall's line is on the boundary at both ends, and the Trafalgar terrace's front, 7.5 m from the boundary, is parallel to it.
    for (const pt of [end.start, end.end]) expect(Math.abs(pt.x - endLine(pt.y))).toBeLessThanOrEqual(20);
    expect(endLine(rearY)).toBeGreaterThan(endLine(frontY));
    expect(end.end.x).toBeGreaterThan(end.start.x);
    expect(startX).toBe(Math.round(endLine(frontY)));
  });

  it("wraps the pavement round the first end wall, 800 mm wide, and on along the first garden", () => {
    const pavement = storeyOf(runs[0]!.model).slabs.find((s) => s.id === "slab-culver-opposite-pavement")!;
    expect(Math.min(...pavement.outline.map((p) => p.x))).toBeLessThan(endLine(rearY) - 700);
    expect(Math.min(...pavement.outline.map((p) => p.y))).toBe(rearY - 17000);
    const far = storeyOf(runs[1]!.model).slabs.find((s) => s.id === "slab-culver-opposite-far-pavement")!;
    expect(far.outline).toHaveLength(4);
  });

  it("gives each house a gabled extension, two thirds of its width and 6 m deep, against its west party wall", () => {
    expect(extWidth).toBe((houseWidth * 2) / 3);
    expect(extDepth).toBe(6000);
    const m = storeyOf(runs[0]!.model);
    const exts = (m.roofs ?? []).filter((r) => r.id.startsWith("roof-culver-opposite-ext-"));
    expect(exts).toHaveLength(houses);
    for (const r of exts) expect(r.planes).toHaveLength(2);
    // Its side walls stand from the rear wall's outer face to the back wall's inner face, so there is no slit at the rear wall.
    const walls = m.walls.filter((w) => /^wall-culver-opposite-ext-0/.test(w.id));
    expect(walls).toHaveLength(3);
    expect(Math.max(...walls.flatMap((w) => [w.start.y, w.end.y]))).toBe(rearY);
    // Its ridge stands no higher than the main roof's eaves.
    expect(extEaves + Math.tan((35 * Math.PI) / 180) * (extWidth / 2)).toBeLessThanOrEqual(5000.5);
  });

  it("walls in the gardens: a rear wall behind every garden on the angled boundary, and a side wall, with a gate gap, along the end garden", () => {
    for (const [i, { model }] of runs.entries()) {
      const walls = storeyOf(model).walls;
      expect(walls.filter((w) => w.id.includes("-garden-rear-"))).toHaveLength(i === 0 ? houses : 4);
    }
    const m = storeyOf(runs[0]!.model);
    const rear0 = m.walls.find((w) => w.id === "wall-culver-opposite-garden-rear-0")!;
    // They are 2.2 m high (owner).
    expect(gardenWallHeight).toBe(2200);
    for (const w of m.walls.filter((w) => /garden-(rear|side)-/.test(w.id))) expect(w.height).toBe(2200);
    expect(rearY - rear0.start.y).toBe(17000);
    const pier = m.walls.find((w) => w.id === "wall-culver-opposite-garden-side-pier")!;
    const long = m.walls.find((w) => w.id === "wall-culver-opposite-garden-side-long")!;
    // A gate gap 3.5 m wide in the side wall, close to the rear: the long wall from behind the extension, the gap, then a short pier at the rear corner.
    expect(long.start.y).toBe(rearY - extDepth);
    expect(long.end.y - pier.start.y).toBe(gateWidth);
    expect(pier.start.y - pier.end.y).toBe(gatePierLength);
    expect(pier.end.y).toBe(rear0.start.y);
    expect(storeyOf(runs[1]!.model).walls.some((w) => w.id.includes("-garden-side-"))).toBe(false);
  });
});
