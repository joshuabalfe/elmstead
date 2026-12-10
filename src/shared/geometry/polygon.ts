import { cross, dot, len, perpLeft, unit, v, vsub, vscale, vadd, type Vec } from "./vec.js";

/** Signed area (mm²), positive for counter-clockwise outlines. The outline is implicitly closed. */
export function signedArea(pts: readonly Vec[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export const area = (pts: readonly Vec[]): number => Math.abs(signedArea(pts));

/** Area centroid; falls back to the vertex average for degenerate outlines. */
export function centroid(pts: readonly Vec[]): Vec {
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-9) {
    const n = pts.length;
    return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    const f = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function bounds(pts: readonly Vec[]): Bounds {
  return {
    minX: Math.min(...pts.map((p) => p.x)),
    minY: Math.min(...pts.map((p) => p.y)),
    maxX: Math.max(...pts.map((p) => p.x)),
    maxY: Math.max(...pts.map((p) => p.y)),
  };
}

/**
 * Whether two convex polygons share area, by the separating-axis test. Polygons that only touch,
 * along an edge or at a corner, or overlap by no more than `tolerance` mm, do not overlap.
 */
export function convexOverlap(a: readonly Vec[], b: readonly Vec[], tolerance = 1e-6): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const edge = vsub(poly[(i + 1) % poly.length]!, poly[i]!);
      if (len(edge) === 0) continue;
      const axis = unit(perpLeft(edge));
      const project = (pts: readonly Vec[]) => pts.map((p) => dot(p, axis));
      const [pa, pb] = [project(a), project(b)];
      const depth = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
      if (depth <= tolerance) return false;
    }
  }
  return true;
}

/** Proper intersection of segments ab and cd (shared endpoints and collinear touching excluded). */
export function segmentsCross(a: Vec, b: Vec, c: Vec, d: Vec): boolean {
  const d1 = cross(vsub(b, a), vsub(c, a));
  const d2 = cross(vsub(b, a), vsub(d, a));
  const d3 = cross(vsub(d, c), vsub(a, c));
  const d4 = cross(vsub(d, c), vsub(b, c));
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * Parameters t along p→q (0..1) where the segment meets r→s, including the ends of a collinear
 * overlap, so callers can split an edge at every point where the other outline touches or crosses it.
 */
function meetingParameters(p: Vec, q: Vec, r: Vec, s: Vec, tolerance: number): number[] {
  const d = vsub(q, p);
  const e = vsub(s, r);
  const denom = cross(d, e);
  if (Math.abs(denom) > tolerance) {
    const t = cross(vsub(r, p), e) / denom;
    const u = cross(vsub(r, p), d) / denom;
    return t >= -tolerance && t <= 1 + tolerance && u >= -tolerance && u <= 1 + tolerance
      ? [Math.min(1, Math.max(0, t))]
      : [];
  }
  // Parallel: only a collinear segment meets along a length, and its two ends are the cuts.
  if (Math.abs(cross(vsub(r, p), d)) > tolerance) return [];
  const dd = dot(d, d);
  if (dd === 0) return [];
  return [r, s]
    .map((pt) => dot(vsub(pt, p), d) / dd)
    .filter((t) => t >= -tolerance && t <= 1 + tolerance)
    .map((t) => Math.min(1, Math.max(0, t)));
}

/** Whether some stretch of an edge of `a` runs strictly inside `b`. */
function edgeInside(a: readonly Vec[], b: readonly Vec[], tolerance: number): boolean {
  const inside = (p: Vec) => distanceToOutline(p, b) > tolerance && pointInPolygon(p, b);
  for (let i = 0; i < a.length; i++) {
    const p = a[i]!;
    const q = a[(i + 1) % a.length]!;
    const cuts = [0, 1];
    for (let j = 0; j < b.length; j++) cuts.push(...meetingParameters(p, q, b[j]!, b[(j + 1) % b.length]!, tolerance));
    cuts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < cuts.length; k++) {
      if (cuts[k + 1]! - cuts[k]! <= 1e-9) continue;
      const mid = vadd(p, vscale(vsub(q, p), (cuts[k]! + cuts[k + 1]!) / 2));
      if (inside(mid)) return true;
    }
  }
  return false;
}

/**
 * Whether two simple polygons share area, more than `tolerance` mm. Polygons that only touch along
 * an edge or at a corner, or overlap by no more than the tolerance, do not overlap. Shared area
 * shows as an interior point of one inside the other, as a stretch of one's edge running through
 * the other, or as two edges that properly cross; a polygon whose vertices all lie on the other's
 * boundary is caught by its centroid or by the stretch of its edges inside.
 */
export function polygonsOverlap(a: readonly Vec[], b: readonly Vec[], tolerance = 1e-6): boolean {
  const strictlyInside = (p: Vec, poly: readonly Vec[]) =>
    distanceToOutline(p, poly) > tolerance && pointInPolygon(p, poly);
  if (a.some((p) => strictlyInside(p, b)) || b.some((p) => strictlyInside(p, a))) return true;
  // Polygons whose vertices all lie on the other's boundary, such as identical outlines or one
  // flush with the other's edges, have no vertex strictly inside. A centroid that lies inside its
  // own polygon is an interior point of it, so finding it inside the other proves shared area.
  const centroidInside = (poly: readonly Vec[], other: readonly Vec[]) => {
    const c = centroid(poly);
    return pointInPolygon(c, poly, tolerance) && pointInPolygon(c, other, tolerance);
  };
  if (centroidInside(a, b) || centroidInside(b, a)) return true;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++)
      if (segmentsCross(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!)) return true;
  // An edge can meet the other outline only at T-junctions or along a collinear stretch, so no
  // vertex is strictly inside and no edges properly cross, yet the edge runs through its interior.
  return edgeInside(a, b, tolerance) || edgeInside(b, a, tolerance);
}

/** Reasons an outline is not a simple polygon; empty for a valid concave or convex outline. */
export function polygonProblems(pts: readonly Vec[]): string[] {
  const problems: string[] = [];
  const same = (a: Vec, b: Vec) => a.x === b.x && a.y === b.y;
  const closed = pts.length > 1 && same(pts[0]!, pts[pts.length - 1]!);
  if (closed) problems.push("outline repeats its first point at the end");
  const body = closed ? pts.slice(0, -1) : pts;
  const distinct = new Set(body.map((p) => `${p.x},${p.y}`));
  if (distinct.size < 3) problems.push("outline needs at least 3 distinct points");
  else if (distinct.size < body.length) problems.push("outline repeats a point");
  for (let i = 0; i < body.length - 1; i++) {
    if (same(body[i]!, body[i + 1]!)) {
      problems.push("outline repeats adjacent points");
      break;
    }
  }
  if (distinct.size >= 3 && area(body) === 0) problems.push("outline has zero area");

  const touch = (a: Vec, b: Vec, c: Vec, d: Vec): boolean =>
    segmentsCross(a, b, c, d) || onSegment(a, c, d) || onSegment(b, c, d) || onSegment(c, a, b) || onSegment(d, a, b);
  const n = body.length;
  for (let i = 0; i < n; i++) {
    const a = body[i]!;
    const b = body[(i + 1) % n]!;
    for (let j = i + 1; j < n; j++) {
      const c = body[j]!;
      const d = body[(j + 1) % n]!;
      if (j === i + 1 || (i === 0 && j === n - 1)) {
        // Adjacent edges share a vertex; they only overlap when they double back along the same ray.
        const shared = j === i + 1 ? b : a;
        const first = j === i + 1 ? a : b;
        const second = j === i + 1 ? d : c;
        if (
          !same(shared, first) &&
          !same(shared, second) &&
          collinear(shared, first, second) &&
          dot(vsub(first, shared), vsub(second, shared)) > 0
        ) {
          problems.push("outline doubles back on itself");
          return problems;
        }
        continue;
      }
      if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) continue; // reported as a repeated point
      if (touch(a, b, c, d)) {
        problems.push("outline crosses itself");
        return problems;
      }
    }
  }
  return problems;
}

const near = 1e-6;
const collinear = (a: Vec, b: Vec, c: Vec): boolean => Math.abs(cross(vsub(b, a), vsub(c, a))) <= near;

/** Whether p lies on segment ab, including its endpoints and collinear overlap. */
function onSegment(p: Vec, a: Vec, b: Vec): boolean {
  if (!collinear(a, b, p)) return false;
  return (
    p.x >= Math.min(a.x, b.x) - near &&
    p.x <= Math.max(a.x, b.x) + near &&
    p.y >= Math.min(a.y, b.y) - near &&
    p.y <= Math.max(a.y, b.y) + near
  );
}

/** Distance from a point to a segment, in mm. */
function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const ab = vsub(b, a);
  const span = dot(ab, ab);
  const t = span === 0 ? 0 : Math.max(0, Math.min(1, dot(vsub(p, a), ab) / span));
  return len(vsub(p, vadd(a, vscale(ab, t))));
}

/** Distance in mm from a point to the nearest edge of an implicitly closed outline. */
export function distanceToOutline(p: Vec, pts: readonly Vec[]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    best = Math.min(best, distanceToSegment(p, pts[i]!, pts[(i + 1) % pts.length]!));
  }
  return best;
}

/** Whether a point lies inside an implicitly closed outline, or on it within `tolerance` mm. */
export function pointInPolygon(p: Vec, pts: readonly Vec[], tolerance = 1e-6): boolean {
  if (distanceToOutline(p, pts) <= tolerance) return true;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i]!, pts[j]!];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** An axis-aligned rectangle, x from x0 to x1 and y from y0 to y1. */
export interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * How far an axis-aligned rectangle reaches outside a simple outline, convex or not: 0 when it lies
 * wholly within. It is the larger of a corner's distance outside and a notch vertex's depth inside
 * the rectangle. A straight edge cannot cut through the rectangle without leaving a corner outside,
 * so those two cases cover every way out.
 */
export function rectOutside(r: Rect, pts: readonly Vec[], tolerance = 1e-6): number {
  let worst = 0;
  for (const c of [v(r.x0, r.y0), v(r.x1, r.y0), v(r.x1, r.y1), v(r.x0, r.y1)])
    if (!pointInPolygon(c, pts, tolerance)) worst = Math.max(worst, distanceToOutline(c, pts));
  for (const q of pts) {
    const depth = Math.min(q.x - r.x0, r.x1 - q.x, q.y - r.y0, r.y1 - q.y);
    if (depth > tolerance) worst = Math.max(worst, depth);
  }
  return worst;
}

/** Whether two axis-aligned rectangles share area; touching along an edge, or within `tolerance` mm, does not. */
export const rectsOverlap = (a: Rect, b: Rect, tolerance = 1e-6): boolean =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > tolerance && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > tolerance;

/**
 * Where the line `axis = at` passes through the outline, as [from, to] spans along the other axis,
 * in increasing order. For axis "y" the line is horizontal and the spans are x ranges.
 */
export function spans(pts: readonly Vec[], axis: "x" | "y", at: number): [number, number][] {
  const other = axis === "y" ? "x" : "y";
  const hits: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    // Half-open test so a line through a vertex is counted once.
    if (p[axis] <= at !== q[axis] <= at)
      hits.push(p[other] + ((at - p[axis]) * (q[other] - p[other])) / (q[axis] - p[axis]));
  }
  hits.sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < hits.length; i += 2) out.push([hits[i]!, hits[i + 1]!]);
  return out;
}
