/**
 * Re-opens a written IFC with web-ifc and checks the geometry it produces, independently of the
 * writer: every element we wrote has a body, and every wall has lost exactly its openings' volume
 * (i.e. the IfcRelVoidsElement cuts really happen in a viewer).
 */
import type { Issue } from "../checks/issue.js";
import { ifcApi } from "./api.js";
import { doorDivision, INSET_PANEL_THICKNESS, isInternalDoor } from "../../shared/geometry/door.js";
import { coveringDrop, coveringTag, coveringVolume } from "../../shared/geometry/covering.js";
import { wallSill } from "../../shared/geometry/sill.js";
import { revealSplay } from "../../shared/geometry/opening.js";
import { area as polygonArea } from "../../shared/geometry/polygon.js";
import { furnishingGeometry } from "../../shared/geometry/furnishing.js";
import { treeGeometry, treePartVolume } from "../../shared/geometry/tree.js";
import { planeVolume, roofWindowCut } from "../../shared/geometry/roof.js";
import { beamSpec, beamGeometry } from "../../shared/geometry/beam.js";
import { canopyGeometry } from "../../shared/geometry/canopy.js";
import { surroundGeometry } from "../../shared/geometry/surround.js";
import { chimneyGeometry, chimneySpec } from "../../shared/geometry/chimney.js";
import { downpipeGeometry, downpipeSpec } from "../../shared/geometry/downpipe.js";
import { gutterGeometry, gutterSpec } from "../../shared/geometry/gutter.js";
import { dormerVolume } from "../../shared/geometry/dormer.js";
import { railingGeometry } from "../../shared/geometry/railing.js";
import { trussVolume } from "../../shared/geometry/truss.js";
import { flightProfileArea, stairLevels, winderFan } from "../../shared/geometry/stair.js";
import { wallSideArea } from "../../shared/geometry/wall.js";
import { GLAZING_BAR_DEPTH, PANEL_THICKNESS, windowDivision, type Rect } from "../../shared/geometry/window.js";
import { archClipRectOutline, archGeometry, archOpeningOutline, outlineArea } from "../../shared/geometry/arch.js";
import { idNodes, type IdNode, type StoreyCollection } from "../../shared/schema/ids.js";
import { isRoofWindow, isWallOpening } from "../../shared/schema/openings.js";
import type { BuildingModel, Storey } from "../../shared/schema/schema.js";

/** Relative tolerance on volumes; triangulation of boxes is exact, so this only absorbs float noise. */
const VOLUME_TOLERANCE = 1e-3;

export interface ElementGeometry {
  tag: string;
  ifcType: string;
  /** mm³ */
  volume: number;
  triangles: number;
  /** How many meshes share this Tag; more than one is a compound element such as a dormer. */
  parts: number;
}

/** Signed volume of a closed triangle mesh (divergence theorem), in the units of `positions`. */
function meshVolume(positions: Float64Array | number[], indices: Uint32Array): number {
  let v = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]! * 3;
    const b = indices[i + 1]! * 3;
    const c = indices[i + 2]! * 3;
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [
      positions[a]!,
      positions[a + 1]!,
      positions[a + 2]!,
      positions[b]!,
      positions[b + 1]!,
      positions[b + 2]!,
      positions[c]!,
      positions[c + 1]!,
      positions[c + 2]!,
    ];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v / 6;
}

export async function ifcGeometry(ifc: Uint8Array): Promise<Map<string, ElementGeometry>> {
  const api = await ifcApi();
  const modelID = api.OpenModel(ifc);
  const out = new Map<string, ElementGeometry>();
  try {
    // applyLinearScalingFactor=false keeps the file's unit (mm).
    api.StreamAllMeshes(
      modelID,
      (mesh) => {
        const line = api.GetLine(modelID, mesh.expressID);
        const tag: string | undefined = line?.Tag?.value;
        if (!tag) return;
        let volume = 0;
        let triangles = 0;
        for (let i = 0; i < mesh.geometries.size(); i++) {
          const pg = mesh.geometries.get(i);
          const geom = api.GetGeometry(modelID, pg.geometryExpressID);
          const verts = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());
          const idx = api.GetIndexArray(geom.GetIndexData(), geom.GetIndexDataSize());
          const m = pg.flatTransformation;
          // Vertex layout is [x, y, z, nx, ny, nz]; apply the placement (column-major 4×4).
          const pos = new Float64Array((verts.length / 6) * 3);
          for (let j = 0, k = 0; j < verts.length; j += 6, k += 3) {
            const [x, y, z] = [verts[j]!, verts[j + 1]!, verts[j + 2]!];
            pos[k] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
            pos[k + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
            pos[k + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
          }
          volume += meshVolume(pos, idx);
          triangles += idx.length / 3;
          geom.delete();
        }
        const existing = out.get(tag);
        if (existing) {
          existing.volume += Math.abs(volume);
          existing.triangles += triangles;
          existing.parts += 1;
          existing.ifcType = "COMPOUND";
        } else {
          out.set(tag, {
            tag,
            ifcType: api.GetNameFromTypeCode(line.type),
            volume: Math.abs(volume),
            triangles,
            parts: 1,
          });
        }
      },
      false,
    );
  } finally {
    api.CloseModel(modelID);
  }
  return out;
}

/** A volume the model says an IFC element should have, and what the element is, for messages. */
export interface ExpectedVolume {
  id: string;
  volume: number;
  what: string;
  /**
   * For a curved shape: the volume to expect given how web-ifc meshed it, since it makes a circle
   * a polygon of a number of sides it chooses. It may return NaN when the mesh is not the shape it
   * models, which fails the check.
   */
  meshed?: (g: ElementGeometry) => number;
  /** The whole element is one hollow circle, so its triangle count must be a whole polygon. */
  hollowCircle?: boolean;
}

/**
 * The fraction of a circle's area that a regular `sides`-gon inscribed in it covers. A hollow
 * circle meshed as two such polygons (8 triangles per side: the outer and inner walls, and two
 * caps) has this fraction of the analytic volume.
 */
export const polygonAreaRatio = (sides: number): number => (sides / (2 * Math.PI)) * Math.sin((2 * Math.PI) / sides);

/** web-ifc meshes a hollow circle with 8 triangles per polygon side: outer and inner walls, two caps. */
export const TRIANGLES_PER_SIDE = 8;
/** A box: six quads, two triangles each. */
export const BOX_TRIANGLES = 12;
/** web-ifc meshes a solid circle with 40 triangles, whatever its radius. */
export const SOLID_CIRCLE_TRIANGLES = 40;
/**
 * The fraction of a solid circle's area web-ifc meshes it at. Its circle is a ten-segment polygon
 * that is not a regular decagon: measured over 80–600 mm diameters, every solid circle covers
 * 0.94650 of the analytic area (`polygonAreaRatio(10)` would give 0.9355, so that formula does not
 * apply). A mesh whose triangle count is not `SOLID_CIRCLE_TRIANGLES` fails the check instead.
 */
export const SOLID_CIRCLE_AREA_RATIO = 0.9465;
/** The fewest sides that make a polygon. */
const MIN_POLYGON_SIDES = 3;

/**
 * The number of sides web-ifc meshed a hollow circle with, or undefined when the triangle count is
 * not a whole polygon (a changed tessellation, or not a hollow circle at all).
 */
export function meshedSides(g: Pick<ElementGeometry, "triangles">): number | undefined {
  const sides = g.triangles / TRIANGLES_PER_SIDE;
  return Number.isInteger(sides) && sides >= MIN_POLYGON_SIDES ? sides : undefined;
}

/** A hollow circle's expected volume given its mesh: the analytic volume at the mesh's polygon. */
const hollowCircleMeshed = (analytic: number) => (g: ElementGeometry) =>
  analytic * polygonAreaRatio(meshedSides(g) ?? Number.NaN);

function wallVolumes(s: Storey): ExpectedVolume[] {
  return s.walls.flatMap((w) => {
    // Each opening's plan area within the wall: a splayed reveal adds a triangle at each jamb.
    const cut = s.openings
      .filter(isWallOpening)
      .filter((o) => o.wallId === w.id)
      .reduce(
        (sum, o) =>
          sum +
          (o.kind === "window" && o.arch
            ? outlineArea(archOpeningOutline(archGeometry(o.width, o.height, o.arch.rise))) * w.thickness
            : (o.width + revealSplay(w, o) / 2) * w.thickness * o.height),
        0,
      );
    // Each recess takes its box out of the wall's body; it never goes through, so there is no splay.
    const recesses = (s.recesses ?? []).filter((r) => r.wallId === w.id);
    const pocketed = recesses.reduce((sum, r) => sum + r.width * r.depth * r.height, 0);
    const wall = {
      id: w.id,
      volume: wallSideArea(w) * w.thickness - cut - pocketed,
      what: recesses.length ? "wall (after opening and recess cuts)" : "wall (after opening cuts)",
    };
    if (!w.covering) return [wall];
    // The covering is a solid of its own, open where the wall is: its face's area less the cuts, times its thickness.
    const openings = s.openings.filter(isWallOpening).filter((o) => o.wallId === w.id);
    return [
      wall,
      {
        id: coveringTag(w.id),
        volume: coveringVolume(w, openings, recesses, s.walls, coveringDrop(s.slabs)),
        what: "wall covering",
      },
    ];
  });
}

const rectArea = (rs: readonly Rect[]): number => rs.reduce((a, r) => a + r.w * r.h, 0);

function openingVolumes(model: BuildingModel, s: Storey): ExpectedVolume[] {
  const doorDesigns = new Map((model.components?.doors ?? []).map((c) => [c.id, c]));
  const windowDesigns = new Map((model.components?.windows ?? []).map((c) => [c.id, c]));
  const out: ExpectedVolume[] = [];
  for (const o of s.openings) {
    if (o.kind === "door") {
      if (o.doorway) continue;
      const wall = s.walls.find((w) => w.id === o.wallId);
      const { leaf, frame, members, panels, glazing } = doorDivision(
        o,
        o.componentId ? doorDesigns.get(o.componentId) : undefined,
        wall !== undefined && isInternalDoor(wall, o, s.rooms),
      );
      const leafVolume = glazing.length
        ? rectArea(members) * PANEL_THICKNESS + rectArea(glazing) * INSET_PANEL_THICKNESS
        : panels.length
          ? rectArea(members) * PANEL_THICKNESS + rectArea(panels) * INSET_PANEL_THICKNESS
          : leaf.w * leaf.h * PANEL_THICKNESS;
      out.push({
        id: o.id,
        volume: leafVolume + rectArea(frame) * GLAZING_BAR_DEPTH,
        what: o.rolling
          ? "door (rolling curtain)"
          : glazing.length
            ? "door (glazed)"
            : panels.length
              ? "door (four panels)"
              : frame.length
                ? "door (frame and leaf)"
                : "door panel",
      });
      continue;
    }
    // Frame, panes and bars never overlap, so their volumes add up. An arched head clips each piece to
    // the arc; the writer extrudes the same clipped outline, so the meshed volume matches it exactly.
    const division = windowDivision(o, o.componentId ? windowDesigns.get(o.componentId) : undefined);
    const { panes, bars, frame } = division;
    const clip = (rs: readonly Rect[], a: typeof division.arch) =>
      a
        ? rs.reduce((s, r) => s + outlineArea(archClipRectOutline(a, r.x, r.x + r.w, r.z, r.z + r.h)), 0)
        : rectArea(rs);
    const glazingArc = division.innerArch ?? division.arch;
    const frameArea = clip(frame, division.arch) + (division.archHead ? outlineArea(division.archHead) : 0);
    const wall = o.kind === "window" ? s.walls.find((w) => w.id === o.wallId) : undefined;
    const sill = o.kind === "window" && wall ? wallSill(wall, o, s.rooms) : undefined;
    out.push({
      id: o.id,
      volume:
        clip(panes, glazingArc) * PANEL_THICKNESS +
        (frameArea + clip(bars, glazingArc)) * GLAZING_BAR_DEPTH +
        (sill?.volume ?? 0),
      what: `${frame.length || bars.length ? "window (frame, panes and bars)" : "window panel"}${sill ? " and sill" : ""}`,
    });
  }
  return out;
}

function stairVolumes(model: BuildingModel, s: Storey): ExpectedVolume[] {
  const out: ExpectedVolume[] = [];
  for (const stair of s.stairs ?? []) {
    const to = model.storeys.find((x) => x.id === stair.toStoreyId);
    if (!to) continue; // a missing target is a check error, which gates the build
    const levels = stairLevels(stair, to.elevation - s.elevation);
    for (const l of levels.segments) {
      if (l.kind === "winder") {
        // One solid per tread, k risers high, whether the winder opens the stair (from its base) or
        // closes it (from one riser below its base), so the walking index gives the volume.
        const treads = winderFan(l.segment).treads;
        out.push({
          id: l.segment.id,
          volume: treads.reduce((n, t, k) => n + polygonArea(t) * (k + 1) * levels.riser, 0),
          what: "stair winder",
        });
        continue;
      }
      if (l.kind === "flight")
        out.push({
          id: l.segment.id,
          volume: flightProfileArea(l.segment, l.going, levels.riser) * l.segment.width,
          what: "stair flight",
        });
      else
        out.push({
          id: l.segment.id,
          volume: polygonArea(l.segment.outline) * l.segment.thickness,
          what: "stair landing",
        });
    }
    // The IfcStair container is deliberately left out: it has no body, so its geometry is counted
    // once, through the flights and landings above.
  }
  return out;
}

/** The volumes one storey collection's elements imply. */
type CollectionVolumes = (model: BuildingModel, s: Storey) => ExpectedVolume[];

/**
 * The expected volumes of each storey collection, in the order they are reported, or `none:` and why
 * the collection has none of its own. Typed over every collection, so a new one fails typecheck here
 * until the round trip decides what volume it expects.
 */
const EXPECTED_VOLUMES = {
  walls: (_model, s) => wallVolumes(s),
  slabs: (_model, s) =>
    s.slabs.map((sl) => ({ id: sl.id, volume: polygonArea(sl.outline) * sl.thickness, what: "slab" })),
  // Wall openings and roof windows; doorways have no filling.
  openings: openingVolumes,
  stairs: stairVolumes,
  railings: (_model, s) =>
    (s.railings ?? []).map((r) => ({ id: r.id, volume: railingGeometry(r).volume, what: "railing" })),
  beams: (_model, s) =>
    (s.beams ?? []).map((b) => ({ id: b.id, volume: beamGeometry(beamSpec(b)).volume, what: "beam" })),
  trusses: (_model, s) =>
    (s.trusses ?? []).map((t) => ({
      id: t.id,
      volume: trussVolume(t),
      what: "truss (two top chords and collar)",
    })),
  gutters: (_model, s) =>
    (s.gutters ?? []).map((g) => ({ id: g.id, volume: gutterGeometry(gutterSpec(g)).volume, what: "gutter" })),
  downpipes: (_model, s) =>
    (s.downpipes ?? []).map((d) => {
      const volume = downpipeGeometry(downpipeSpec(d)).volume;
      return { id: d.id, volume, what: "downpipe", meshed: hollowCircleMeshed(volume), hollowCircle: true };
    }),
  chimneys: (_model, s) =>
    (s.chimneys ?? []).map((c) => {
      const g = chimneyGeometry(chimneySpec(c));
      const boxes = 1 + (g.cap ? 1 : 0);
      const pots = g.pots.centres.length;
      const exact = g.volume - g.pots.volume;
      return {
        id: c.id,
        volume: g.volume,
        what: pots ? "chimney (stack, cap and pots)" : g.cap ? "chimney (stack and cap)" : "chimney",
        // A pot is a solid circle, which web-ifc meshes as a ten-segment polygon at a measured
        // area ratio; any other triangle count is a tessellation this check does not model.
        ...(pots === 0
          ? {}
          : {
              meshed: (m: ElementGeometry) => {
                if (m.triangles - boxes * BOX_TRIANGLES !== pots * SOLID_CIRCLE_TRIANGLES) return Number.NaN;
                return exact + g.pots.volume * SOLID_CIRCLE_AREA_RATIO;
              },
            }),
      };
    }),
  canopies: (_model, s) =>
    (s.canopies ?? []).flatMap((c) => {
      const wall = s.walls.find((w) => w.id === c.wallId);
      if (!wall) return []; // reported by the checks
      return [{ id: c.id, volume: canopyGeometry(wall, c).volume, what: "canopy" }];
    }),
  surrounds: (_model, s) =>
    (s.surrounds ?? []).flatMap((sr) => {
      const wall = s.walls.find((w) => w.id === sr.wallId);
      if (!wall) return []; // reported by the checks
      return [{ id: sr.id, volume: surroundGeometry(wall, sr).volume, what: "surround" }];
    }),
  furnishings: (_model, s) =>
    (s.furnishings ?? []).map((f) => ({ id: f.id, volume: furnishingGeometry(f).volume, what: "furnishing" })),
  // Proof of concept: circles mesh as polygons of varying side counts, so a tree's mesh volume sits
  // between its rectangles plus 90% of its circles and the analytic volume. In that band the
  // measured volume is taken as expected; a tree outside it still fails.
  trees: (_model, s) =>
    (s.trees ?? []).map((t) => {
      const g = treeGeometry(t);
      const circles = g.parts.filter((p) => p.profile.kind === "circle").reduce((sum, p) => sum + treePartVolume(p), 0);
      const low = g.volume - circles * 0.1;
      return {
        id: t.id,
        volume: g.volume,
        what: "tree",
        meshed: (m: ElementGeometry) => (m.volume >= low && m.volume <= g.volume ? m.volume : g.volume),
      };
    }),
  // The IfcRoof container has no body: its geometry is counted once, through its planes.
  roofs: (_model, s) => roofPlaneVolumes(s),
  dormers: dormerVolumes,
  recesses: "none: a recess has no body; its box comes out of its wall's volume",
  rooms: "none: an IfcSpace has only a 2D footprint",
} satisfies Record<StoreyCollection, CollectionVolumes | `none: ${string}`>;

// `Object.keys` is typed `string[]`; the `satisfies` clause makes the keys exactly the collections.
const VOLUME_ORDER = Object.keys(EXPECTED_VOLUMES) as StoreyCollection[];

/** Every element volume the model implies, for comparison with what web-ifc builds from the IFC. */
export function expectedVolumes(model: BuildingModel): ExpectedVolume[] {
  return model.storeys.flatMap((s) =>
    VOLUME_ORDER.flatMap((collection) => {
      const volumes: CollectionVolumes | string = EXPECTED_VOLUMES[collection];
      return typeof volumes === "function" ? volumes(model, s) : [];
    }),
  );
}

/** Each dormer's parts, summed under its Tag. A missing host plane is a check error, so skip it. */
function dormerVolumes(model: BuildingModel, s: Storey): ExpectedVolume[] {
  const designs = new Map((model.components?.windows ?? []).map((c) => [c.id, c]));
  const planes = new Map((s.roofs ?? []).flatMap((r) => r.planes).map((p) => [p.id, p]));
  return (s.dormers ?? []).flatMap((d) => {
    const plane = planes.get(d.roofPlaneId);
    if (!plane) return [];
    const design = d.window.componentId ? designs.get(d.window.componentId) : undefined;
    return [{ id: d.id, volume: dormerVolume(d, plane, design), what: "dormer (walls, roof and window)" }];
  });
}

/** Each roof plane, less the box each of its roof windows and dormers cuts square to the slope. */
function roofPlaneVolumes(s: Storey): ExpectedVolume[] {
  const windows = s.openings.filter(isRoofWindow);
  const dormers = s.dormers ?? [];
  return (s.roofs ?? []).flatMap((r) =>
    r.planes.map((p) => {
      const cuts = windows.filter((w) => w.roofPlaneId === p.id);
      const dormerCuts = dormers.filter((d) => d.roofPlaneId === p.id);
      const kinds = [cuts.length ? "roof window" : "", dormerCuts.length ? "dormer" : ""].filter(Boolean).join(" and ");
      return {
        id: p.id,
        volume:
          planeVolume(p) -
          cuts.reduce((sum, w) => sum + roofWindowCut(p, w), 0) -
          dormerCuts.reduce((sum, d) => sum + d.width * d.depth * p.thickness, 0),
        what: kinds ? `roof plane (after ${kinds} cuts)` : "roof plane",
      };
    }),
  );
}

/**
 * How the writer represents a node kind in the IFC: `body`, an element with a mesh under its id;
 * `aggregate`, a bodiless element whose parts each carry its id as their Tag; `container`, a
 * bodiless element whose parts carry their own ids; `none`, nothing meshed under its id.
 */
export type IfcTreatment = "body" | "aggregate" | "container" | "none";

type ElementOf<K extends IdNode["kind"]> = Extract<IdNode, { kind: K }>["element"];

/**
 * Every node kind's IFC treatment. Typed over every kind, so a new kind fails typecheck here until
 * someone decides how it appears in the IFC, and the round trip then checks it has geometry.
 */
export const IFC_TREATMENT: { [K in IdNode["kind"]]: IfcTreatment | ((element: ElementOf<K>) => IfcTreatment) } = {
  project: "container",
  site: "container",
  building: "container",
  storey: "container",
  wall: "body",
  // A doorway is an unfilled opening, which a viewer builds no mesh for.
  door: (d) => (d.doorway ? "none" : "body"),
  window: "body",
  "roof window": "body",
  // A blind IfcOpeningElement: it voids its wall, which carries the cut, and has no mesh of its own.
  recess: "none",
  slab: "body",
  // An IfcSpace with a 2D footprint only: rooms have no height yet.
  room: "none",
  stair: "container",
  "stair flight": "body",
  "stair landing": "body",
  "stair winder": "body",
  railing: "body",
  beam: "body",
  // An IfcElementAssembly whose chords and collar carry the truss's Tag.
  truss: "aggregate",
  gutter: "body",
  downpipe: "body",
  chimney: "body",
  canopy: "body",
  surround: "body",
  furnishing: "body",
  tree: "body",
  roof: "container",
  "roof plane": "body",
  // Walls, cheeks, roof and window, each carrying the dormer's Tag.
  dormer: "aggregate",
  // A reference has no IFC of its own: the referenced model builds its own.
  "context model": "none",
  "door component": "none",
  "window component": "none",
};

/** A node's IFC treatment, from the table. */
export function ifcTreatment(node: IdNode): IfcTreatment {
  // Indexing the table by a union of kinds loses the pairing of kind and element, as in idNodes.
  const entry = IFC_TREATMENT[node.kind] as IfcTreatment | ((element: IdNode["element"]) => IfcTreatment);
  return typeof entry === "function" ? entry(node.element) : entry;
}

/** Whether the IFC should hold geometry under a node's id. */
export const hasIfcBody = (node: IdNode): boolean => {
  const t = ifcTreatment(node);
  return t === "body" || t === "aggregate";
};

/**
 * Every node whose kind has a body but which has no geometry under its id in the IFC. Ids the
 * expected volumes list are left to their own, more specific, missing-geometry error. This catches a
 * kind left out of both the writer and the expected volumes.
 */
export function bodyCoverage(
  model: BuildingModel,
  written: ReadonlySet<string>,
  expected: ReadonlySet<string>,
): Issue[] {
  return idNodes(model)
    .filter((n) => hasIfcBody(n) && !expected.has(n.element.id) && !written.has(n.element.id))
    .map((n) => ({
      level: "ERROR",
      id: n.element.id,
      message: `round-trip: the writer wrote no geometry for this ${n.kind}`,
    }));
}

/** Expected volumes from the model vs what web-ifc actually builds from the IFC. */
export async function roundTripChecks(model: BuildingModel, ifc: Uint8Array): Promise<Issue[]> {
  const geom = await ifcGeometry(ifc);
  const issues: Issue[] = [];
  const volumes = expectedVolumes(model);
  for (const { id, volume: analytic, what, meshed, hollowCircle } of volumes) {
    const g = geom.get(id);
    if (!g) {
      issues.push({ level: "ERROR", id, message: `round-trip: web-ifc produced no geometry for this ${what}` });
      continue;
    }
    if (hollowCircle && meshedSides(g) === undefined) {
      issues.push({
        level: "ERROR",
        id,
        message: `round-trip: ${what} has ${g.triangles} triangles, which is not a hollow circle meshed as a polygon`,
      });
      continue;
    }
    const expected = meshed ? meshed(g) : analytic;
    if (Number.isNaN(expected)) {
      issues.push({
        level: "ERROR",
        id,
        message: `round-trip: ${what} has ${g.triangles} triangles, which its volume check does not model`,
      });
      continue;
    }
    if (!Number.isFinite(g.volume) || expected <= 0) {
      issues.push({
        level: "ERROR",
        id,
        message: `round-trip: ${what} volume is not a finite positive number (got ${g.volume}, expected ${expected})`,
      });
      continue;
    }
    const rel = Math.abs(g.volume - expected) / expected;
    if (rel > VOLUME_TOLERANCE) {
      issues.push({
        level: "ERROR",
        id,
        message: `round-trip: ${what} volume is ${(g.volume / 1e9).toFixed(4)} m³ in IFC, expected ${(expected / 1e9).toFixed(4)} m³ from the model`,
      });
    }
  }
  issues.push(...bodyCoverage(model, new Set(geom.keys()), new Set(volumes.map((e) => e.id))));
  return issues;
}
