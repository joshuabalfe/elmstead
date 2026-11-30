/**
 * Derived roof-plane geometry. The model stores a plane's plan outline, its eaves line and height,
 * its pitch and its thickness; everything here follows. The IFC writer, the round-trip, the checks
 * and the viewer share these functions so they agree on every height.
 *
 * The underside is the datum: it is at `eavesHeight` along the eaves line and rises at `pitch` to
 * the line's left (looking from `eaves.start` towards `eaves.end`). The body rises vertically from the
 * underside by `thickness / cos(pitch)`, so its edges are plumb and `thickness` is square to the slope.
 *
 * Lengths are plain float millimetres, heights relative to the storey floor. A zero-length eaves line
 * is a model-check error; these functions assume it has a length.
 */
import type { Point, Roof, RoofPlane, RoofWindow } from "../schema/schema.js";
import { area } from "./polygon.js";
import { dot, len, perpLeft, toVec, unit, v, vsub, type Vec } from "./vec.js";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const rad = (p: RoofPlane): number => (p.pitch * Math.PI) / 180;

/** The eaves line's plan length; zero is a check error. */
export const eavesLength = (p: RoofPlane): number => len(vsub(toVec(p.eaves.end), toVec(p.eaves.start)));

/** The plan unit vectors along the eaves (start → end) and uphill (its left). */
function planAxes(p: RoofPlane): { along: Vec; uphill: Vec } {
  const along = unit(vsub(toVec(p.eaves.end), toVec(p.eaves.start)));
  return { along, uphill: perpLeft(along) };
}

/** A plan point's signed perpendicular distance from the eaves line: positive uphill, negative on an overhang. */
export function uphillDistance(p: RoofPlane, at: Point | Vec): number {
  return dot(vsub(v(at.x, at.y), toVec(p.eaves.start)), planAxes(p).uphill);
}

/** The underside's height above the storey floor at a plan point. */
export function undersideAt(p: RoofPlane, at: Point | Vec): number {
  return p.eavesHeight + uphillDistance(p, at) * Math.tan(rad(p));
}

/** How far the body rises vertically above its underside: thickness / cos(pitch). */
export const verticalDepth = (p: RoofPlane): number => p.thickness / Math.cos(rad(p));

/** The top surface's height above the storey floor at a plan point. */
export const topAt = (p: RoofPlane, at: Point | Vec): number => undersideAt(p, at) + verticalDepth(p);

/** The highest point of the plane's body above the storey floor. */
export const planeTop = (p: RoofPlane): number => Math.max(...p.outline.map((q) => topAt(p, q)));

/**
 * The plane's local frame, in storey coordinates (z up from the storey floor): the origin at the
 * eaves start on the underside, X along the eaves, Y up the slope and Z the upward normal.
 */
export function planeFrame(p: RoofPlane): { origin: Vec3; x: Vec3; y: Vec3; z: Vec3 } {
  const { along, uphill } = planAxes(p);
  const [c, s] = [Math.cos(rad(p)), Math.sin(rad(p))];
  return {
    origin: { x: p.eaves.start.x, y: p.eaves.start.y, z: p.eavesHeight },
    x: { x: along.x, y: along.y, z: 0 },
    y: { x: uphill.x * c, y: uphill.y * c, z: s },
    z: { x: -uphill.x * s, y: -uphill.y * s, z: c },
  };
}

/** The outline mapped into the frame's X–Y: plan distances uphill stretched to their true slope length. */
export function profileOutline(p: RoofPlane): Vec[] {
  const { along } = planAxes(p);
  const c = Math.cos(rad(p));
  const o = toVec(p.eaves.start);
  return p.outline.map((q) => {
    const d = vsub(toVec(q), o);
    return v(dot(d, along), uphillDistance(p, q) / c);
  });
}

/** A point given in the plane's frame (x along the eaves, y up the slope, z on the normal), in storey coordinates. */
export function framePoint(p: RoofPlane, x: number, y: number, z = 0): Vec3 {
  const f = planeFrame(p);
  return {
    x: f.origin.x + x * f.x.x + y * f.y.x + z * f.z.x,
    y: f.origin.y + x * f.x.y + y * f.y.y + z * f.z.y,
    z: f.origin.z + x * f.x.z + y * f.y.z + z * f.z.z,
  };
}

/** The profile outline of the plane's top surface: the underside's, moved thickness × tan(pitch) up the slope. */
export const topProfileOutline = (p: RoofPlane): Vec[] =>
  profileOutline(p).map((q) => v(q.x, q.y + p.thickness * Math.tan(rad(p))));

/** A rectangle in a plane's frame: x along the eaves, y up the slope. */
export interface FrameRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** A roof window's rectangle in its plane's frame, as stored: measured on the slope. */
export const roofWindowRect = (w: RoofWindow): FrameRect => ({
  x0: w.offsetAlongEaves,
  x1: w.offsetAlongEaves + w.width,
  y0: w.offsetUpSlope,
  y1: w.offsetUpSlope + w.height,
});

/** The roof window's rectangle on the plane's underside, as four plan points: near-bottom first, anticlockwise in the frame. */
export function roofWindowFootprint(p: RoofPlane, w: RoofWindow): Vec[] {
  const r = roofWindowRect(w);
  return [
    [r.x0, r.y0],
    [r.x1, r.y0],
    [r.x1, r.y1],
    [r.x0, r.y1],
  ].map(([x, y]) => {
    const q = framePoint(p, x!, y!);
    return v(q.x, q.y);
  });
}

/** Global +Z in the frame: the extrusion direction that keeps the edges plumb. */
export function extrusionDirection(p: RoofPlane): Vec3 {
  return { x: 0, y: Math.sin(rad(p)), z: Math.cos(rad(p)) };
}

/**
 * The plane's volume: a sheared prism keeps its vertical extrusion's volume, plan area × vertical
 * depth. Its roof windows' cuts are not taken off here; see `roofWindowCut`.
 */
export const planeVolume = (p: RoofPlane): number => area(p.outline.map(toVec)) * verticalDepth(p);

/** The volume a roof window's opening takes out of its plane: a box square to the slope, thickness deep. */
export const roofWindowCut = (p: RoofPlane, w: RoofWindow): number => w.width * w.height * p.thickness;

/** An edge two planes of one roof share: the same two outline points, in either order. */
export interface SharedEdge {
  earlier: RoofPlane;
  later: RoofPlane;
  a: Point;
  b: Point;
}

const edges = (outline: readonly Point[]): [Point, Point][] =>
  outline.map((q, i) => [q, outline[(i + 1) % outline.length]!]);
const same = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;

/** Every outline edge shared by two planes of the roof, each pair once, the later plane second. */
export function sharedEdges(roof: Roof): SharedEdge[] {
  const out: SharedEdge[] = [];
  roof.planes.forEach((later, j) => {
    for (const earlier of roof.planes.slice(0, j)) {
      const theirs = edges(earlier.outline);
      for (const [a, b] of edges(later.outline))
        if (theirs.some(([c, d]) => (same(a, c) && same(b, d)) || (same(a, d) && same(b, c))))
          out.push({ earlier, later, a, b });
    }
  });
  return out;
}
