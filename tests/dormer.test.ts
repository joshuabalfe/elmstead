import { describe, expect, it } from "vitest";
import { deg, mm, pt, roofPlane, type Dormer } from "../src/backend/model/index.js";
import {
  dormerCheeks,
  dormerFrontWall,
  dormerHeights,
  dormerOpeningRect,
  dormerPartIds,
  dormerPartVolumes,
  dormerRoof,
  dormerTop,
  dormerVolume,
  dormerWallTop,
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

  it("computes the wall top without the roof slab", () => {
    expect(dormerWallTop(shed, plane)).toBeCloseTo(hBack, 6);
    expect(dormerWallTop(gabled, plane)).toBeCloseTo(hRidge, 6);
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
    const s1 = S;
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

  it("builds the shed roof as a cross-section across the width", () => {
    const [roof] = dormerRoof(shed, plane);
    if (!roof) throw new Error("no roof");
    expect(roof.x).toEqual({ x: 1, y: 0, z: 0 });
    expect(roof.y).toEqual({ x: 0, y: 0, z: 1 });
    expect(roof.z).toEqual({ x: 0, y: -1, z: 0 });
    expect(roof.depth).toBe(1500);
    expect(roof.outline[0]).toEqual({ x: 0, y: 1000 });
    expect(roof.outline[1]).toEqual({ x: S, y: hBack - h0 });
  });

  it("runs each gabled roof side back until its top surface meets the host's, so the ridge meets the roof", () => {
    const sides = dormerRoof(gabled, plane);
    expect(sides.map((r) => r.id)).toEqual(["dormer-a#roof-start", "dormer-a#roof-end"]);
    // A profile point in the storey, at the bottom of the extrusion (0) or the top (1).
    const at = (r: (typeof sides)[number], i: number, top: 0 | 1) => {
      const o = r.outline[i]!;
      const dir = r.direction ?? { x: 0, y: 0, z: 1 };
      const k = top * r.depth;
      const along = (a: "x" | "y" | "z") =>
        r.origin[a] + (o.x + k * dir.x) * r.x[a] + (o.y + k * dir.y) * r.y[a] + k * dir.z * r.z[a];
      return { x: along("x"), y: along("y"), z: along("z") };
    };
    const hostTop = (x: number) => x * Math.tan(p) + 200 / Math.cos(p);
    const front = 1000 * Math.cos(p) - 200 * Math.sin(p); // the front face, in plan
    for (const r of sides) {
      expect(r.direction).toEqual({ x: 0, y: Math.sin(q40), z: Math.cos(q40) });
      expect(r.depth).toBeCloseTo(150 / Math.cos(q40), 6);
      // Front edge on the front face, the eave at the eave height, the ridge at the ridge.
      expect(at(r, 0, 0).x).toBeCloseTo(front, 6);
      expect(at(r, 0, 0).z).toBeCloseTo(hEave, 6);
      expect(at(r, 3, 0).z).toBeCloseTo(hRidge, 6);
      expect(at(r, 3, 0).y).toBeCloseTo(6000 - 1000 - 750, 6);
      // The back edge's top surface lies on the host's top surface, at the eave and at the ridge.
      for (const i of [1, 2]) expect(at(r, i, 1).z, `${r.id} ${i}`).toBeCloseTo(hostTop(at(r, i, 1).x), 6);
      // Straight up from the eave, so the eave's edge is vertical.
      expect(at(r, 0, 1).x).toBeCloseTo(at(r, 0, 0).x, 6);
      expect(at(r, 0, 1).y).toBeCloseTo(at(r, 0, 0).y, 6);
    }
    // The two sides share their ridge edge, so they meet with no gap.
    const [a, b] = sides as [(typeof sides)[number], (typeof sides)[number]];
    for (const top of [0, 1] as const)
      for (const [i, j] of [
        [2, 2],
        [3, 3],
      ])
        for (const axis of ["x", "y", "z"] as const) expect(at(a, i!, top)[axis]).toBeCloseTo(at(b, j!, top)[axis], 6);
  });

  it("computes each part's volume and their sum", () => {
    const parts = dormerPartVolumes(shed, plane);
    const frontArea = 1500 * hEave - 900 * 1000;
    const cheekArea =
      ((S - 100) * (1000 + 100 * (Math.tan(q15) - Math.tan(p)) + 1000 + S * (Math.tan(q15) - Math.tan(p)))) / 2;
    const roofArea = (S * 150) / Math.cos(q15);
    expect(parts.front).toBeCloseTo(frontArea * 100, 6);
    expect(parts.cheeks[0]).toBeCloseTo(cheekArea * 100, 6);
    expect(parts.cheeks[1]).toBeCloseTo(cheekArea * 100, 6);
    expect(parts.roof).toBeCloseTo(roofArea * 1500, 6);
    // A 50 mm default frame (one 800 × 900 pane and 70 mm frame boxes) plus the external sill
    // board: 1000 wide (a horn each side), 80 across the wall, 30 thick.
    const framed = 800 * 900 * 50 + (900 * 1000 - 800 * 900) * 70;
    expect(parts.window).toBeCloseTo(framed + 1000 * 80 * 30, 6);
    const bare = structuredClone(shed);
    bare.window.externalSill = false;
    expect(dormerPartVolumes(bare, plane).window).toBeCloseTo(framed, 6);
    const gable = dormerPartVolumes(gabled, plane);
    const top = 1000 + 150 / Math.cos(q40);
    const meet = (top / Math.tan(p) + (top + 750 * Math.tan(q40)) / Math.tan(p)) / 2;
    expect(gable.roof).toBeCloseTo(1500 * meet * (150 / Math.cos(q40)), 6);
    expect(dormerVolume(shed, plane)).toBeCloseTo(
      parts.front + parts.cheeks[0] + parts.cheeks[1] + parts.roof + parts.window,
      6,
    );
  });
});
