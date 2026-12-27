/**
 * How far each storey collection's elements reach: in plan (`footprint`), up (`top`) and down
 * (`bottom`). The ground's plan extent and a storey's top (ground.ts) and the viewer's camera framing
 * (frontend/lib/framing.ts) all iterate this one table, so they measure every collection alike and
 * a new collection fails typecheck here until it says what it reaches. Heights are absolute (mm, on
 * the datum of storey elevation), written as the stages wrote them, so every float is unchanged.
 */
import type { StoreyCollection } from "../schema/kinds.js";
import { isWallOpening } from "../schema/openings.js";
import type { Storey } from "../schema/schema.js";
import { beamBottom, beamFootprint, beamTop } from "./beam.js";
import { canopyBottom, canopyFootprint, canopyTop } from "./canopy.js";
import { surroundBottom, surroundFootprint, surroundTop } from "./surround.js";
import { chimneyBottom, chimneyBounds, chimneyTop } from "./chimney.js";
import { dormerWallTop } from "./dormer.js";
import { downpipeBottom, downpipeFootprint, downpipeTop } from "./downpipe.js";
import { furnishingFootprint, furnishingGeometry } from "./furnishing.js";
import { gutterBottom, gutterFootprint, gutterTop } from "./gutter.js";
import { treeBase, treeFootprint } from "./tree.js";
import { trussBottom, trussFootprint, trussTop } from "./truss.js";
import { wallHeight } from "./wall.js";

/** A collection a measure leaves out, and why. */
type None = `none: ${string}`;

/** A plan point, mm, plan x east and plan y north. */
type PlanPoint = { readonly x: number; readonly y: number };

/** What one storey collection's elements reach. */
export interface CollectionExtent {
  /** The plan points that bound the storey's elements of this collection. */
  footprint: ((s: Storey) => PlanPoint[]) | None;
  /** The heights its elements reach. `byId` finds the storey a stair climbs to. */
  top: ((s: Storey, byId: ReadonlyMap<string, Storey>) => number[]) | None;
  /** The heights of its elements' undersides, below the storey's floor or above it. */
  bottom: ((s: Storey) => number[]) | None;
}

/** The planes of a storey's roofs, which its dormers sit in. */
const roofPlanes = (s: Storey) => (s.roofs ?? []).flatMap((r) => r.planes);

/**
 * What every storey collection reaches, or `none:` and why it reaches nothing of its own. Typed over
 * every collection, so a new one fails typecheck here until it decides.
 */
export const STOREY_EXTENTS = {
  walls: {
    footprint: (s) => s.walls.flatMap((w) => [w.start, w.end]),
    top: (s) => s.walls.map((w) => s.elevation + wallHeight(w)),
    bottom: "none: walls stand on the storey's floor",
  },
  openings: {
    footprint: "none: within their walls",
    // Roof windows sit in their roof, which is measured on its own.
    top: (s) => s.openings.filter(isWallOpening).map((o) => s.elevation + o.sillHeight + o.height),
    bottom: "none: within their walls",
  },
  recesses: {
    footprint: "none: within their walls",
    top: "none: within their walls",
    bottom: "none: within their walls",
  },
  slabs: {
    footprint: (s) => s.slabs.flatMap((sl) => sl.outline),
    top: (s) => s.slabs.map((sl) => s.elevation + sl.elevationOffset),
    bottom: (s) => s.slabs.map((sl) => s.elevation + sl.elevationOffset - sl.thickness),
  },
  rooms: {
    footprint: (s) => s.rooms.flatMap((r) => r.outline),
    top: "none: rooms have no height",
    bottom: "none: rooms have no height",
  },
  stairs: {
    footprint: "none: within the rooms and slabs",
    top: (s, byId) => (s.stairs ?? []).map((st) => byId.get(st.toStoreyId)?.elevation ?? s.elevation),
    bottom: "none: a stair starts on the storey's floor",
  },
  railings: {
    footprint: (s) => (s.railings ?? []).flatMap((r) => [r.start, r.end]),
    top: (s) => (s.railings ?? []).map((r) => s.elevation + Math.max(r.startBase ?? 0, r.endBase ?? 0) + r.height),
    bottom: "none: railings stand on the storey's floor or a base above it",
  },
  beams: {
    footprint: (s) => (s.beams ?? []).flatMap(beamFootprint),
    top: (s) => (s.beams ?? []).map((b) => s.elevation + beamTop(b)),
    bottom: (s) => (s.beams ?? []).map((b) => s.elevation + beamBottom(b)),
  },
  trusses: {
    footprint: (s) => (s.trusses ?? []).flatMap(trussFootprint),
    top: (s) => (s.trusses ?? []).map((t) => s.elevation + trussTop(t)),
    bottom: (s) => (s.trusses ?? []).map((t) => s.elevation + trussBottom(t)),
  },
  gutters: {
    footprint: (s) => (s.gutters ?? []).flatMap(gutterFootprint),
    top: (s) => (s.gutters ?? []).map((g) => s.elevation + gutterTop(g)),
    bottom: (s) => (s.gutters ?? []).map((g) => s.elevation + gutterBottom(g)),
  },
  downpipes: {
    footprint: (s) => (s.downpipes ?? []).flatMap(downpipeFootprint),
    top: (s) => (s.downpipes ?? []).map((d) => s.elevation + downpipeTop(d)),
    bottom: (s) => (s.downpipes ?? []).map((d) => s.elevation + downpipeBottom(d)),
  },
  chimneys: {
    footprint: (s) => (s.chimneys ?? []).flatMap(chimneyBounds),
    top: (s) => (s.chimneys ?? []).map((c) => s.elevation + chimneyTop(c)),
    bottom: (s) => (s.chimneys ?? []).map((c) => s.elevation + chimneyBottom(c)),
  },
  surrounds: {
    footprint: (s) =>
      (s.surrounds ?? []).flatMap((sr) => {
        const wall = s.walls.find((w) => w.id === sr.wallId);
        return wall ? surroundFootprint(wall, sr) : []; // a missing host is a check error
      }),
    top: (s) => (s.surrounds ?? []).map((sr) => s.elevation + surroundTop(sr)),
    bottom: (s) => (s.surrounds ?? []).map((sr) => s.elevation + surroundBottom(sr)),
  },
  canopies: {
    footprint: (s) =>
      (s.canopies ?? []).flatMap((c) => {
        const wall = s.walls.find((w) => w.id === c.wallId);
        return wall ? canopyFootprint(wall, c) : []; // a missing host is a check error
      }),
    top: (s) => (s.canopies ?? []).map((c) => s.elevation + canopyTop(c)),
    bottom: (s) => (s.canopies ?? []).map((c) => s.elevation + canopyBottom(c)),
  },
  furnishings: {
    footprint: (s) => (s.furnishings ?? []).flatMap(furnishingFootprint),
    top: (s) =>
      (s.furnishings ?? []).map((f) => {
        const g = furnishingGeometry(f);
        return s.elevation + g.base + g.size.height;
      }),
    bottom: "none: furnishings stand on the storey's floor or a base above it",
  },
  trees: {
    footprint: (s) => (s.trees ?? []).flatMap(treeFootprint),
    top: (s) => (s.trees ?? []).map((t) => s.elevation + treeBase(t) + t.height),
    bottom: "none: trees stand on the storey's floor or a base above it",
  },
  roofs: {
    footprint: (s) => roofPlanes(s).flatMap((p) => p.outline),
    top: "none: drawn apart from their storey; the viewer adds a drawn roof's top itself",
    bottom: "none: a roof sits above its storey's ceiling",
  },
  dormers: {
    footprint: "none: within the roof",
    // A dormer's walls and window go with its storey; its roof slab goes with the roof.
    top: (s) =>
      (s.dormers ?? []).flatMap((d) => {
        const plane = roofPlanes(s).find((p) => p.id === d.roofPlaneId);
        return plane ? [s.elevation + dormerWallTop(d, plane)] : [];
      }),
    bottom: "none: within the roof",
  },
} satisfies Record<StoreyCollection, CollectionExtent>;

// `Object.keys` is typed `string[]`; the `satisfies` clause makes the keys exactly the collections.
const COLLECTIONS = Object.keys(STOREY_EXTENTS) as StoreyCollection[];

/** Every point of a storey's elements' plan footprints, leaving out the collections `skip` names. */
export function storeyFootprint(s: Storey, skip: ReadonlySet<StoreyCollection> = new Set()): PlanPoint[] {
  return COLLECTIONS.flatMap((c) => {
    const footprint: CollectionExtent["footprint"] = STOREY_EXTENTS[c].footprint;
    return skip.has(c) || typeof footprint !== "function" ? [] : footprint(s);
  });
}

/** Every height a storey's elements reach, leaving out the collections `skip` names. */
export function storeyTops(
  s: Storey,
  byId: ReadonlyMap<string, Storey>,
  skip: ReadonlySet<StoreyCollection> = new Set(),
): number[] {
  return COLLECTIONS.flatMap((c) => {
    const top: CollectionExtent["top"] = STOREY_EXTENTS[c].top;
    return skip.has(c) || typeof top !== "function" ? [] : top(s, byId);
  });
}

/** Every height of a storey's elements' undersides. */
export function storeyBottoms(s: Storey): number[] {
  return COLLECTIONS.flatMap((c) => {
    const bottom: CollectionExtent["bottom"] = STOREY_EXTENTS[c].bottom;
    return typeof bottom === "function" ? bottom(s) : [];
  });
}

/** The plan bounds of some points, or null for none. */
export function planBounds(
  pts: readonly PlanPoint[],
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}
