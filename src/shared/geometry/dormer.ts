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
import { dormerSill } from "./sill.js";
import type { Dormer, RoofPlane, WindowComponent } from "../schema/schema.js";
import type { PrismSolid } from "./prism.js";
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

/** A dormer part: a prism in the shared form the writer extrudes. */
export type DormerSolid = PrismSolid;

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

/** The two cheeks, bounded by the host top and the dormer roof, tapering out where the dormer meets the host roof. */
export function dormerCheeks(d: Dormer, plane: RoofPlane): [DormerSolid, DormerSolid] {
  const { h0, p, q, planDepth } = dormerHeights(d, plane);
  const u = uphill(plane);
  const s0 = d.wallThickness;
  const s1 = planDepth;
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
  // using the back's top-surface height here would lift the whole cheek by hHostBack - h0. Its local
  // x runs from 0 at the back to planDepth - wallThickness at the front, so it spans the same plan
  // range as the start cheek (wallThickness to planDepth).
  const xEnd: Vec3 = opposite(u);
  const backPlan = framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope + d.depth, plane.thickness);
  const at = (x: number): number => planDepth - x;
  const e0 = 0;
  const e1 = planDepth - d.wallThickness;
  const end = {
    id: `${d.id}#cheek-end`,
    origin: { x: backPlan.x, y: backPlan.y, z: h0 },
    x: xEnd,
    y: UP,
    z: cross3(xEnd, UP),
    outline: [v2(e0, bottom(at(e0))), v2(e1, bottom(at(e1))), v2(e1, top(at(e1))), v2(e0, top(at(e0)))],
    depth: d.wallThickness,
  };
  return [start, end];
}

/**
 * How far back, in plan from the front face, a gabled roof's top surface runs before it meets the
 * host's top surface: at its eaves and at its ridge. Between the two it meets the host along a
 * valley on each side, so the ridge runs on into the host roof and nothing is left open above it.
 */
export function gableMeeting(d: Dormer, plane: RoofPlane): { eave: number; ridge: number } {
  const { p, q } = dormerHeights(d, plane);
  const top = d.frontHeight + d.roofThickness / Math.cos(q); // the roof's top surface at the eaves, above h0
  return {
    eave: top / Math.tan(p),
    ridge: (top + (d.width / 2) * Math.tan(q)) / Math.tan(p),
  };
}

/**
 * The dormer roof. A shed roof is one cross-section across the width, extruded up the slope. A
 * gabled roof is its two sides, each a slab lying on its own slope from the eave to the ridge,
 * extruded straight up by its vertical thickness. Each side runs back from the front face as far as
 * the host's top surface: to the eave's meeting at its eave and the ridge's at its ridge, so its
 * back edge is the valley where it meets the host roof. Behind the cheeks the slabs' undersides
 * dip into the host roof; their top surfaces meet the host's along the valley.
 */
export function dormerRoof(d: Dormer, plane: RoofPlane): DormerSolid[] {
  const { h0, planDepth, q } = dormerHeights(d, plane);
  const depth = d.roofThickness / Math.cos(q);
  const u = uphill(plane);
  const along = planeFrame(plane).x;
  if (d.roof.kind === "shed") {
    const back = dormerHeights(d, plane).hBack - h0;
    return [
      {
        id: `${d.id}#roof`,
        origin: framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope, plane.thickness),
        x: u,
        y: UP,
        z: cross3(u, UP),
        outline: [v2(0, d.frontHeight), v2(planDepth, back), v2(planDepth, back + depth), v2(0, d.frontHeight + depth)],
        depth: d.width,
      },
    ];
  }
  const meet = gableMeeting(d, plane);
  const slope = d.width / 2 / Math.cos(q); // eave to ridge, on the slope
  const side = (name: "start" | "end", edge: number, inward: Vec3): DormerSolid => {
    const base = framePoint(plane, edge, d.offsetUpSlope, plane.thickness);
    // Up the side's slope, from its eave towards the ridge.
    const y: Vec3 = {
      x: nz(inward.x * Math.cos(q)),
      y: nz(inward.y * Math.cos(q)),
      z: nz(Math.sin(q)),
    };
    // Back from the front face along x, flipped where that would point the profile's normal down.
    const flip = cross3(u, y).z < 0;
    const x = flip ? opposite(u) : u;
    const z = cross3(x, y);
    const s = flip ? -1 : 1;
    return {
      id: `${d.id}#roof-${name}`,
      origin: { x: base.x, y: base.y, z: base.z + d.frontHeight },
      x,
      y,
      z,
      outline: [v2(0, 0), v2(s * meet.eave, 0), v2(s * meet.ridge, slope), v2(0, slope)],
      depth,
      direction: { x: 0, y: Math.sin(q), z: Math.cos(q) },
    };
  };
  return [
    side("start", d.offsetAlongEaves, { x: along.x, y: along.y, z: 0 }),
    side("end", d.offsetAlongEaves + d.width, opposite({ x: along.x, y: along.y, z: 0 })),
  ];
}

/**
 * The rectangle the whole dormer covers on its plane, in the plane's frame: its opening, run on up
 * the slope for a gabled roof as far as its ridge meets the host's top surface. It bounds the
 * valleys, so it is a little larger than the roof's own footprint either side of the ridge.
 */
export function dormerFootprintRect(d: Dormer, plane: RoofPlane): { x0: number; x1: number; y0: number; y1: number } {
  const rect = dormerOpeningRect(d);
  if (d.roof.kind !== "gabled") return rect;
  const ridge = d.offsetUpSlope + gableMeeting(d, plane).ridge / Math.cos(dormerHeights(d, plane).p);
  return { ...rect, y1: Math.max(rect.y1, ridge) };
}

/** The derived part ids, all extending the dormer id so they cannot collide with model ids. */
export const dormerPartIds = (d: Dormer) => ({
  front: `${d.id}#front`,
  cheekStart: `${d.id}#cheek-start`,
  cheekEnd: `${d.id}#cheek-end`,
  roof: `${d.id}#roof`,
  window: `${d.id}#window`,
});

const rectArea = (rs: readonly Rect[]): number => rs.reduce((a, r) => a + r.w * r.h, 0);

/** The volume of the window's panes, frame, bars and external sill, as a wall window's. */
function windowPiecesVolume(d: Dormer, design?: Pick<WindowComponent, "glazing" | "frame">): number {
  const { panes, bars, frame } = windowDivision(d.window, design);
  return (
    rectArea(panes) * PANEL_THICKNESS + rectArea([...frame, ...bars]) * GLAZING_BAR_DEPTH + (dormerSill(d)?.volume ?? 0)
  );
}

/** Each part's volume, and the sum the round-trip expects for the dormer's shared Tag. */
export function dormerPartVolumes(
  d: Dormer,
  plane: RoofPlane,
  design?: Pick<WindowComponent, "glazing" | "frame">,
): { front: number; cheeks: [number, number]; roof: number; window: number } {
  const { hEave, planDepth, p, q } = dormerHeights(d, plane);
  const wt = d.wallThickness;
  const frontArea = d.width * hEave + (d.roof.kind === "gabled" ? (d.width * (d.width / 2) * Math.tan(q)) / 2 : 0);
  const openingArea = d.window.width * d.window.height;
  const front = (frontArea - openingArea) * wt;
  const s0 = wt;
  const s1 = planDepth;
  const height = (s: number): number =>
    d.roof.kind === "shed" ? d.frontHeight + s * Math.tan(q) - s * Math.tan(p) : d.frontHeight - s * Math.tan(p);
  const cheek = ((s1 - s0) * (height(s0) + height(s1)) * wt) / 2;
  // A gabled roof's two sides are trapezoids in plan, from the eave's meeting to the ridge's.
  const plan =
    d.roof.kind === "gabled"
      ? (() => {
          const meet = gableMeeting(d, plane);
          return d.width * ((meet.eave + meet.ridge) / 2);
        })()
      : planDepth * d.width;
  const roof = plan * (d.roofThickness / Math.cos(q));
  return { front, cheeks: [cheek, cheek], roof, window: windowPiecesVolume(d, design) };
}

/** The dormer's summed volume: its parts do not overlap. */
export const dormerVolume = (
  d: Dormer,
  plane: RoofPlane,
  design?: Pick<WindowComponent, "glazing" | "frame">,
): number => {
  const parts = dormerPartVolumes(d, plane, design);
  return parts.front + parts.cheeks[0] + parts.cheeks[1] + parts.roof + parts.window;
};

/** The highest point of the dormer's walls, without its roof slab: the gable ridge or the shed back eave. */
export function dormerWallTop(d: Dormer, plane: RoofPlane): number {
  const { hBack, hRidge } = dormerHeights(d, plane);
  return d.roof.kind === "gabled" ? hRidge : hBack;
}

/** The highest point of the dormer roof's top surface, for the viewer's roof framing. */
export function dormerTop(d: Dormer, plane: RoofPlane): number {
  const { hBack, hRidge, q } = dormerHeights(d, plane);
  const top = d.roof.kind === "shed" ? hBack : hRidge;
  return top + d.roofThickness / Math.cos(q);
}
