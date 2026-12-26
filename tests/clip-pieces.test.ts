/** convexPieces and insidePlanes: a part's region as triangles and the planes that keep what is inside. */
import { describe, expect, it } from "vitest";
import { convexPieces, insidePlanes, type PlanPoint, type Triangle } from "../src/frontend/lib/clip-pieces.js";
import type { Region } from "../src/shared/diff/parts.js";

const pts = (...xy: [number, number][]) => xy.map(([x, y]) => ({ x, y }) as PlanPoint);
const area = (t: Triangle) =>
  Math.abs((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[2].x - t[0].x) * (t[1].y - t[0].y)) / 2;
const inside = (t: Triangle, p: PlanPoint) =>
  insidePlanes(t).every((pl) => pl.nx * (p.x / 1000) + pl.nz * (-p.y / 1000) + pl.c >= -1e-9);

describe("convexPieces", () => {
  it("cuts a notched outline into triangles that cover exactly its area", () => {
    const outer = pts(
      [0, 0],
      [4000, 0],
      [4000, 2000],
      [3000, 2000],
      [3000, 4000],
      [4000, 4000],
      [4000, 6000],
      [0, 6000],
    );
    const triangles = convexPieces([outer] as Region);
    expect(triangles.reduce((s, t) => s + area(t), 0)).toBeCloseTo(4000 * 6000 - 1000 * 2000, 0);
  });

  it("leaves a hole out", () => {
    const outer = pts([0, 0], [4000, 0], [4000, 4000], [0, 4000]);
    const hole = pts([1000, 1000], [1000, 3000], [3000, 3000], [3000, 1000]);
    const triangles = convexPieces([outer, hole] as Region);
    expect(triangles.reduce((s, t) => s + area(t), 0)).toBeCloseTo(16e6 - 4e6, 0);
  });

  it("orients every triangle counter-clockwise", () => {
    const clockwise = pts([0, 0], [0, 1000], [1000, 1000], [1000, 0]);
    for (const t of convexPieces([clockwise] as Region)) {
      expect((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[2].x - t[0].x) * (t[1].y - t[0].y)).toBeGreaterThan(0);
    }
  });
});

describe("insidePlanes", () => {
  const t: Triangle = [
    { x: 1000, y: 2000 },
    { x: 5000, y: 2000 },
    { x: 1000, y: 5000 },
  ];

  it("keeps a point inside the triangle and drops one outside, in scene axes", () => {
    expect(inside(t, { x: 2000, y: 3000 })).toBe(true);
    expect(inside(t, { x: 4000, y: 4500 })).toBe(false);
    expect(inside(t, { x: 500, y: 3000 })).toBe(false);
    expect(inside(t, { x: 2000, y: 1000 })).toBe(false);
  });
});
