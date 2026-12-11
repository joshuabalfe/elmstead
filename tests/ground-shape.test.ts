/**
 * The ground's shape for the sun: the decal's triangles keep the sunken slab's hole, and the
 * coverage mask the effect styles sample is hollow there and solid on ground. Also the viewer's
 * horizon field: a ring from the slab to the horizon, held around the eye and wound both ways.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { GroundSurface } from "../src/shared/geometry/ground.js";
import {
  groundCoverageMask,
  groundDecalGeometry,
  groundHorizonGeometry,
  groundMaskSize,
  HORIZON_REACH_MM,
  reversedWindings,
} from "../src/frontend/lib/ground-shape.js";

/** A 4 m × 4 m site with a 1 m × 1 m hole from (1 m, 1 m) to (2 m, 2 m). */
const surface: GroundSurface = {
  level: 0,
  minX: 0,
  minY: 0,
  maxX: 4000,
  maxY: 4000,
  polygons: [
    [
      [
        [0, 0],
        [4000, 0],
        [4000, 4000],
        [0, 4000],
        [0, 0],
      ],
      [
        [1000, 1000],
        [2000, 1000],
        [2000, 2000],
        [1000, 2000],
        [1000, 1000],
      ],
    ],
  ],
};

describe("the ground decal geometry", () => {
  const geometry = groundDecalGeometry(surface);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const vertices: [number, number, number][] = [];
  for (let i = 0; i < position.count; i++) vertices.push([position.getX(i), position.getY(i), position.getZ(i)]);

  it("maps plan millimetres to scene metres with plan +y along −z", () => {
    expect(vertices).toContainEqual([1, 0, -1]);
    expect(vertices).toContainEqual([4, 0, -4]);
  });

  it("faces every vertex up, so the shadow map's normal bias applies", () => {
    expect(normal.count).toBe(position.count);
    for (let i = 0; i < normal.count; i++) {
      expect([normal.getX(i), normal.getY(i), normal.getZ(i)]).toEqual([0, 1, 0]);
    }
  });

  it("winds its triangles up, so the decal is not culled from above", () => {
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = vertices.slice(i, i + 3) as [number, number, number][];
      const e1 = [b![0] - a![0], b![1] - a![1], b![2] - a![2]];
      const e2 = [c![0] - a![0], c![1] - a![1], c![2] - a![2]];
      const up = e1[2]! * e2[0]! - e1[0]! * e2[2]!;
      expect(up).toBeGreaterThan(0);
    }
  });

  it("triangulates the outline but leaves the hole empty", () => {
    expect(position.count).toBeGreaterThan(0);
    expect(position.count % 3).toBe(0);
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = vertices.slice(i, i + 3) as [number, number, number][];
      const cx = (a![0] + b![0] + c![0]) / 3;
      const cz = (a![2] + b![2] + c![2]) / 3;
      const insideHole = cx > 1 && cx < 2 && cz > -2 && cz < -1;
      expect(insideHole).toBe(false);
    }
  });
});

describe("the horizon ground geometry", () => {
  const reach = 500; // mm, so the numbers stay readable
  const geometry = groundHorizonGeometry(surface, reach);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const vertices: [number, number, number][] = [];
  for (let i = 0; i < position.count; i++) vertices.push([position.getX(i), position.getY(i), position.getZ(i)]);

  it("joins the surface's outer rectangle and reaches past it", () => {
    // Inner corners, exactly where the IFC slab's outer edge is (plan mm / 1000, z = −y).
    expect(vertices).toContainEqual([0, 0, 0]);
    expect(vertices).toContainEqual([4, 0, 0]);
    expect(vertices).toContainEqual([4, 0, -4]);
    expect(vertices).toContainEqual([0, 0, -4]);
    // Outer corners, the surface's bounds plus the reach.
    expect(vertices).toContainEqual([-0.5, 0, 0.5]);
    expect(vertices).toContainEqual([4.5, 0, 0.5]);
    expect(vertices).toContainEqual([4.5, 0, -4.5]);
    expect(vertices).toContainEqual([-0.5, 0, -4.5]);
  });

  it("faces every vertex up and winds its triangles up", () => {
    expect(normal.count).toBe(position.count);
    for (let i = 0; i < normal.count; i++) {
      expect([normal.getX(i), normal.getY(i), normal.getZ(i)]).toEqual([0, 1, 0]);
    }
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = vertices.slice(i, i + 3) as [number, number, number][];
      const up = (b![2] - a![2]) * (c![0] - a![0]) - (b![0] - a![0]) * (c![2] - a![2]);
      expect(up).toBeGreaterThan(0);
    }
  });

  it("covers the ring and nothing inside the surface's rectangle", () => {
    let area = 0;
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = vertices.slice(i, i + 3) as [number, number, number][];
      area += ((b![2] - a![2]) * (c![0] - a![0]) - (b![0] - a![0]) * (c![2] - a![2])) / 2;
      // No triangle's middle lies over the slab, whose holes are all inside it.
      const [cx, cz] = [(a![0] + b![0] + c![0]) / 3, (a![2] + b![2] + c![2]) / 3];
      const inside = cx > 0 && cx < 4 && cz > -4 && cz < 0;
      expect(inside).toBe(false);
    }
    // The outer 5 m square less the 4 m surface square.
    expect(area).toBeCloseTo(25 - 16, 9);
  });

  it("reverses the winding and the normals, so the field is drawn and shaded from below", () => {
    const down = reversedWindings(geometry);
    const reversed = down.getAttribute("position");
    const downNormal = down.getAttribute("normal");
    // The same vertices, so the same surface.
    const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const same = new Set(vertices.map(([x, y, z]) => key(x, y, z)));
    for (let i = 0; i < reversed.count; i++) {
      expect(same.has(key(reversed.getX(i), reversed.getY(i), reversed.getZ(i)))).toBe(true);
      // Facing down, as the IFC slab's own underside is, so both shade alike from underneath.
      expect([downNormal.getX(i), downNormal.getY(i), downNormal.getZ(i)]).toEqual([0, -1, 0]);
    }
    expect(reversed.count).toBe(position.count);
    // Each triangle now winds the other way, so it faces down.
    for (let i = 0; i < reversed.count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map((j) => [reversed.getX(j), reversed.getZ(j)]);
      const up = (b![1]! - a![1]!) * (c![0]! - a![0]!) - (b![0]! - a![0]!) * (c![1]! - a![1]!);
      expect(up).toBeLessThan(0);
    }
  });

  it("reaches past the eye as well as the slab, so the field surrounds the viewer", () => {
    // The eye well east and north of the slab (plan 14 m, −14 m), as a distant or high camera is.
    const away = groundHorizonGeometry(surface, reach, { x: 14_000, y: -14_000 });
    const awayPosition = away.getAttribute("position");
    const points: [number, number, number][] = [];
    for (let i = 0; i < awayPosition.count; i++)
      points.push([awayPosition.getX(i), awayPosition.getY(i), awayPosition.getZ(i)]);
    // The inner edge is still the slab's exact outer rectangle: the join does not move.
    for (const corner of [
      [0, 0, 0],
      [4, 0, 0],
      [4, 0, -4],
      [0, 0, -4],
    ])
      expect(points).toContainEqual(corner);
    // The outer edge now holds the eye too, with the reach past it (plan −y is scene z).
    expect(points).toContainEqual([14.5, 0, 14.5]);
    expect(points).toContainEqual([-0.5, 0, -4.5]);
  });

  it("falls back to the default reach and the slab's centre, and clamps a bad reach or eye", () => {
    const set = (g: THREE.BufferGeometry) => {
      const p = g.getAttribute("position");
      const out: [number, number, number][] = [];
      for (let i = 0; i < p.count; i++) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
      return out;
    };
    const bounds = (g: THREE.BufferGeometry) => {
      g.computeBoundingBox();
      return [g.boundingBox!.min.toArray(), g.boundingBox!.max.toArray()];
    };
    // No reach: the 5 km default, centred on the slab (the surface is 0..4 m in x and y; scene z is −y).
    const fallback = set(groundHorizonGeometry(surface));
    const far = HORIZON_REACH_MM / 1000;
    expect(bounds(groundHorizonGeometry(surface))).toEqual([
      [-far, 0, -(4 + far)],
      [4 + far, 0, far],
    ]);
    // A non-finite reach and eye are a bad caller, not a bigger field: the same default ring.
    expect(set(groundHorizonGeometry(surface, Number.POSITIVE_INFINITY))).toEqual(fallback);
    expect(set(groundHorizonGeometry(surface, reach, { x: Number.NaN, y: Number.NaN }))).toEqual(
      set(groundHorizonGeometry(surface, reach)),
    );
    // An eye inside the slab adds nothing beyond the slab's own reach.
    expect(set(groundHorizonGeometry(surface, reach, { x: 2000, y: 2000 }))).toEqual(
      set(groundHorizonGeometry(surface, reach)),
    );
    // An eye south-west of the slab expands the min x and min y edges (scene z is −y).
    expect(bounds(groundHorizonGeometry(surface, reach, { x: -2000, y: -2000 }))).toEqual([
      [-2.5, 0, -4.5],
      [4.5, 0, 2.5],
    ]);
  });

  it("reverses a geometry that has no normals without inventing them", () => {
    const bare = new THREE.BufferGeometry();
    bare.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, -1], 3));
    const down = reversedWindings(bare);
    expect(down.getAttribute("normal")).toBeUndefined();
    const p = down.getAttribute("position");
    expect([p.getX(0), p.getY(0), p.getZ(0)]).toEqual([0, 0, 0]);
    // Swapped vertices 1 and 2.
    expect([p.getX(1), p.getZ(1)]).toEqual([0, -1]);
    expect([p.getX(2), p.getZ(2)]).toEqual([1, 0]);
  });
});

describe("the ground coverage mask", () => {
  const mask = groundCoverageMask(surface, 16);
  const dx = (surface.maxX - surface.minX) / mask.width;
  const dy = (surface.maxY - surface.minY) / mask.height;
  const at = (xMm: number, yMm: number) =>
    mask.data[Math.floor((yMm - mask.minY) / dy) * mask.width + Math.floor((xMm - mask.minX) / dx)];

  it("covers the ground and leaves the hole empty", () => {
    expect(at(500, 500)).toBe(255);
    expect(at(3000, 3000)).toBe(255);
    expect(at(1500, 1500)).toBe(0);
  });

  it("keeps the plan bounds it covers", () => {
    expect([mask.minX, mask.minY, mask.maxX, mask.maxY]).toEqual([0, 0, 4000, 4000]);
    expect(mask.width).toBe(16);
    expect(mask.height).toBe(16);
    expect(mask.data).toHaveLength(256);
  });

  it("rasterizes the same polygons the same way every time", () => {
    expect(groundCoverageMask(surface, 16).data).toEqual(mask.data);
  });
});

describe("the coverage mask's size", () => {
  it("stays at least 512 texels on a small site", () => {
    expect(groundMaskSize(surface)).toBe(512);
  });

  it("grows with the ground so its texels stay fine", () => {
    const big: GroundSurface = { ...surface, maxX: 60000, maxY: 40000 };
    expect(groundMaskSize(big)).toBe(Math.ceil(60000 / 75));
  });
});
