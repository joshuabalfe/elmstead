import { openingExtent } from "../../shared/geometry/opening.js";
import { doorBodyDepth, isFramed, roomSides } from "../../shared/geometry/door.js";
import { ARCH_SEGMENTS, archGeometry, archTopAt } from "../../shared/geometry/arch.js";
import { pieceArea, windowDivision, windowFrameWidth } from "../../shared/geometry/window.js";
import { CUT_HEIGHT } from "../../shared/render/style.js";
import { beamRun } from "../../shared/geometry/beam.js";
import { chimneyRun } from "../../shared/geometry/chimney.js";
import { gutterRun } from "../../shared/geometry/gutter.js";
import { dormerFootprintRect, dormerHeights, dormerOpeningRect, gableMeeting } from "../../shared/geometry/dormer.js";
import {
  centroid,
  convexOverlap,
  distanceToOutline,
  polygonProblems,
  polygonsOverlap,
  rectOutside,
  rectsOverlap,
} from "../../shared/geometry/polygon.js";
import { furnishingFootprint } from "../../shared/geometry/furnishing.js";
import { railingRun } from "../../shared/geometry/railing.js";
import {
  eavesLength,
  profileOutline,
  roofWindowRect,
  sharedEdges,
  topProfileOutline,
  undersideAt,
} from "../../shared/geometry/roof.js";
import { flightDirection, flightRun, stairFootprints, winderFrame } from "../../shared/geometry/stair.js";
import {
  faceOffsets,
  wallDirection,
  wallLength,
  wallSegmentFootprint,
  wallTopAt,
  wallTopMin,
} from "../../shared/geometry/wall.js";
import { cross, dot, perpLeft, toVec, vadd, vscale, vsub, type Vec } from "../../shared/geometry/vec.js";
import { contextGroupId, OTHER_CONTEXT_GROUP } from "../../shared/geometry/placement.js";
import { streetRunLength } from "../../shared/render/street.js";
import { STREET_LABEL } from "../../shared/render/style.js";
import { idNodes, type StoreyCollection } from "../../shared/schema/ids.js";
import { isRoofWindow, isWallOpening } from "../../shared/schema/openings.js";
import type {
  BuildingModel,
  Canopy,
  Recess,
  Surround,
  Downpipe,
  Gutter,
  WallOpening,
  Polygon,
  Stair,
  StairFlight,
  StairWinder,
  Storey,
  Wall,
  Window,
  WindowComponent,
} from "../../shared/schema/schema.js";
import { checkComponents } from "./components.js";
import type { Issue } from "./issue.js";

const isComponent = (kind: string): boolean => kind === "door component" || kind === "window component";

/** mm; wall lengths are square roots of integer coordinates, so lengths and offsets compare with a margin. */
const GEOMETRY_TOLERANCE = 1e-6;

/** Whether two ranges overlap by more than the tolerance: ranges that only touch at an edge do not. */
const rangesOverlap = (a0: number, a1: number, b0: number, b1: number): boolean =>
  a0 < b1 - GEOMETRY_TOLERANCE && b0 < a1 - GEOMETRY_TOLERANCE;

/** How far (mm) a box over [from, to] along a wall, `height` tall from `sill`, rises above the wall's lowest top edge there. */
const riseAboveWallTop = (wall: Wall, from: number, to: number, sill: number, height: number): number =>
  sill + height - wallTopMin(wall, from, to);

/**
 * An arched window's own checks: it fits its wall by the arc (not the bounding box, so an apex under a
 * gable peak passes), its head leaves glass in every top-row pane and clears the frame, and its
 * springing sits at or above the plan cut so the plan section stays in the rectangular body (v1).
 */
function archedOpeningIssues(o: Window, wall: Wall, design?: WindowComponent): Issue[] {
  const issues: Issue[] = [];
  const rise = o.arch!.rise;
  const a = archGeometry(o.width, o.height, rise);
  let above = -Infinity;
  for (let i = 0; i <= ARCH_SEGMENTS; i++) {
    const x = (o.width * i) / ARCH_SEGMENTS;
    above = Math.max(above, o.sillHeight + archTopAt(a, x) - wallTopAt(wall, o.offsetAlongWall + x));
  }
  if (above > GEOMETRY_TOLERANCE)
    issues.push({ level: "ERROR", id: o.id, message: `arched opening is ${Math.round(above)} mm above the wall top` });
  const f = windowFrameWidth(design);
  if (rise < f - GEOMETRY_TOLERANCE)
    issues.push({
      level: "ERROR",
      id: o.id,
      message: `arched head rise ${rise} mm does not clear its ${f} mm frame`,
    });
  const division = windowDivision(o, design);
  const topZ = Math.max(...division.panes.map((p) => p.z + p.h));
  for (const p of division.panes)
    if (
      Math.abs(p.z + p.h - topZ) < GEOMETRY_TOLERANCE &&
      pieceArea(division, p, division.innerArch ?? division.arch) <= GEOMETRY_TOLERANCE
    )
      issues.push({ level: "ERROR", id: o.id, message: "arched head leaves no glass in a top-row pane" });
  const springing = o.sillHeight + o.height - rise;
  if (springing < CUT_HEIGHT - GEOMETRY_TOLERANCE)
    issues.push({
      level: "ERROR",
      id: o.id,
      message: `arched window's springing (${Math.round(springing)} mm) is below the plan cut (${CUT_HEIGHT} mm); v1 needs it at or above the cut`,
    });
  return issues;
}

/** Ids are the GlobalId keyspace: a duplicate anywhere in the model would collide in IFC. */
export function checkIds(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, string>();
  for (const {
    kind,
    element: { id },
  } of idNodes(model)) {
    const first = seen.get(id);
    if (first === undefined) {
      seen.set(id, kind);
      continue;
    }
    const message =
      isComponent(first) && isComponent(kind)
        ? "component id is used twice"
        : first === kind
          ? `id is used by two ${kind}s`
          : `id is used by a ${first} and a ${kind}`;
    issues.push({ level: "ERROR", id, message });
  }
  return issues;
}

/**
 * Context groups are told apart by their identifier (`contextGroupId`), which is what the viewer's URL and the
 * IFC name them by, so two different names that give one identifier are one group by two names.
 */
export function checkContextGroups(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const names = new Map<string, string>();
  for (const { id, group } of model.context ?? []) {
    const name = group ?? OTHER_CONTEXT_GROUP;
    const identifier = contextGroupId(group);
    const first = names.get(identifier);
    if (first === undefined) names.set(identifier, name);
    else if (first !== name)
      issues.push({
        level: "ERROR",
        id,
        message: `group "${name}" has the same identifier, ${identifier}, as group "${first}"`,
      });
  }
  return issues;
}

/**
 * Streets are annotations outside the storey collections: their ids share the model's id keyspace,
 * and each name must fit its carriageway run at the label's letter height.
 */
export function checkStreets(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const seen = new Map<string, string>();
  for (const {
    kind,
    element: { id },
  } of idNodes(model))
    seen.set(id, kind);
  for (const street of model.streets ?? []) {
    const first = seen.get(street.id);
    if (first === undefined) seen.set(street.id, "street");
    else
      issues.push({
        level: "ERROR",
        id: street.id,
        message: first === "street" ? "id is used by two streets" : `id is used by a ${first} and a street`,
      });
    const run = streetRunLength(street);
    const height = street.width * STREET_LABEL.heightShare;
    const needed = street.name.length * STREET_LABEL.charWidth * height;
    if (needed > run + GEOMETRY_TOLERANCE)
      issues.push({
        level: "ERROR",
        id: street.id,
        message: `street name does not fit its run of ${Math.round(run)} mm`,
      });
  }
  return issues;
}

export function checkRailings(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    for (const r of storey.railings ?? []) {
      if (railingRun(r) === 0)
        issues.push({ level: "ERROR", id: r.id, message: "zero-length railing cannot be written to IFC" });
    }
  }
  return issues;
}

/** A furnishing may touch a wall but not stand in it: its footprint must not overlap a wall body on its storey. */
export function checkFurnishings(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    const bodies = storey.walls
      .filter((w) => wallLength(w) > 0)
      .map((w) => ({ id: w.id, body: wallSegmentFootprint(w, 0, wallLength(w)) }));
    for (const f of storey.furnishings ?? []) {
      const footprint = furnishingFootprint(f);
      for (const { id, body } of bodies)
        if (convexOverlap(footprint, body))
          issues.push({ level: "ERROR", id: f.id, message: `${f.kind} overlaps the body of ${id}` });
    }
  }
  return issues;
}

/** Roof planes meeting at a shared edge must agree in height there, within this, mm. */
export const ROOF_EDGE_TOLERANCE = 1;

/**
 * A plane's eaves line must have a length, to give the slope a direction. Within one roof, two planes
 * sharing an outline edge must meet at the same underside height along it: a mistyped pitch or eaves
 * height at a ridge or hip shows as a step. Planes of different roofs are not compared.
 */
export function checkRoofs(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    for (const roof of storey.roofs ?? []) {
      const flat = new Set<string>();
      for (const p of roof.planes)
        if (eavesLength(p) === 0) {
          flat.add(p.id);
          issues.push({
            level: "ERROR",
            id: p.id,
            message: "eaves line has no length, so it gives the slope no direction",
          });
        }
      for (const { earlier, later, a, b } of sharedEdges(roof)) {
        if (flat.has(earlier.id) || flat.has(later.id)) continue;
        const gap = Math.max(
          Math.abs(undersideAt(later, a) - undersideAt(earlier, a)),
          Math.abs(undersideAt(later, b) - undersideAt(earlier, b)),
        );
        if (gap > ROOF_EDGE_TOLERANCE)
          issues.push({
            level: "ERROR",
            id: later.id,
            message: `does not meet ${earlier.id} along their shared edge: the undersides differ by ${Math.round(gap)} mm`,
          });
      }
    }
  }
  return issues;
}

/**
 * Roof windows sit in a roof plane on their own storey, within its outline at both faces, and two on
 * one plane do not overlap. The cut is square to the slope and the plane's edges are plumb, so the
 * underside and the top surface (its profile moved thickness × tan(pitch) up the slope) bound it.
 */
export function checkRoofWindows(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const tolerance = 1e-6;
  for (const storey of model.storeys) {
    const planes = new Map((storey.roofs ?? []).flatMap((r) => r.planes).map((p) => [p.id, p]));
    const placed: { id: string; plane: string; rect: ReturnType<typeof roofWindowRect> }[] = [];
    for (const w of storey.openings.filter(isRoofWindow)) {
      const plane = planes.get(w.roofPlaneId);
      if (!plane) {
        issues.push({
          level: "ERROR",
          id: w.id,
          message: `roofPlaneId ${w.roofPlaneId} is not a roof plane on this storey`,
        });
        continue;
      }
      if (eavesLength(plane) === 0) continue; // reported by checkRoofs
      const rect = roofWindowRect(w);
      placed.push({ id: w.id, plane: plane.id, rect });
      for (const [face, outline] of [
        ["underside", profileOutline(plane)],
        ["top surface", topProfileOutline(plane)],
      ] as const) {
        const out = rectOutside(rect, outline, tolerance);
        if (out > tolerance)
          issues.push({
            level: "ERROR",
            id: w.id,
            message: `leaves its plane's ${face} by ${Math.round(out)} mm`,
          });
      }
    }
    for (const d of storey.dormers ?? []) {
      const plane = planes.get(d.roofPlaneId);
      if (!plane || eavesLength(plane) === 0) continue;
      // The whole dormer, so a roof window under a gabled roof behind the opening is caught.
      placed.push({ id: d.id, plane: plane.id, rect: dormerFootprintRect(d, plane) });
    }
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++) {
        const [a, b] = [placed[i]!, placed[j]!];
        if (a.plane !== b.plane || !rectsOverlap(a.rect, b.rect, tolerance)) continue;
        issues.push({ level: "ERROR", id: a.id, message: `overlaps ${b.id} on ${a.plane}` });
        issues.push({ level: "ERROR", id: b.id, message: `overlaps ${a.id} on ${a.plane}` });
      }
  }
  return issues;
}

/**
 * Dormers sit on a roof plane on their own storey, their opening fits at both faces, their roof's
 * lowest back edge meets the host top surface so they run into the roof (there is no back wall),
 * their depth leaves room for the cheeks, and their window fits the front wall. Dormer openings
 * join roof windows in the overlap check.
 */
export function checkDormers(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const tolerance = 1e-6;
  for (const storey of model.storeys) {
    const planes = new Map((storey.roofs ?? []).flatMap((r) => r.planes).map((p) => [p.id, p]));
    for (const d of storey.dormers ?? []) {
      const plane = planes.get(d.roofPlaneId);
      if (!plane) {
        issues.push({
          level: "ERROR",
          id: d.id,
          message: `roofPlaneId ${d.roofPlaneId} is not a roof plane on this storey`,
        });
        continue;
      }
      if (eavesLength(plane) === 0) continue; // reported by checkRoofs
      const rect = dormerOpeningRect(d);
      for (const [face, outline] of [
        ["underside", profileOutline(plane)],
        ["top surface", topProfileOutline(plane)],
      ] as const) {
        const out = rectOutside(rect, outline, tolerance);
        if (out > tolerance)
          issues.push({
            level: "ERROR",
            id: d.id,
            message: `leaves its plane's ${face} by ${Math.round(out)} mm`,
          });
      }
      const h = dormerHeights(d, plane);
      const lowestBack = d.roof.kind === "shed" ? h.hBack : h.hEave;
      const gap = lowestBack - h.hHostBack;
      if (Math.abs(gap) > 1)
        issues.push({
          level: "ERROR",
          id: d.id,
          message: `its roof does not meet the host roof at its back: the lowest back edge is ${Math.round(
            Math.abs(gap),
          )} mm ${gap > 0 ? "above" : "below"} it`,
        });
      // A gabled roof runs on behind the opening until its ridge meets the host's top surface, so
      // that meeting must be on the plane: below its ridge, and inside its outline.
      if (d.roof.kind === "gabled") {
        const centre = d.offsetAlongEaves + d.width / 2;
        const y = d.offsetUpSlope + gableMeeting(d, plane).ridge / Math.cos(h.p);
        const out = rectOutside({ x0: centre, x1: centre, y0: y, y1: y }, topProfileOutline(plane), tolerance);
        if (out > tolerance)
          issues.push({
            level: "ERROR",
            id: d.id,
            message: `its ridge meets the host roof ${Math.round(out)} mm beyond its plane's top surface`,
          });
      }
      if (h.planDepth - d.wallThickness <= tolerance)
        issues.push({
          level: "ERROR",
          id: d.id,
          message: "its depth leaves no room behind its front wall",
        });
      if (d.window.width - (d.width - 2 * d.wallThickness) > tolerance)
        issues.push({
          level: "ERROR",
          id: d.id,
          message: "its window is wider than its front wall",
        });
      if (d.window.sillHeight + d.window.height - d.frontHeight > tolerance)
        issues.push({
          level: "ERROR",
          id: d.id,
          message: "its window is taller than its front wall",
        });
    }
  }
  return issues;
}

export function checkWalls(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const tolerance = GEOMETRY_TOLERANCE;
  for (const storey of model.storeys) {
    for (const w of storey.walls) {
      const length = wallLength(w);
      if (length === 0) issues.push({ level: "ERROR", id: w.id, message: "zero-length wall cannot be written to IFC" });
      if (w.profile) {
        const first = w.profile[0]!.along;
        const last = w.profile[w.profile.length - 1]!.along;
        if (Math.abs(first) > tolerance || Math.abs(last - length) > tolerance) {
          issues.push({ level: "ERROR", id: w.id, message: "profile must span the wall from along 0 to its length" });
        }
      }
    }
  }
  return issues;
}

/** Openings must sit wholly inside a wall on their own storey, and two openings may not cut the same volume. */
export function checkOpenings(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const tolerance = GEOMETRY_TOLERANCE;
  for (const storey of model.storeys) {
    const walls = new Map(storey.walls.map((w) => [w.id, w]));
    const hosted = new Map<string, { opening: WallOpening; wall: Wall; faces: [number, number][] }>();
    for (const opening of storey.openings.filter(isWallOpening)) {
      if (opening.kind === "door" && opening.doorway && (opening.componentId || opening.swing)) {
        issues.push({ level: "ERROR", id: opening.id, message: "a doorway has no component or swing" });
      }
      const wall = walls.get(opening.wallId);
      if (!wall) {
        issues.push({
          level: "ERROR",
          id: opening.id,
          message: `wallId ${opening.wallId} is not a wall on this storey`,
        });
        continue;
      }
      // A door's leaf set back from a face must still stand inside the wall.
      if (opening.kind === "door" && opening.leafAt) {
        const design = model.components?.doors.find((c) => c.id === opening.componentId);
        const body = doorBodyDepth(isFramed(design));
        const reach = (opening.leafAt.setback ?? 0) + body;
        if (reach > wall.thickness)
          issues.push({
            level: "ERROR",
            id: opening.id,
            message: `its leaf, ${opening.leafAt.setback ?? 0} mm back from the ${opening.leafAt.face} face and ${body} mm deep, stands ${reach - wall.thickness} mm outside the ${wall.thickness} mm wall`,
          });
      }
      const length = wallLength(wall);
      if (length === 0) continue; // reported by checkWalls
      // A splayed reveal is widest at its face, so that is where it must still fit.
      const faces = (["left", "right"] as const).map((face) => openingExtent(wall, opening, face));
      hosted.set(opening.id, { opening, wall, faces });
      const pastStart = Math.max(...faces.map(([from]) => -from));
      if (pastStart > tolerance)
        issues.push({
          level: "ERROR",
          id: opening.id,
          message: `opening is ${Math.round(pastStart)} mm past the wall start`,
        });
      const pastEnd = Math.max(...faces.map(([, to]) => to - length));
      if (pastEnd > tolerance)
        issues.push({
          level: "ERROR",
          id: opening.id,
          message: `opening is ${Math.round(pastEnd)} mm past the wall end`,
        });
      if (opening.kind === "window" && opening.arch) {
        const design = opening.componentId
          ? model.components?.windows?.find((c) => c.id === opening.componentId)
          : undefined;
        issues.push(...archedOpeningIssues(opening, wall, design));
      } else {
        const aboveTop = riseAboveWallTop(
          wall,
          opening.offsetAlongWall,
          opening.offsetAlongWall + opening.width,
          opening.sillHeight,
          opening.height,
        );
        if (aboveTop > tolerance)
          issues.push({
            level: "ERROR",
            id: opening.id,
            message: `opening is ${Math.round(aboveTop)} mm above the wall top`,
          });
      }
    }
    const list = [...hosted.values()];
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
        if (a.opening.wallId !== b.opening.wallId) continue;
        // Outlines only widen towards a face, so two that meet anywhere in one half of the wall meet at its face.
        const along = a.faces.some(([a0, a1], i) => rangesOverlap(a0, a1, ...b.faces[i]!));
        const up =
          a.opening.sillHeight < b.opening.sillHeight + b.opening.height &&
          b.opening.sillHeight < a.opening.sillHeight + a.opening.height;
        if (!along || !up) continue;
        issues.push({ level: "ERROR", id: a.opening.id, message: `opening overlaps ${b.opening.id}` });
        issues.push({ level: "ERROR", id: b.opening.id, message: `opening overlaps ${a.opening.id}` });
      }
    }
  }
  return issues;
}

/** A recess on a hosted wall: inside the wall's length, below its top edge, and short of its far face. */
function recessFit(recess: Recess, wall: Wall): Issue[] {
  const issues: Issue[] = [];
  const end = recess.offsetAlongWall + recess.width;
  const pastEnd = end - wallLength(wall);
  if (pastEnd > GEOMETRY_TOLERANCE)
    issues.push({ level: "ERROR", id: recess.id, message: `recess is ${Math.round(pastEnd)} mm past the wall end` });
  const aboveTop = riseAboveWallTop(wall, recess.offsetAlongWall, end, recess.sillHeight, recess.height);
  if (aboveTop > GEOMETRY_TOLERANCE)
    issues.push({ level: "ERROR", id: recess.id, message: `recess is ${Math.round(aboveTop)} mm above the wall top` });
  if (recess.depth >= wall.thickness)
    issues.push({
      level: "ERROR",
      id: recess.id,
      message: `recess is as deep as its ${wall.thickness} mm wall (${recess.depth} mm); a hole right through a wall is an opening`,
    });
  return issues;
}

/** Two recesses in one face of a wall may not cut the same volume. The later one is reported, naming the earlier. */
function recessOverlaps(recesses: readonly Recess[]): Issue[] {
  const issues: Issue[] = [];
  const byFace = new Map<string, Recess[]>();
  for (const recess of recesses) {
    const key = `${recess.wallId}:${recess.face}`;
    const earlier = byFace.get(key) ?? [];
    for (const other of earlier)
      if (
        rangesOverlap(
          other.offsetAlongWall,
          other.offsetAlongWall + other.width,
          recess.offsetAlongWall,
          recess.offsetAlongWall + recess.width,
        ) &&
        rangesOverlap(
          other.sillHeight,
          other.sillHeight + other.height,
          recess.sillHeight,
          recess.sillHeight + recess.height,
        )
      )
        issues.push({ level: "ERROR", id: recess.id, message: `recess overlaps ${other.id}` });
    byFace.set(key, [...earlier, recess]);
  }
  return issues;
}

/** A recess may not cut the same volume as an opening on its wall, which goes through both faces. */
function recessOpeningClashes(
  hosted: readonly { recess: Recess; wall: Wall }[],
  openings: readonly WallOpening[],
): Issue[] {
  const issues: Issue[] = [];
  const reachByWall = new Map<string, { opening: WallOpening; from: number; to: number }[]>();
  for (const { wall } of hosted) {
    if (reachByWall.has(wall.id)) continue;
    reachByWall.set(
      wall.id,
      openings
        .filter((opening) => opening.wallId === wall.id)
        .map((opening) => {
          // A splay is widest at a face, so the opening's reach is its widest extent at either face.
          const extents = (["left", "right"] as const).map((face) => openingExtent(wall, opening, face));
          return {
            opening,
            from: Math.min(...extents.map(([from]) => from)),
            to: Math.max(...extents.map(([, to]) => to)),
          };
        }),
    );
  }
  for (const { recess, wall } of hosted)
    for (const { opening, from, to } of reachByWall.get(wall.id) ?? [])
      if (
        rangesOverlap(recess.offsetAlongWall, recess.offsetAlongWall + recess.width, from, to) &&
        rangesOverlap(
          recess.sillHeight,
          recess.sillHeight + recess.height,
          opening.sillHeight,
          opening.sillHeight + opening.height,
        )
      )
        issues.push({ level: "ERROR", id: recess.id, message: `recess overlaps ${opening.id}` });
  return issues;
}

/**
 * A recess must stand on a wall of its own storey, lie inside the wall's length and below its top
 * edge, and stop short of the wall's far face: a hole right through is an opening. It may not cut
 * the same volume as another recess in the same face, or as an opening, which goes through both.
 */
export function checkRecesses(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    const walls = new Map(storey.walls.map((w) => [w.id, w]));
    const hosted: { recess: Recess; wall: Wall }[] = [];
    for (const recess of storey.recesses ?? []) {
      const wall = walls.get(recess.wallId);
      if (!wall) {
        issues.push({ level: "ERROR", id: recess.id, message: `wallId ${recess.wallId} is not a wall on this storey` });
        continue;
      }
      if (wallLength(wall) === 0) continue; // reported by checkWalls
      hosted.push({ recess, wall });
      issues.push(...recessFit(recess, wall));
    }
    issues.push(...recessOverlaps(hosted.map(({ recess }) => recess)));
    issues.push(...recessOpeningClashes(hosted, storey.openings.filter(isWallOpening)));
  }
  return issues;
}

/** A canopy's corbel runs along its wall: one inset from each end of the board. */
function corbelRuns(c: Canopy): [number, number][] {
  if (!c.corbels) return [];
  const { width, inset } = c.corbels;
  const x0 = c.offsetAlongWall;
  const x1 = c.offsetAlongWall + c.width;
  return [
    [x0 + inset, x0 + inset + width],
    [x1 - inset - width, x1 - inset],
  ];
}

/**
 * A canopy fits its wall: its run within the wall's length, its board top below the wall's top edge
 * over that run, its face an outside one, and its silhouette — the board's band and each corbel's
 * rectangle — clear of every opening and recess on that face. The facade continues across storeys,
 * so the silhouette is also tested against the openings and recesses of every storey whose wall
 * lies on the same plan line and face: a hood hanging below its own floor stands over them.
 */
function canopyFit(c: Canopy, wall: Wall, storey: Storey, storeys: readonly Storey[]): Issue[] {
  const issues: Issue[] = [];
  const end = c.offsetAlongWall + c.width;
  const pastEnd = end - wallLength(wall);
  if (pastEnd > GEOMETRY_TOLERANCE)
    issues.push({ level: "ERROR", id: c.id, message: `canopy is ${Math.round(pastEnd)} mm past the wall end` });
  const belowTop = wallTopMin(wall, c.offsetAlongWall, end) - (c.bottom + c.depth);
  if (belowTop <= GEOMETRY_TOLERANCE)
    issues.push({
      level: "ERROR",
      id: c.id,
      message: `canopy top is not below the wall top over its run (${Math.round(belowTop)} mm of wall above it)`,
    });
  // roomSides reads one point; sample the run at its ends and middle so a room beside only part
  // of it is still caught.
  const probes = [c.offsetAlongWall + 1, c.offsetAlongWall + c.width / 2, end - 1];
  if (probes.some((along) => roomSides(wall, { offsetAlongWall: along, width: 0 }, storey.rooms)[c.face]))
    issues.push({ level: "ERROR", id: c.id, message: `canopy face is not an outside face: a room lies beside it` });
  const runs: { what: string; from: number; to: number; bottom: number; top: number }[] = [
    { what: "canopy", from: c.offsetAlongWall, to: end, bottom: c.bottom, top: c.bottom + c.depth },
    ...corbelRuns(c).map(([from, to]) => ({
      what: "canopy corbel",
      from,
      to,
      bottom: c.bottom - c.corbels!.drop,
      top: c.bottom,
    })),
  ];
  for (const opening of storey.openings.filter(isWallOpening)) {
    if (opening.wallId !== wall.id) continue;
    const [from, to] = openingExtent(wall, opening, c.face);
    for (const run of runs)
      if (
        rangesOverlap(run.from, run.to, from, to) &&
        rangesOverlap(run.bottom, run.top, opening.sillHeight, opening.sillHeight + opening.height)
      )
        issues.push({ level: "ERROR", id: c.id, message: `${run.what} overlaps opening ${opening.id}` });
  }
  for (const recess of storey.recesses ?? []) {
    if (recess.wallId !== wall.id || recess.face !== c.face) continue;
    for (const run of runs)
      if (
        rangesOverlap(run.from, run.to, recess.offsetAlongWall, recess.offsetAlongWall + recess.width) &&
        rangesOverlap(run.bottom, run.top, recess.sillHeight, recess.sillHeight + recess.height)
      )
        issues.push({ level: "ERROR", id: c.id, message: `${run.what} overlaps recess ${recess.id}` });
  }
  // The same face on another storey: walls collinear with this one carry the facade on, so their
  // openings and recesses come into this wall's frame (along by the start's shift, up by the
  // elevation difference) and meet the same silhouette.
  const dir = wallDirection(wall);
  for (const other of storeys) {
    const rise = other.elevation - storey.elevation;
    for (const w2 of other.walls) {
      if (w2 === wall) continue;
      const dir2 = wallDirection(w2);
      if (Math.abs(cross(dir, dir2)) > 1e-6) continue;
      const d0 = vsub(w2.start, wall.start);
      const d1 = vsub(w2.end, wall.start);
      if (Math.abs(cross(dir, d0)) > GEOMETRY_TOLERANCE || Math.abs(cross(dir, d1)) > GEOMETRY_TOLERANCE) continue;
      const shift = dot(d0, dir);
      const face2 = dot(dir, dir2) > 0 ? c.face : c.face === "left" ? "right" : "left";
      for (const opening of other.openings.filter(isWallOpening)) {
        if (opening.wallId !== w2.id) continue;
        const [from, to] = openingExtent(w2, opening, face2);
        const sill = opening.sillHeight + rise;
        for (const run of runs)
          if (
            rangesOverlap(run.from, run.to, from + shift, to + shift) &&
            rangesOverlap(run.bottom, run.top, sill, sill + opening.height)
          )
            issues.push({ level: "ERROR", id: c.id, message: `${run.what} overlaps opening ${opening.id}` });
      }
      for (const recess of other.recesses ?? []) {
        if (recess.wallId !== w2.id || recess.face !== face2) continue;
        const sill = recess.sillHeight + rise;
        for (const run of runs)
          if (
            rangesOverlap(
              run.from,
              run.to,
              recess.offsetAlongWall + shift,
              recess.offsetAlongWall + recess.width + shift,
            ) &&
            rangesOverlap(run.bottom, run.top, sill, sill + recess.height)
          )
            issues.push({ level: "ERROR", id: c.id, message: `${run.what} overlaps recess ${recess.id}` });
      }
    }
  }
  return issues;
}

/** A canopy's corbels fit under its board and do not project past it. */
function canopyCorbelsFit(c: Canopy): Issue[] {
  const issues: Issue[] = [];
  if (!c.corbels) return issues;
  const { width, inset, projection } = c.corbels;
  if (2 * inset + 2 * width > c.width + GEOMETRY_TOLERANCE)
    issues.push({
      level: "ERROR",
      id: c.id,
      message: `canopy corbels do not fit: two insets and two corbels are wider than the board`,
    });
  if (projection > c.projection + GEOMETRY_TOLERANCE)
    issues.push({
      level: "ERROR",
      id: c.id,
      message: `canopy corbels project ${Math.round(projection - c.projection)} mm past the board`,
    });
  return issues;
}

/** A surround's strips: two jambs, the head, and a bottom band when the inner rectangle is above the floor. */
function surroundStrips(s: Surround): { what: string; from: number; to: number; bottom: number; top: number }[] {
  const x0 = s.offsetAlongWall - s.bandWidth;
  const x1 = s.offsetAlongWall + s.width + s.bandWidth;
  const head = s.sillHeight + s.height;
  const strips = [
    { what: "surround jamb", from: x0, to: s.offsetAlongWall, bottom: s.sillHeight, top: head },
    { what: "surround jamb", from: s.offsetAlongWall + s.width, to: x1, bottom: s.sillHeight, top: head },
    { what: "surround head", from: x0, to: x1, bottom: head, top: head + s.bandWidth },
  ];
  if (s.sillHeight > 0)
    strips.push({ what: "surround bottom", from: x0, to: x1, bottom: s.sillHeight - s.bandWidth, top: s.sillHeight });
  return strips;
}

/**
 * A surround fits its wall: its inner rectangle within the wall's length (the band may run past the
 * wall's ends into an adjoining wall), its face an outside one, and its strips clear of every
 * opening and recess on that face — touching an opening's edge is the band framing it.
 */
function surroundFit(s: Surround, wall: Wall, storey: Storey): Issue[] {
  const issues: Issue[] = [];
  const end = s.offsetAlongWall + s.width;
  const pastEnd = end - wallLength(wall);
  if (pastEnd > GEOMETRY_TOLERANCE)
    issues.push({ level: "ERROR", id: s.id, message: `surround is ${Math.round(pastEnd)} mm past the wall end` });
  if (roomSides(wall, s, storey.rooms)[s.face])
    issues.push({ level: "ERROR", id: s.id, message: `surround face is not an outside face: a room lies beside it` });
  const strips = surroundStrips(s);
  for (const opening of storey.openings.filter(isWallOpening)) {
    if (opening.wallId !== wall.id) continue;
    const [from, to] = openingExtent(wall, opening, s.face);
    for (const strip of strips)
      if (
        rangesOverlap(strip.from, strip.to, from, to) &&
        rangesOverlap(strip.bottom, strip.top, opening.sillHeight, opening.sillHeight + opening.height)
      )
        issues.push({ level: "ERROR", id: s.id, message: `${strip.what} overlaps opening ${opening.id}` });
  }
  for (const recess of storey.recesses ?? []) {
    if (recess.wallId !== wall.id || recess.face !== s.face) continue;
    for (const strip of strips)
      if (
        rangesOverlap(strip.from, strip.to, recess.offsetAlongWall, recess.offsetAlongWall + recess.width) &&
        rangesOverlap(strip.bottom, strip.top, recess.sillHeight, recess.sillHeight + recess.height)
      )
        issues.push({ level: "ERROR", id: s.id, message: `${strip.what} overlaps recess ${recess.id}` });
  }
  return issues;
}

export function checkSurrounds(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    const walls = new Map(storey.walls.map((w) => [w.id, w]));
    for (const surround of storey.surrounds ?? []) {
      const wall = walls.get(surround.wallId);
      if (!wall) {
        issues.push({
          level: "ERROR",
          id: surround.id,
          message: `wallId ${surround.wallId} is not a wall on this storey`,
        });
        continue;
      }
      if (wallLength(wall) === 0) continue; // reported by checkWalls
      issues.push(...surroundFit(surround, wall, storey));
    }
  }
  return issues;
}

export function checkCanopies(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    const walls = new Map(storey.walls.map((w) => [w.id, w]));
    for (const canopy of storey.canopies ?? []) {
      const wall = walls.get(canopy.wallId);
      if (!wall) {
        issues.push({ level: "ERROR", id: canopy.id, message: `wallId ${canopy.wallId} is not a wall on this storey` });
        continue;
      }
      if (wallLength(wall) === 0) continue; // reported by checkWalls
      issues.push(...canopyFit(canopy, wall, storey, model.storeys));
      issues.push(...canopyCorbelsFit(canopy));
    }
  }
  return issues;
}

/** Every outline-bearing element on a storey: rooms, slabs, stair landings, stair winders and roof planes. */
function outlined(storey: Storey): { id: string; outline: Polygon }[] {
  return [
    ...storey.rooms,
    ...storey.slabs,
    ...(storey.roofs ?? []).flatMap((r) => r.planes),
    ...(storey.stairs ?? []).flatMap((s) =>
      s.segments.flatMap((seg) => (seg.kind === "landing" || seg.kind === "winder" ? [seg] : [])),
    ),
  ];
}

export function checkOutlines(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys) {
    for (const element of outlined(storey)) {
      for (const problem of polygonProblems(element.outline))
        issues.push({ level: "ERROR", id: element.id, message: problem });
    }
    for (const room of storey.rooms) {
      if (!room.dimensionOutline) continue;
      for (const problem of polygonProblems(room.dimensionOutline))
        issues.push({ level: "ERROR", id: room.id, message: `dimension outline: ${problem}` });
    }
  }
  return issues;
}

/** Whether any of a storey's slab or room floor lies beneath the stair's plan footprint. */
function stairOverFloor(stair: Stair, storey: Storey): boolean {
  const footprints = stairFootprints(stair);
  return [...storey.slabs, ...storey.rooms].some((floor) =>
    footprints.some((footprint) => polygonsOverlap(footprint, floor.outline.map(toVec))),
  );
}

/** How far a point may be from a landing's boundary and still count as meeting it. */
const LANDING_TOLERANCE = 1; // mm; authored points are integer, derived levels are exact

/**
 * A stair must climb to a storey above and pass over no storey with floor beneath the stair's plan
 * footprint, start with a flight or a winder, alternate flights, landings and winders without two
 * landings in a row, run somewhere on every flight, and land each flight on the boundary of a
 * landing after it, or on a winder's entry edge when it closes the stair. A final landing is a top
 * landing one riser below the storey above. Nothing here bounds the riser height; requiring the
 * stair to name every storey it could land on is what keeps its landings honest.
 */
export function checkStairs(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const storeys = new Map(model.storeys.map((s) => [s.id, s]));
  for (const storey of model.storeys) {
    for (const stair of storey.stairs ?? []) {
      const target = storeys.get(stair.toStoreyId);
      if (!target)
        issues.push({
          level: "ERROR",
          id: stair.id,
          message: `toStoreyId ${stair.toStoreyId} is not a storey in the model`,
        });
      else if (target.id === storey.id)
        issues.push({
          level: "ERROR",
          id: stair.id,
          message: "toStoreyId is its own storey: a stair must climb to another one",
        });
      else if (target.elevation <= storey.elevation)
        issues.push({
          level: "ERROR",
          id: stair.id,
          message: `toStoreyId ${target.id} is at ${target.elevation} mm, not above ${storey.id} at ${storey.elevation} mm`,
        });
      else {
        // A stair may pass over a storey whose floor lies elsewhere in plan, such as an outdoor
        // level beside the house, but never over one whose floor lies beneath its footprint: the
        // stair could land there, so it must name it. Storeys sharing an elevation are not between.
        for (const between of model.storeys) {
          if (between.elevation <= storey.elevation || between.elevation >= target.elevation) continue;
          if (!stairOverFloor(stair, between)) continue;
          issues.push({
            level: "ERROR",
            id: stair.id,
            message: `toStoreyId ${target.id} skips ${between.id}, whose floor lies beneath the stair`,
          });
        }
      }

      const kinds = stair.segments.map((s) => s.kind);
      if (kinds[0] === "landing")
        issues.push({
          level: "ERROR",
          id: stair.id,
          message: "the first segment is a landing: a stair must start with a flight or a winder",
        });
      for (let i = 1; i < kinds.length; i++) {
        if (kinds[i] === "landing" && kinds[i - 1] === "landing") {
          issues.push({
            level: "ERROR",
            id: stair.id,
            message: `${stair.segments[i]!.id} is a landing straight after ${stair.segments[i - 1]!.id}`,
          });
        }
      }
      for (const seg of stair.segments) {
        if (seg.kind === "flight" && flightRun(seg) === 0)
          issues.push({ level: "ERROR", id: stair.id, message: `flight ${seg.id} has no plan run` });
      }

      issues.push(...checkWinders(stair));

      stair.segments.forEach((seg, i) => {
        if (seg.kind !== "landing") return;
        const before = stair.segments[i - 1];
        const after = stair.segments[i + 1];
        const outline = seg.outline.map(toVec);
        const meetings: [Vec, string][] = [];
        if (before?.kind === "flight") meetings.push([toVec(before.end), `${before.id} ends`]);
        if (after?.kind === "flight") meetings.push([toVec(after.start), `${after.id} starts`]);
        for (const [point, what] of meetings) {
          const off = distanceToOutline(point, outline);
          if (off > LANDING_TOLERANCE) {
            issues.push({
              level: "ERROR",
              id: seg.id,
              message: `${what} ${Math.round(off)} mm away from this landing`,
            });
          }
        }
      });
    }
  }
  return issues;
}

/** Whether every turn of an outline is the same way and none is straight. Needs three or more points. */
function strictlyConvex(pts: readonly Vec[]): boolean {
  const n = pts.length;
  let sign = 0;
  for (let i = 0; i < n; i++) {
    const c = cross(vsub(pts[(i + 1) % n]!, pts[i]!), vsub(pts[(i + 2) % n]!, pts[(i + 1) % n]!));
    if (Math.abs(c) < 1e-9) return false;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}

/**
 * A winder must be the first or last segment (or both), with a flight on the stair's side of it: a
 * first winder is followed by a flight, a last winder is preceded by one, and a winder in the middle
 * is an error. The rules are the mirror pair ELM-29 set out: the flight after an opening winder owns
 * the riser at the winder's exit edge and starts on it, running away; the flight before a closing
 * winder owns the riser at its own end edge and ends on the winder's entry edge, running in. Its
 * outline must be strictly convex and its pivot and entry points of it, beside each other. All errors
 * are against the winder, or the stair for its place in it. The outline's distinct points and
 * crossings are checked with the other outlines.
 */
function checkWinders(stair: Stair): Issue[] {
  const issues: Issue[] = [];
  stair.segments.forEach((seg, i) => {
    if (seg.kind !== "winder") return;
    const err = (id: string, message: string): number => issues.push({ level: "ERROR", id, message });
    const before = i > 0 ? stair.segments[i - 1] : undefined;
    const after = stair.segments[i + 1];
    const first = i === 0;
    const last = i === stair.segments.length - 1;
    if (!first && !last)
      err(stair.id, `${seg.id} is a winder in the middle of the stair: a winder must be the first or the last segment`);
    if (first && after?.kind !== "flight")
      err(stair.id, `${seg.id} is not followed by a flight: a first winder must be followed by one`);
    if (last && before?.kind !== "flight")
      err(stair.id, `${seg.id} is not preceded by a flight: a last winder must be preceded by one`);

    const outline = seg.outline.map(toVec);
    if (outline.length >= 3 && polygonProblems(outline).length === 0 && !strictlyConvex(outline))
      err(seg.id, "outline is not strictly convex: it has a reflex corner or three points in a line");
    const frame = winderFrame(seg);
    if (typeof frame === "string") return void err(seg.id, frame);
    if (first && after?.kind === "flight" && flightRun(after) !== 0)
      checkFlightMeetsWinder(seg, after, frame.pivot, frame.exit, outline, err);
    if (last && before?.kind === "flight" && flightRun(before) !== 0)
      checkFlightMeetsClosingWinder(seg, before, frame.pivot, frame.entry, outline, err);
  });
  return issues;
}

function checkFlightMeetsWinder(
  winder: StairWinder,
  flight: StairFlight,
  pivot: Vec,
  exit: Vec,
  outline: Vec[],
  err: (id: string, message: string) => number,
): void {
  const exitEdge = [pivot, exit];
  const start = toVec(flight.start);
  const d = flightDirection(flight);
  const half = vscale(perpLeft(d), flight.width / 2);
  const off = distanceToOutline(start, exitEdge);
  if (off > LANDING_TOLERANCE) err(winder.id, `${flight.id} starts ${Math.round(off)} mm from this winder's exit edge`);
  else if (
    Math.max(distanceToOutline(vadd(start, half), exitEdge), distanceToOutline(vsub(start, half), exitEdge)) >
    LANDING_TOLERANCE
  )
    err(winder.id, `${flight.id} is wider than this winder's exit edge, so its start edge runs past it`);
  else if (dot(d, vsub(centroid(outline), start)) >= 0) err(winder.id, `${flight.id} runs back into this winder`);
}

function checkFlightMeetsClosingWinder(
  winder: StairWinder,
  flight: StairFlight,
  pivot: Vec,
  entry: Vec,
  outline: Vec[],
  err: (id: string, message: string) => number,
): void {
  const entryEdge = [pivot, entry];
  const end = toVec(flight.end);
  const d = flightDirection(flight);
  const half = vscale(perpLeft(d), flight.width / 2);
  const off = distanceToOutline(end, entryEdge);
  if (off > LANDING_TOLERANCE) err(winder.id, `${flight.id} ends ${Math.round(off)} mm from this winder's entry edge`);
  else if (
    Math.max(distanceToOutline(vadd(end, half), entryEdge), distanceToOutline(vsub(end, half), entryEdge)) >
    LANDING_TOLERANCE
  )
    err(winder.id, `${flight.id} is wider than this winder's entry edge, so its end edge runs past it`);
  else if (dot(d, vsub(centroid(outline), end)) <= 0) err(winder.id, `${flight.id} runs away from this winder`);
}

/** A beam's `start` and `end` must define a plan direction for its width. */
export function checkBeams(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys)
    for (const b of storey.beams ?? [])
      if (beamRun(b) === 0)
        issues.push({ level: "ERROR", id: b.id, message: "beam has no plan run, so its width has no direction" });
  return issues;
}

/**
 * A truss's feet must be distinct, its apex on the start–end line within 1 mm and strictly between
 * the feet, and its heights must leave room for the chords and the collar. The collar's underside
 * must stay above the feet, and its top face below the apex.
 */
export function checkTrusses(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  const tolerance = 1; // mm; authored points are integer, and the line check is deliberately loose
  for (const storey of model.storeys)
    for (const t of storey.trusses ?? []) {
      const a = toVec(t.start);
      const b = toVec(t.end);
      const apex = toVec(t.apex);
      const delta = vsub(b, a);
      const span = Math.hypot(delta.x, delta.y);
      if (span === 0) {
        issues.push({ level: "ERROR", id: t.id, message: "truss has no span between its feet" });
        continue;
      }
      const off = Math.abs(cross(delta, vsub(apex, a))) / span;
      if (off > tolerance) issues.push({ level: "ERROR", id: t.id, message: "its apex is not on the start–end line" });
      const at = dot(vsub(apex, a), delta) / (span * span);
      if (at <= 0 || at >= 1) issues.push({ level: "ERROR", id: t.id, message: "its apex is not between its feet" });
      if (t.apexTop <= t.baseTop) {
        issues.push({ level: "ERROR", id: t.id, message: "its apex is not above its feet" });
        continue;
      }
      if (t.collarTop > t.apexTop) issues.push({ level: "ERROR", id: t.id, message: "its collar is above the apex" });
      else if (t.collarTop === t.apexTop)
        issues.push({ level: "ERROR", id: t.id, message: "the collar leaves no room between the chords" });
      if (t.collarTop - t.depth <= t.baseTop)
        issues.push({ level: "ERROR", id: t.id, message: "its collar is at or below its feet" });
    }
  return issues;
}

/**
 * A gutter must have a plan run, drain towards its `end` (level is allowed) and have walls that
 * leave a channel. When it names an outlet, that must be a hole it reaches (see `checkOutlets`).
 */
export function checkGutters(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys)
    for (const g of storey.gutters ?? []) {
      if (gutterRun(g) === 0)
        issues.push({ level: "ERROR", id: g.id, message: "gutter has no plan run, so its width has no direction" });
      if (g.endBase > g.startBase)
        issues.push({ level: "ERROR", id: g.id, message: "gutter rises towards its outlet at its end" });
      if (2 * g.thickness >= g.width || g.thickness >= g.depth)
        issues.push({ level: "ERROR", id: g.id, message: "its wall thickness leaves no channel" });
    }
  return issues;
}

/** A downpipe must have a length and walls that leave a bore. */
export function checkDownpipes(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys)
    for (const d of storey.downpipes ?? []) {
      if (d.top <= d.bottom)
        issues.push({ level: "ERROR", id: d.id, message: "downpipe has no length: top is not above bottom" });
      if (2 * d.thickness >= d.diameter)
        issues.push({ level: "ERROR", id: d.id, message: "its wall thickness leaves no bore" });
    }
  return issues;
}

/** A tree's crown must start above the ground and sit over a trunk: `height` clears `trunkHeight`, and the crown is wider than the trunk. */
export function checkTrees(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys)
    for (const t of storey.trees ?? []) {
      if (t.height <= t.trunkHeight)
        issues.push({ level: "ERROR", id: t.id, message: "tree has no crown: height is not above trunkHeight" });
      if (t.canopyDiameter <= t.trunkDiameter)
        issues.push({ level: "ERROR", id: t.id, message: "tree's crown is no wider than its trunk" });
    }
  return issues;
}

/** A chimney must have a plan run and rise from its bottom to its top. */
export function checkChimneys(model: BuildingModel): Issue[] {
  const issues: Issue[] = [];
  for (const storey of model.storeys)
    for (const c of storey.chimneys ?? []) {
      if (chimneyRun(c) === 0)
        issues.push({
          level: "ERROR",
          id: c.id,
          message: "chimney has no plan run, so its thickness has no direction",
        });
      if (c.top <= c.bottom)
        issues.push({ level: "ERROR", id: c.id, message: "chimney has no height: top is not above bottom" });
      if (c.cap !== undefined && c.cap.thickness >= c.top - c.bottom)
        issues.push({
          level: "ERROR",
          id: c.id,
          message: "chimney cap is as deep as the stack, leaving no body below it",
        });
      if (c.pots !== undefined && c.pots.count * c.pots.diameter > chimneyRun(c))
        issues.push({ level: "ERROR", id: c.id, message: "chimney pots do not fit along the stack's run" });
    }
  return issues;
}

const OUTLET_TOLERANCE = 1e-6;

/** A doorway (a hole) that a gutter or downpipe may name, with the wall it cuts. */
interface Hole {
  storey: Storey;
  opening: WallOpening;
  wall: Wall | undefined;
}

/** Every wall opening by id, and the ids of the roof windows (which are never holes). */
function outletIndex(model: BuildingModel) {
  const holes = new Map<string, Hole>();
  const roofWindows = new Set<string>();
  for (const storey of model.storeys) {
    const walls = new Map(storey.walls.map((w) => [w.id, w]));
    for (const opening of storey.openings) {
      if (isWallOpening(opening)) holes.set(opening.id, { storey, opening, wall: walls.get(opening.wallId) });
      else roofWindows.add(opening.id);
    }
  }
  return { holes, roofWindows };
}

/** The doorway an outlet id names, or the error that says why it names none. */
function resolveOutlet(index: ReturnType<typeof outletIndex>, outletId: string): { hole: Hole } | { message: string } {
  const hole = index.holes.get(outletId);
  if (!hole) {
    return {
      message: index.roofWindows.has(outletId)
        ? `its outlet ${outletId} is not a hole (a doorway)`
        : `its outlet ${outletId} does not exist`,
    };
  }
  if (hole.opening.kind !== "door" || !hole.opening.doorway)
    return { message: `its outlet ${outletId} is not a hole (a doorway)` };
  return { hole };
}

/**
 * Where plan point `p` is relative to a hole's wall: along from its start, across to its left, and
 * the wall's face offsets. Undefined when the wall is missing (reported by `checkOpenings`) or has
 * no length (reported by `checkWalls`), where there is no direction to measure along.
 */
function placeOnWall(wall: Wall | undefined, p: Vec) {
  if (!wall || wallLength(wall) === 0) return undefined;
  const dir = wallDirection(wall);
  const rel = vsub(p, toVec(wall.start));
  return { along: dot(rel, dir), across: dot(rel, perpLeft(dir)), faces: faceOffsets(wall) };
}

/** Whether `along` lies within the hole's span along its wall. */
const withinSpan = (along: number, o: WallOpening): boolean =>
  along >= o.offsetAlongWall - OUTLET_TOLERANCE && along <= o.offsetAlongWall + o.width + OUTLET_TOLERANCE;

function checkGutterOutlet(g: Gutter, storey: Storey, index: ReturnType<typeof outletIndex>): Issue | undefined {
  if (g.outletId === undefined) return undefined;
  const found = resolveOutlet(index, g.outletId);
  if ("message" in found) return { level: "ERROR", id: g.id, message: found.message };
  const { hole } = found;
  if (hole.storey.id !== storey.id)
    return { level: "ERROR", id: g.id, message: `its outlet ${g.outletId} is not on its storey` };
  const o = hole.opening;
  const at = placeOnWall(hole.wall, toVec(g.end));
  if (!at) return undefined;
  const nearBody =
    at.across <= at.faces.left + g.width + OUTLET_TOLERANCE && at.across >= at.faces.right - g.width - OUTLET_TOLERANCE;
  if (!withinSpan(at.along, o) || !nearBody)
    return { level: "ERROR", id: g.id, message: `it does not reach its outlet ${g.outletId}` };
  if (o.sillHeight < g.endBase + g.thickness - OUTLET_TOLERANCE)
    return { level: "ERROR", id: g.id, message: `its outlet ${g.outletId} is below its floor` };
  if (o.sillHeight > g.endBase + g.depth + OUTLET_TOLERANCE)
    return { level: "ERROR", id: g.id, message: `its outlet ${g.outletId} is above its top` };
  return undefined;
}

function checkDownpipeOutlet(d: Downpipe, storey: Storey, index: ReturnType<typeof outletIndex>): Issue | undefined {
  if (d.outletId === undefined) return undefined;
  const found = resolveOutlet(index, d.outletId);
  if ("message" in found) return { level: "ERROR", id: d.id, message: found.message };
  const { hole } = found;
  const o = hole.opening;
  const at = placeOnWall(hole.wall, toVec(d.at));
  if (!at) return undefined;
  const r = d.diameter / 2;
  const beyondLeft = at.across - at.faces.left - r; // the gap between the wall's left face and the pipe
  const beyondRight = at.faces.right - at.across - r;
  const gap = Math.max(beyondLeft, beyondRight);
  const notUnder: Issue = { level: "ERROR", id: d.id, message: `it is not under its outlet ${d.outletId}` };
  if (!withinSpan(at.along, o)) return notUnder;
  if (gap < -OUTLET_TOLERANCE) return { level: "ERROR", id: d.id, message: "it is not clear of its wall" };
  if (gap > d.diameter + OUTLET_TOLERANCE) return notUnder;
  const sill = hole.storey.elevation + o.sillHeight;
  if (sill < storey.elevation + d.bottom - OUTLET_TOLERANCE || sill > storey.elevation + d.top + OUTLET_TOLERANCE)
    return { level: "ERROR", id: d.id, message: `it does not reach its outlet ${d.outletId}` };
  return undefined;
}

/**
 * A gutter or downpipe that names an `outletId` must name a doorway (a hole), and must line up with
 * it. A gutter's outlet is on its own storey; its end lies within the hole's span along the wall and
 * within one gutter width of the wall's body, and the hole's sill is between the gutter's inside
 * floor and its top at the end. A downpipe's outlet may be on any storey; its centre lies within the
 * hole's span, clear of the wall's body and its nearest edge within one diameter of a face, and the
 * hole's sill (in absolute elevation) is between the pipe's bottom and top. The model has no outside
 * face, so either face of the wall will do.
 */
export function checkOutlets(model: BuildingModel): Issue[] {
  const index = outletIndex(model);
  return model.storeys
    .flatMap((storey) => [
      ...(storey.gutters ?? []).map((g) => checkGutterOutlet(g, storey, index)),
      ...(storey.downpipes ?? []).map((d) => checkDownpipeOutlet(d, storey, index)),
    ])
    .filter((issue): issue is Issue => issue !== undefined);
}

/** A cross-element rule over the whole model. */
export type ModelCheck = (model: BuildingModel) => Issue[];

/** Every cross-element rule, in the order checkModel runs them and reports their issues. */
export const MODEL_CHECKS: readonly ModelCheck[] = [
  checkComponents,
  checkIds,
  checkContextGroups,
  checkStreets,
  checkWalls,
  checkRailings,
  checkBeams,
  checkTrusses,
  checkGutters,
  checkDownpipes,
  checkChimneys,
  checkFurnishings,
  checkTrees,
  checkRoofs,
  checkRoofWindows,
  checkDormers,
  checkOpenings,
  checkRecesses,
  checkCanopies,
  checkSurrounds,
  checkOutlets,
  checkOutlines,
  checkStairs,
];

/**
 * The rules that check each storey collection, besides checkIds, which checks every element's id, and
 * checkContextGroups, which checks the model's context references, which no storey owns.
 * Typed over every collection, so a new one fails typecheck here until the checks decide what to
 * check of it; tests/checks.test.ts makes sure each rule named here is in MODEL_CHECKS, and each
 * rule in MODEL_CHECKS but checkIds is named here.
 */
export const CHECKS_BY_COLLECTION = {
  walls: [checkWalls],
  openings: [checkOpenings, checkRoofWindows, checkComponents],
  recesses: [checkRecesses],
  slabs: [checkOutlines],
  rooms: [checkOutlines],
  stairs: [checkStairs, checkOutlines],
  railings: [checkRailings],
  beams: [checkBeams],
  trusses: [checkTrusses],
  gutters: [checkGutters, checkOutlets],
  downpipes: [checkDownpipes, checkOutlets],
  chimneys: [checkChimneys],
  canopies: [checkCanopies],
  surrounds: [checkSurrounds],
  furnishings: [checkFurnishings],
  trees: [checkTrees],
  roofs: [checkRoofs, checkOutlines],
  dormers: [checkDormers, checkComponents],
} satisfies Record<StoreyCollection, readonly ModelCheck[] | `none: ${string}`>;

/** Every cross-element rule, run before any output is written. */
export const checkModel = (model: BuildingModel): Issue[] => MODEL_CHECKS.flatMap((check) => check(model));
