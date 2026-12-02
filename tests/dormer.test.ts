import { describe, expect, it } from "vitest";
import { deg, mm, pt, roofPlane, type Dormer } from "../src/backend/model/index.js";
import {
  dormerBackWall,
  dormerCheeks,
  dormerFrontWall,
  dormerHeights,
  dormerOpeningRect,
  dormerPartIds,
  dormerPartVolumes,
  dormerRoof,
  dormerTop,
  dormerVolume,
} from "../src/shared/geometry/dormer.js";

const plane = roofPlane(
  "roof-plane-front",
  [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(6000)), pt(mm(0), mm(6000))],
  {
    eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
    eavesHeight: mm(0),
    pitch: deg(45),
    thickness: mm(200),
  },
);

const base = {
  id: "dormer-a",
  roofPlaneId: plane.id,
  offsetAlongEaves: mm(1000),
  offsetUpSlope: mm(1000),
  width: mm(1500),
  depth: mm(1500),
  frontHeight: mm(1000),
  wallThickness: mm(100),
  roofThickness: mm(150),
  window: { width: mm(900), height: mm(1000), sillHeight: mm(300) },
} satisfies Omit<Dormer, "roof">;

const shed: Dormer = { ...base, roof: { kind: "shed", pitch: deg(15) } };
const gabled: Dormer = { ...base, roof: { kind: "gabled", pitch: deg(40) } };

const p = (Math.PI * 45) / 180;
const q15 = (Math.PI * 15) / 180;
const q40 = (Math.PI * 40) / 180;
const S = 1500 * Math.cos(p);
const h0 = 1000 * Math.sin(p) + 200 * Math.cos(p);
const hEave = h0 + 1000;
const hBack = hEave + S * Math.tan(q15);
const hRidge = hEave + 750 * Math.tan(q40);
const hHostBack = 2500 * Math.sin(p) + 200 * Math.cos(p);

describe("dormer geometry", () => {
  it("places the opening in the plane's frame", () => {
    expect(dormerOpeningRect(shed)).toEqual({ x0: 1000, x1: 2500, y0: 1000, y1: 2500 });
  });

  it("derives the front, eave, back, ridge and host-back heights", () => {
    expect(dormerHeights(shed, plane)).toMatchObject({
      h0,
      hEave,
      hBack,
      hHostBack,
    });
    expect(dormerHeights(gabled, plane)).toMatchObject({ h0, hEave, hRidge, hHostBack });
  });

  it("computes the top at the roof slab's top surface", () => {
    expect(dormerTop(shed, plane)).toBeCloseTo(hBack + 150 / Math.cos(q15), 6);
    expect(dormerTop(gabled, plane)).toBeCloseTo(hRidge + 150 / Math.cos(q40), 6);
  });

  it("names every derived part from the dormer id", () => {
    expect(dormerPartIds(shed)).toEqual({
      front: "dormer-a#front",
      cheekStart: "dormer-a#cheek-start",
      cheekEnd: "dormer-a#cheek-end",
      back: "dormer-a#back",
      roof: "dormer-a#roof",
      window: "dormer-a#window",
    });
  });

  it("builds a shed front wall from the floor and a gabled one with its gable", () => {
    const wall = dormerFrontWall(shed, plane);
    expect(wall.origin.z).toBeCloseTo(h0, 6);
    expect(wall.x).toEqual({ x: 0, y: 1, z: 0 });
    expect(wall.y).toEqual({ x: 0, y: 0, z: 1 });
    expect(wall.z).toEqual({ x: 1, y: 0, z: 0 });
    expect(wall.outline).toEqual([
      { x: 0, y: -h0 },
      { x: 1500, y: -h0 },
      { x: 1500, y: 1000 },
      { x: 0, y: 1000 },
    ]);
    expect(wall.depth).toBe(100);

    const gable = dormerFrontWall(gabled, plane);
    expect(gable.outline).toEqual([
      { x: 0, y: -h0 },
      { x: 1500, y: -h0 },
      { x: 1500, y: 1000 },
      { x: 750, y: 1000 + 750 * Math.tan(q40) },
      { x: 0, y: 1000 },
    ]);
  });

  it("builds both cheeks with their bottoms on the host roof and their tops on the dormer roof", () => {
    const [start, end] = dormerCheeks(shed, plane);
    expect(start.depth).toBe(100);
    expect(start.origin).toBeDefined();
    expect(end.origin).toBeDefined();
    const s0 = 100;
    const s1 = S - 100;
    const bottom0 = s0 * Math.tan(p);
    const top0 = 1000 + s0 * Math.tan(q15);
    const bottom1 = s1 * Math.tan(p);
    const top1 = 1000 + s1 * Math.tan(q15);
    expect(start.outline[0]).toEqual({ x: s0, y: bottom0 });
    expect(start.outline[1]).toEqual({ x: s1, y: bottom1 });
    expect(start.outline[2]).toEqual({ x: s1, y: top1 });
    expect(start.outline[3]).toEqual({ x: s0, y: top0 });
  });

  it("puts both cheeks on the same base, so the back cheek is not lifted by the host top", () => {
    const [start, end] = dormerCheeks(shed, plane);
    expect(end.origin.z).toBeCloseTo(h0, 6);
    expect(end.origin.z).toBeCloseTo(start.origin.z, 6);
    // The end cheek's x runs from the back, so its x = S - 100 is the start cheek's x = 100.
    const ysAt = (solid: { outline: { x: number; y: number }[] }, x: number) =>
      solid.outline
        .filter((p) => Math.abs(p.x - x) < 1e-6)
        .map((p) => p.y)
        .sort((a, b) => a - b);
    const [endBottom, endTop] = ysAt(end, S - 100) as [number, number];
    const [startBottom, startTop] = ysAt(start, 100) as [number, number];
    expect(endBottom).toBeCloseTo(startBottom, 6);
    expect(endTop).toBeCloseTo(startTop, 6);
  });

  it("stands the back wall on the host roof, with the shed or gable top", () => {
    expect(dormerBackWall(shed, plane).outline).toEqual([
      { x: 0, y: 0 },
      { x: 1500, y: 0 },
      { x: 1500, y: hBack - hHostBack },
      { x: 0, y: hBack - hHostBack },
    ]);
    expect(dormerBackWall(gabled, plane).outline).toEqual([
      { x: 0, y: 0 },
      { x: 1500, y: 0 },
      { x: 1500, y: hEave - hHostBack },
      { x: 750, y: hRidge - hHostBack },
      { x: 0, y: hEave - hHostBack },
    ]);
  });

  it("builds the shed roof as a cross-section across the width", () => {
    const roof = dormerRoof(shed, plane);
    expect(roof.x).toEqual({ x: 1, y: 0, z: 0 });
    expect(roof.y).toEqual({ x: 0, y: 0, z: 1 });
    expect(roof.z).toEqual({ x: 0, y: -1, z: 0 });
    expect(roof.depth).toBe(1500);
    expect(roof.outline[0]).toEqual({ x: 0, y: 1000 });
    expect(roof.outline[1]).toEqual({ x: S, y: hBack - h0 });
  });

  it("builds the gabled roof across the width and extrudes it up the slope", () => {
    const roof = dormerRoof(gabled, plane);
    expect(roof.depth).toBeCloseTo(S, 6);
    expect(roof.outline).toEqual([
      { x: 0, y: 1000 },
      { x: 750, y: 1000 + 750 * Math.tan(q40) },
      { x: 1500, y: 1000 },
      { x: 1500, y: 1000 + 150 / Math.cos(q40) },
      { x: 750, y: 1000 + 750 * Math.tan(q40) + 150 / Math.cos(q40) },
      { x: 0, y: 1000 + 150 / Math.cos(q40) },
    ]);
  });

  it("computes each part's volume and their sum", () => {
    const parts = dormerPartVolumes(shed, plane);
    const frontArea = 1500 * hEave - 900 * 1000;
    const backArea = 1500 * (hBack - hHostBack);
    const cheekArea =
      ((S - 200) * (1000 + 100 * (Math.tan(q15) - Math.tan(p)) + 1000 + (S - 100) * (Math.tan(q15) - Math.tan(p)))) / 2;
    const roofArea = (S * 150) / Math.cos(q15);
    expect(parts.front).toBeCloseTo(frontArea * 100, 6);
    expect(parts.back).toBeCloseTo(backArea * 100, 6);
    expect(parts.cheeks[0]).toBeCloseTo(cheekArea * 100, 6);
    expect(parts.cheeks[1]).toBeCloseTo(cheekArea * 100, 6);
    expect(parts.roof).toBeCloseTo(roofArea * 1500, 6);
    expect(parts.window).toBeCloseTo(900 * 1000 * 50, 6);
    expect(dormerVolume(shed, plane)).toBeCloseTo(
      parts.front + parts.back + parts.cheeks[0] + parts.cheeks[1] + parts.roof + parts.window,
      6,
    );
  });
});
