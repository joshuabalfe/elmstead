/**
 * Derived dormer geometry. The model stores a dormer's place on its host roof plane and its sizes;
 * everything here follows. The checks, the IFC writer, the round-trip and the viewer all call these
 * functions so they agree on every height, wall and volume.
 *
 * The dormer is placed in its host plane's frame: X along the eaves, Y up the slope (a true slope
 * length) and Z the upward normal (see src/shared/geometry/roof.ts). `offsetUpSlope` is the front
 * wall's outer face ON THE TOP SURFACE, so the front wall's base is the top-surface point, not
 * `topAt()` at the underside's plan point.
 */
import type { Dormer, RoofPlane, WindowComponent } from "../schema/schema.js";
import { framePoint, planeFrame, type Vec3 } from "./roof.js";
import { v as v2, type Vec } from "./vec.js";
import { GLAZING_BAR_DEPTH, PANEL_THICKNESS, windowDivision, type Rect } from "./window.js";

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** Plain zero, never -0, so frames compare and serialise cleanly. */
const nz = (n: number): number => (n === 0 ? 0 : n);

const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: nz(a.y * b.z - a.z * b.y),
  y: nz(a.z * b.x - a.x * b.z),
  z: nz(a.x * b.y - a.y * b.x),
});

const opposite = (v: Vec3): Vec3 => ({ x: nz(-v.x), y: nz(-v.y), z: nz(-v.z) });

const UP: Vec3 = { x: 0, y: 0, z: 1 };

/** A profile in a local plane, extruded along its frame's Z (the profile plane's normal). */
export interface DormerSolid {
  /** The derived part id. */
  id: string;
  /** The profile's origin in storey coordinates. */
  origin: Vec3;
  /** The profile's X axis, unit. */
  x: Vec3;
  /** The profile's Y axis, unit. */
  y: Vec3;
  /** The extrusion direction, unit: `x × y`, the profile plane's normal. */
  z: Vec3;
  /** Closed outline in the profile's X–Y, mm, relative to `origin`. */
  outline: Vec[];
  /** Extrusion depth along +Z, mm. */
  depth: number;
}

export interface DormerHeights {
  /** The front wall's base: the top-surface point at the front face. */
  h0: number;
  /** The front eave. */
  hEave: number;
  /** A shed roof's back eave. */
  hBack: number;
  /** A gabled roof's ridge. */
  hRidge: number;
  /** The host plane's top surface at the dormer's back face. */
  hHostBack: number;
  /** The opening's plan depth, from the front face to the back face. */
  planDepth: number;
  /** The host pitch in radians. */
  p: number;
  /** The dormer roof's pitch in radians. */
  q: number;
}

/** The dormer's opening in the host plane's frame: X along the eaves, Y up the slope. */
export const dormerOpeningRect = (d: Dormer): { x0: number; x1: number; y0: number; y1: number } => ({
  x0: d.offsetAlongEaves,
  x1: d.offsetAlongEaves + d.width,
  y0: d.offsetUpSlope,
  y1: d.offsetUpSlope + d.depth,
});

/** Every height the dormer derives, relative to the storey floor. */
export function dormerHeights(d: Dormer, plane: RoofPlane): DormerHeights {
  const p = rad(plane.pitch);
  const q = rad(d.roof.pitch);
  const b = d.offsetUpSlope;
  const planDepth = d.depth * Math.cos(p);
  const h0 = plane.eavesHeight + b * Math.sin(p) + plane.thickness * Math.cos(p);
  const hEave = h0 + d.frontHeight;
  return {
    h0,
    hEave,
    hBack: hEave + planDepth * Math.tan(q),
    hRidge: hEave + (d.width / 2) * Math.tan(q),
    hHostBack: plane.eavesHeight + (b + d.depth) * Math.sin(p) + plane.thickness * Math.cos(p),
    planDepth,
    p,
    q,
  };
}

/** The plan uphill unit vector of the host plane, in storey coordinates. */
function uphill(plane: RoofPlane): Vec3 {
  const f = planeFrame(plane);
  const len = Math.hypot(f.y.x, f.y.y);
  return { x: f.y.x / len, y: f.y.y / len, z: 0 };
}

/** The front wall: from the storey floor up to the eave, with the gable triangle for a gabled roof. */
export function dormerFrontWall(d: Dormer, plane: RoofPlane): DormerSolid {
  const { h0, q } = dormerHeights(d, plane);
  const along = planeFrame(plane).x;
  // From the end side towards the start side, so the profile's +Z is inward (up the slope).
  const x: Vec3 = opposite({ x: along.x, y: along.y, z: 0 });
  // The front wall is a real wall on the attic floor; the roof's top surface is only its eaves datum.
  const top = d.frontHeight; // local to the origin at h0
  const outline: Vec[] = [v2(0, -h0), v2(d.width, -h0), v2(d.width, top)];
  if (d.roof.kind === "gabled") outline.push(v2(d.width / 2, top + (d.width / 2) * Math.tan(q)));
  outline.push(v2(0, top));
  return {
    id: `${d.id}#front`,
    origin: framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope, plane.thickness),
    x,
    y: UP,
    z: cross3(x, UP),
    outline,
    depth: d.wallThickness,
  };
}

/** The two cheeks, between the front and back walls, bounded by the host top and the dormer roof. */
export function dormerCheeks(d: Dormer, plane: RoofPlane): [DormerSolid, DormerSolid] {
  const { h0, p, q, planDepth } = dormerHeights(d, plane);
  const u = uphill(plane);
  const s0 = d.wallThickness;
  const s1 = planDepth - d.wallThickness;
  const bottom = (s: number): number => s * Math.tan(p);
  const top = (s: number): number => (d.roof.kind === "shed" ? d.frontHeight + s * Math.tan(q) : d.frontHeight);

  const start = {
    id: `${d.id}#cheek-start`,
    origin: framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope, plane.thickness),
    x: u,
    y: UP,
    z: cross3(u, UP),
    outline: [v2(s0, bottom(s0)), v2(s1, bottom(s1)), v2(s1, top(s1)), v2(s0, top(s0))],
    depth: d.wallThickness,
  };
  // The end cheek is extruded inward, so its profile runs from the back towards the front. Its plan
  // origin is the back outer face, but its heights are measured from h0, as the start cheek's are:
  // using the back's top-surface height here would lift the whole cheek by hHostBack - h0.
  const xEnd: Vec3 = opposite(u);
  const backPlan = framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope + d.depth, plane.thickness);
  const at = (x: number): number => planDepth - x;
  const end = {
    id: `${d.id}#cheek-end`,
    origin: { x: backPlan.x, y: backPlan.y, z: h0 },
    x: xEnd,
    y: UP,
    z: cross3(xEnd, UP),
    outline: [v2(s0, bottom(at(s0))), v2(s1, bottom(at(s1))), v2(s1, top(at(s1))), v2(s0, top(at(s0)))],
    depth: d.wallThickness,
  };
  return [start, end];
}

/** The back wall, standing on the host top surface at the dormer's back face. */
export function dormerBackWall(d: Dormer, plane: RoofPlane): DormerSolid {
  const { hEave, hBack, hHostBack, hRidge } = dormerHeights(d, plane);
  const along = planeFrame(plane).x;
  const outline: Vec[] =
    d.roof.kind === "shed"
      ? [v2(0, 0), v2(d.width, 0), v2(d.width, hBack - hHostBack), v2(0, hBack - hHostBack)]
      : [
          v2(0, 0),
          v2(d.width, 0),
          v2(d.width, hEave - hHostBack),
          v2(d.width / 2, hRidge - hHostBack),
          v2(0, hEave - hHostBack),
        ];
  return {
    id: `${d.id}#back`,
    origin: framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope + d.depth, plane.thickness),
    x: { x: along.x, y: along.y, z: 0 },
    y: UP,
    z: cross3({ x: along.x, y: along.y, z: 0 }, UP),
    outline,
    depth: d.wallThickness,
  };
}

/** The dormer roof: a shed cross-section across the width, or a gable cross-section up the slope. */
export function dormerRoof(d: Dormer, plane: RoofPlane): DormerSolid {
  const { h0, planDepth, q } = dormerHeights(d, plane);
  const depth = d.roofThickness / Math.cos(q);
  const u = uphill(plane);
  const along = planeFrame(plane).x;
  if (d.roof.kind === "shed") {
    const back = dormerHeights(d, plane).hBack - h0;
    return {
      id: `${d.id}#roof`,
      origin: framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope, plane.thickness),
      x: u,
      y: UP,
      z: cross3(u, UP),
      outline: [v2(0, d.frontHeight), v2(planDepth, back), v2(planDepth, back + depth), v2(0, d.frontHeight + depth)],
      depth: d.width,
    };
  }
  const x: Vec3 = opposite({ x: along.x, y: along.y, z: 0 });
  const ridge = d.frontHeight + (d.width / 2) * Math.tan(q);
  return {
    id: `${d.id}#roof`,
    origin: framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope, plane.thickness),
    x,
    y: UP,
    z: cross3(x, UP),
    outline: [
      v2(0, d.frontHeight),
      v2(d.width / 2, ridge),
      v2(d.width, d.frontHeight),
      v2(d.width, d.frontHeight + depth),
      v2(d.width / 2, ridge + depth),
      v2(0, d.frontHeight + depth),
    ],
    depth: planDepth,
  };
}

/** The derived part ids, all extending the dormer id so they cannot collide with model ids. */
export const dormerPartIds = (d: Dormer) => ({
  front: `${d.id}#front`,
  cheekStart: `${d.id}#cheek-start`,
  cheekEnd: `${d.id}#cheek-end`,
  back: `${d.id}#back`,
  roof: `${d.id}#roof`,
  window: `${d.id}#window`,
});

const rectArea = (rs: readonly Rect[]): number => rs.reduce((a, r) => a + r.w * r.h, 0);

/** The volume of the window's panes, frame and bars, as a wall window's. */
function windowPiecesVolume(d: Dormer, design?: Pick<WindowComponent, "glazing" | "frame">): number {
  const { panes, bars, frame } = windowDivision(d.window, design);
  return rectArea(panes) * PANEL_THICKNESS + rectArea([...frame, ...bars]) * GLAZING_BAR_DEPTH;
}

/** Each part's volume, and the sum the round-trip expects for the dormer's shared Tag. */
export function dormerPartVolumes(
  d: Dormer,
  plane: RoofPlane,
  design?: Pick<WindowComponent, "glazing" | "frame">,
): { front: number; back: number; cheeks: [number, number]; roof: number; window: number } {
  const { hEave, hBack, hHostBack, planDepth, p, q } = dormerHeights(d, plane);
  const wt = d.wallThickness;
  const frontArea = d.width * hEave + (d.roof.kind === "gabled" ? (d.width * (d.width / 2) * Math.tan(q)) / 2 : 0);
  const openingArea = d.window.width * d.window.height;
  const front = (frontArea - openingArea) * wt;
  const backArea =
    d.roof.kind === "shed"
      ? d.width * (hBack - hHostBack)
      : d.width * (hEave - hHostBack) + (d.width * (d.width / 2) * Math.tan(q)) / 2;
  const back = backArea * wt;
  const s0 = wt;
  const s1 = planDepth - wt;
  const height = (s: number): number =>
    d.roof.kind === "shed" ? d.frontHeight + s * Math.tan(q) - s * Math.tan(p) : d.frontHeight - s * Math.tan(p);
  const cheek = ((s1 - s0) * (height(s0) + height(s1)) * wt) / 2;
  const roof = planDepth * d.width * (d.roofThickness / Math.cos(q));
  return { front, back, cheeks: [cheek, cheek], roof, window: windowPiecesVolume(d, design) };
}

/** The dormer's summed volume: its parts do not overlap. */
export const dormerVolume = (
  d: Dormer,
  plane: RoofPlane,
  design?: Pick<WindowComponent, "glazing" | "frame">,
): number => {
  const parts = dormerPartVolumes(d, plane, design);
  return parts.front + parts.back + parts.cheeks[0] + parts.cheeks[1] + parts.roof + parts.window;
};

/** The highest point of the dormer roof's top surface, for the viewer's roof framing. */
export function dormerTop(d: Dormer, plane: RoofPlane): number {
  const { hBack, hRidge, q } = dormerHeights(d, plane);
  const top = d.roof.kind === "shed" ? hBack : hRidge;
  return top + d.roofThickness / Math.cos(q);
}
