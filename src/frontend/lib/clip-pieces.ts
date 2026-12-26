/**
 * A part's plan region as convex pieces and their clip planes, apart from the viewer so they can be
 * tested without a browser. A mesh clipped by one piece's planes keeps what lies inside the piece, at
 * every height, so the pieces together keep what lies inside the region.
 */
import * as THREE from "three";
import type { Region } from "../../shared/diff/parts.js";

export interface PlanPoint {
  x: number;
  y: number;
}

export type Triangle = [PlanPoint, PlanPoint, PlanPoint];

/** A half-space in scene metres: keeps the points where `nx * x + nz * z + c >= 0`. */
export interface ClipPlane {
  nx: number;
  nz: number;
  c: number;
}

const signedArea = (t: Triangle): number =>
  ((t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[2].x - t[0].x) * (t[1].y - t[0].y)) / 2;

/** A region (outer ring, then holes) cut into counter-clockwise triangles, which are convex. */
export function convexPieces(region: Region): Triangle[] {
  const [outer, ...holes] = region;
  if (!outer || outer.length < 3) return [];
  const v = (p: PlanPoint) => new THREE.Vector2(p.x, p.y);
  const rings = [outer, ...holes];
  const points = rings.flat();
  const triangles = THREE.ShapeUtils.triangulateShape(
    outer.map(v),
    holes.map((h) => h.map(v)),
  );
  return triangles
    .map(([a, b, c]) => [points[a!]!, points[b!]!, points[c!]!] as Triangle)
    .filter((t) => signedArea(t) !== 0)
    .map((t) => (signedArea(t) < 0 ? ([t[0], t[2], t[1]] as Triangle) : t));
}

/**
 * The three planes that keep what lies inside a counter-clockwise triangle, in scene metres: plan x is
 * scene x and plan y is scene -z.
 */
export function insidePlanes(t: Triangle): ClipPlane[] {
  return t.map((a, i) => {
    const b = t[(i + 1) % 3]!;
    // The edge's left-hand normal in plan is (-dy, dx), which is (-dy, -dx) in scene x and z.
    const dx = (b.x - a.x) / 1000;
    const dy = (b.y - a.y) / 1000;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const nz = -dx / len;
    return { nx, nz, c: -(nx * (a.x / 1000) + nz * (-a.y / 1000)) };
  });
}
