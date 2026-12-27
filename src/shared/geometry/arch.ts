import { area as polygonArea } from "./polygon.js";
import { v, type Vec } from "./vec.js";

/**
 * A window's circular arched head, in the window's own elevation: x from its left edge, z up from its
 * sill, mm. The head spans the width, springing at `height - rise` with the apex at `height`. The arc
 * is exact (centre and radius), and areas under it are closed-form integrals, so the clipped grid's
 * pane areas add up exactly and the round-trip can expect them.
 *
 * The IFC profiles and the volume polygons tessellate the arc into `ARCH_SEGMENTS` straight steps (the
 * writer meshes a polyline exactly, as it does a covering's), so the meshed volume equals the polygon
 * volume the round-trip computes from the same outline — no measured tessellation deficit is needed.
 */

export interface ArchGeometry {
  width: number;
  height: number;
  rise: number;
  /** The springing line: `height - rise`, where the arc meets the jambs. */
  springing: number;
  /** The arc's radius. */
  R: number;
  /** The arc centre's x (the window's centre line). */
  cx: number;
  /** The arc centre's z: on the springing line for a semicircle, below it for a segmental arch. */
  cz: number;
}

/** The arc through the two springing corners and the apex, from the width, height and rise. */
export function archGeometry(width: number, height: number, rise: number): ArchGeometry {
  const R = (rise * rise + (width / 2) ** 2) / (2 * rise);
  const springing = height - rise;
  return { width, height, rise, springing, R, cx: width / 2, cz: springing - (R - rise) };
}

/** The opening's top edge at x: the arc's height, for x in [0, width]. */
export function archTopAt(a: ArchGeometry, x: number): number {
  const dx = x - a.cx;
  return a.cz + Math.sqrt(Math.max(0, a.R * a.R - dx * dx));
}

/** Antiderivative of archTopAt: the area under the arc down to z = 0, from x = 0 to x. */
function arcIntegral(a: ArchGeometry, x: number): number {
  const dx = x - a.cx;
  const s = Math.sqrt(Math.max(0, a.R * a.R - dx * dx));
  return a.cz * x + 0.5 * dx * s + 0.5 * a.R * a.R * Math.asin(Math.max(-1, Math.min(1, dx / a.R)));
}

/** The circular-segment head area above the springing line (a semicircle's is π R² / 2). */
export function archSegmentArea(a: ArchGeometry): number {
  return arcIntegral(a, a.width) - arcIntegral(a, 0) - a.width * a.springing;
}

/** The whole arched opening's area: the rectangular body plus the segment head. */
export function archOpeningArea(a: ArchGeometry): number {
  return a.width * a.springing + archSegmentArea(a);
}

/**
 * The area of the rect [x0, x1] × [z0, z1] clipped to under the arc — the part of a grid piece that
 * lies in the opening. Exact: the x-range is split where the arc crosses z0 and z1, and each stretch
 * integrates in closed form. A piece wholly below the springing keeps its full rect area.
 */
export function archClippedArea(a: ArchGeometry, x0: number, x1: number, z0: number, z1: number): number {
  x0 = Math.max(0, x0);
  x1 = Math.min(a.width, x1);
  if (x1 <= x0 || z1 <= z0) return 0;
  const cross = (level: number): number[] => {
    const d2 = a.R * a.R - (level - a.cz) ** 2;
    if (d2 < 0) return [];
    const d = Math.sqrt(d2);
    return [a.cx - d, a.cx + d].filter((x) => x > x0 && x < x1);
  };
  const pts = [x0, ...cross(z0), ...cross(z1), x1].sort((p, q) => p - q);
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const lo = pts[i]!;
    const hi = pts[i + 1]!;
    const top = archTopAt(a, (lo + hi) / 2);
    if (top <= z0) continue; // the arc is below the piece here: no opening
    if (top >= z1)
      area += (hi - lo) * (z1 - z0); // the arc is above the piece: full height
    else area += arcIntegral(a, hi) - arcIntegral(a, lo) - z0 * (hi - lo); // the arc crosses the piece
  }
  return area;
}

/** Straight steps the head arc is tessellated into across the full width, for profiles and volumes. */
export const ARCH_SEGMENTS = 64;

/** Steps across a stretch of the arc, proportional to its share of the width, at least two. */
const stepsAcross = (a: ArchGeometry, x0: number, x1: number): number =>
  Math.max(2, Math.round((ARCH_SEGMENTS * Math.abs(x1 - x0)) / a.width));

/** Points along the arc from x0 to x1 inclusive, tessellated; the chord ends sit on the arc exactly. */
export function archArcPoints(a: ArchGeometry, x0: number, x1: number): Vec[] {
  const n = stepsAcross(a, x0, x1);
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return v(x, archTopAt(a, x));
  });
}

/**
 * The whole arched opening's elevation outline: up the right jamb to the springing, along the arc to
 * the left springing, down the left jamb and across the sill. The void extrudes this across the wall.
 */
export function archOpeningOutline(a: ArchGeometry): Vec[] {
  return [v(0, 0), v(a.width, 0), ...archArcPoints(a, a.width, 0)];
}

/** The x where the arc crosses a level, on each side of the centre, or nothing above the apex. */
function arcCrossings(a: ArchGeometry, level: number): [number, number] | undefined {
  const d2 = a.R * a.R - (level - a.cz) ** 2;
  if (d2 < 0) return undefined;
  const d = Math.sqrt(d2);
  return [a.cx - d, a.cx + d];
}

/**
 * The rect [x0,x1]×[z0,z1] clipped to under the arc, as an elevation outline (empty when it lies wholly
 * outside the opening). Below the springing it is the rect itself; in the head its top follows the arc,
 * flat where the arc is above the rect's top. A filling piece extrudes this across its depth.
 */
export function archClipRectOutline(a: ArchGeometry, x0: number, x1: number, z0: number, z1: number): Vec[] {
  x0 = Math.max(0, x0);
  x1 = Math.min(a.width, x1);
  if (x1 <= x0 || z1 <= z0) return [];
  // The stretch where the arc is above the rect's bottom: the whole width below the springing.
  let xa = x0;
  let xb = x1;
  if (z0 > a.springing) {
    const cross = arcCrossings(a, z0);
    if (!cross) return [];
    xa = Math.max(x0, cross[0]);
    xb = Math.min(x1, cross[1]);
    if (xb <= xa) return [];
  }
  if (z1 <= a.springing) return [v(xa, z0), v(xb, z0), v(xb, z1), v(xa, z1)];
  // Sample the top edge, inserting where the arc meets the rect's top so the flat/curved kink is crisp.
  const top = (x: number) => Math.min(z1, archTopAt(a, x));
  const xs = new Set<number>([xa, xb]);
  const cross = arcCrossings(a, z1);
  if (cross) for (const x of cross) if (x > xa && x < xb) xs.add(x);
  const n = stepsAcross(a, xa, xb);
  for (let i = 1; i < n; i++) xs.add(xa + ((xb - xa) * i) / n);
  const sorted = [...xs].sort((p, q) => p - q);
  const topEdge = sorted.map((x) => v(x, top(x)));
  return [v(xa, z0), v(xb, z0), ...topEdge.reverse()];
}

/**
 * The arc inset radially by `inset`: the same centre, radius `R - inset`, so the gap between the two
 * arcs is a constant *perpendicular* width (a concentric band), not a constant vertical one. Used for
 * the head frame's inner edge and the glazing's top, so the frame reads as an even band round the curve.
 */
export function archInset(a: ArchGeometry, inset: number): ArchGeometry {
  const R = a.R - inset;
  const springing = a.cz + Math.sqrt(Math.max(0, R * R - a.cx * a.cx));
  const height = a.cz + R;
  return { width: a.width, height, rise: height - springing, springing, R, cx: a.cx, cz: a.cz };
}

/**
 * A curved head band of constant perpendicular width `t` under the arc, from x0 to x1: the outer arc
 * and the concentric inner arc (radius `R - t`). The covering's head return and the window's head
 * frame both use it, so the band is even round the curve rather than thickening at the steep jambs.
 */
export function archHeadBandOutline(a: ArchGeometry, x0: number, x1: number, t: number): Vec[] {
  const outer = archArcPoints(a, x0, x1);
  const inner = archArcPoints(archInset(a, t), x0, x1).reverse();
  return [...outer, ...inner];
}

/** The area of an elevation outline (shoelace), the volume basis the IFC polyline meshes exactly. */
export const outlineArea = (pts: readonly Vec[]): number => polygonArea(pts);

/** The exact area of the concentric head band (outer arc less inset arc) over [x0, x1]. */
export function archBandArea(a: ArchGeometry, x0: number, x1: number, t: number): number {
  const inset = archInset(a, t);
  return arcIntegral(a, x1) - arcIntegral(a, x0) - (arcIntegral(inset, x1) - arcIntegral(inset, x0));
}
