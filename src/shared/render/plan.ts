import { GROUND_STATUS_TEXT, groundLevel, groundStatus } from "../geometry/ground.js";
import { faceOffsets, wallDirection, wallLength, wallPoint, wallSegmentFootprint } from "../geometry/wall.js";
import { beamGeometry, beamSpec, type BeamGeometry } from "../geometry/beam.js";
import { chimneyBottom, chimneyFootprint } from "../geometry/chimney.js";
import { downpipeBottom, downpipeFootprint } from "../geometry/downpipe.js";
import { canopyBottom, canopyFootprint } from "../geometry/canopy.js";
import { surroundGeometry } from "../geometry/surround.js";
import { gutterBottom, gutterFootprint } from "../geometry/gutter.js";
import { jambEdges, openingOutline, openingProfile } from "../geometry/opening.js";
import { area, bounds, centroid, spans, type Bounds } from "../geometry/polygon.js";
import { dormerHeights } from "../geometry/dormer.js";
import { framePoint, planeFrame } from "../geometry/roof.js";
import { trussGeometry } from "../geometry/truss.js";
import { clipContext, contextPieces, type ContextDrawn, type PlanContext } from "../geometry/placement.js";
import {
  FURNISHING_IFC,
  furnishingBase,
  furnishingFootprint,
  furnishingGeometry,
  furnishingLabel,
  furnishingSize,
  partFootprint,
  visibleParts,
} from "../geometry/furnishing.js";
import { POST_SIZE, railingIsWallMounted, railingPostPoints } from "../geometry/railing.js";
import { flightFootprint, flightTreads, stairFootprints, stairLevels, winderFan } from "../geometry/stair.js";
import { doorBodyDepth, doorLeafAcross } from "../geometry/door.js";
import { GLAZING_BAR_DEPTH, windowDivision } from "../geometry/window.js";
import { dot, perpLeft, toVec, unit, v, vadd, vscale, vsub, type Vec } from "../geometry/vec.js";
import type {
  BuildingModel,
  Chimney,
  Canopy,
  Surround,
  Components,
  Door,
  Dormer,
  Downpipe,
  Gutter,
  Opening,
  Recess,
  WallOpening,
  RoofPlane,
  Slab,
  Stair,
  StairFlight,
  Storey,
  Wall,
  Window,
  WindowComponent,
} from "../schema/schema.js";
import type { StoreyCollection } from "../schema/kinds.js";
import { isWallOpening } from "../schema/openings.js";
import { C, CUT_HEIGHT, FONT, FURNISHING_LABEL, MARGIN, PX_PER_MM, ROOM_LABEL } from "./style.js";
import { planStreetLabel, streetExtent, streetLabelCorners, type StreetLabel } from "./street.js";
import { el, group, line, num, polygon, polyline, serialise, text, type Attrs, type Node } from "./svg.js";

type PlanStreet = { id: string; name: string; label: StreetLabel };

export interface PlanOptions {
  /** Draw element ids as small labels. */
  ids: boolean;
  /**
   * `north` (the default) turns the sheet by the site's northAngle so true north points up, as on a
   * site location plan; `project` keeps plan +y up, for comparisons that align on pixel rows.
   */
  orientation?: "north" | "project";
  /**
   * The context models to draw, loaded: their walls and slabs the cut passes through, as a grey fill with a
   * lighter outline under the building's walls. Left out, nothing is drawn, as in the viewer's overlay and the
   * plan-versus-3D comparison.
   */
  context?: readonly PlanContext[];
}

/** A slab's plan fill: ground, paving, grass and soil are external surfaces with their own colour; other slabs read as floor. */
const slabFill = (material: Slab["material"]) =>
  material === "ground"
    ? C.ground
    : material === "paving"
      ? C.paving
      : material === "grass"
        ? C.grass
        : material === "soil"
          ? C.soil
          : C.room;

/** A wall's plan fill — a material hatch pattern, or the generic charcoal poché when unset. */
const wallFill = (w: Storey["walls"][number]) =>
  w.material === "stone"
    ? "url(#hatch-stone)"
    : w.material === "brick"
      ? "url(#hatch-brick)"
      : w.material === "timber"
        ? "url(#hatch-timber)"
        : C.wall;

/**
 * Material hatch patterns for the plan drawing. 1 px = 10 mm; charcoal poché with lighter lines.
 * Only `renderPlan` carries these: the wall-top overlay is flat geometry (see `wallsAndOpenings`).
 */
const HATCH_DEFS = [
  "<defs>",
  '<pattern id="hatch-stone" width="8" height="8" patternUnits="userSpaceOnUse">',
  `<rect width="8" height="8" fill="${C.wall}"/>`,
  '<path d="M0,8 l8,-8 M-2,2 l4,-4 M6,10 l4,-4" stroke="#707070" stroke-width="0.8"/>',
  '<path d="M0,0 l8,8 M-2,6 l4,4 M6,-2 l4,4" stroke="#707070" stroke-width="0.8"/>',
  "</pattern>",
  '<pattern id="hatch-brick" width="6" height="6" patternUnits="userSpaceOnUse">',
  `<rect width="6" height="6" fill="${C.wall}"/>`,
  '<path d="M0,6 l6,-6 M-1,1 l2,-2 M5,7 l2,-2" stroke="#9a6a5a" stroke-width="0.8"/>',
  "</pattern>",
  '<pattern id="hatch-timber" width="5" height="5" patternUnits="userSpaceOnUse">',
  `<rect width="5" height="5" fill="${C.wall}"/>`,
  '<path d="M2.5,0 v5" stroke="#8a7a60" stroke-width="0.8"/>',
  "</pattern>",
  "</defs>",
].join("\n");

/** Street names drawn on the carriageway, each in its own `street-name` group, after context and under walls. */
function drawStreetNames(streets: readonly PlanStreet[], view: View): Node[] {
  return streets.map(({ id, name, label }) => {
    const p = view.toPx(label.at);
    const q = view.toPx(vadd(label.at, v(Math.cos(label.angle), Math.sin(label.angle))));
    const deg = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    const size = label.height * PX_PER_MM;
    return group(
      { class: "street-name", "data-id": id, transform: `translate(${num(p.x)} ${num(p.y)}) rotate(${num(deg)})` },
      [text(v(0, size * 0.35), name, { "font-size": num(size), "text-anchor": "middle", fill: C.street })],
    );
  });
}

/**
 * The context models the cut passes through, under the building's walls: each wall and slab piece filled, one
 * outline round the union of them, a break line where the context band cut them off, and the model's name once.
 */
function drawContext(view: View): Node[] {
  return view.context
    .filter((c) => c.pieces.length)
    .map((c) => {
      const px = (p: Vec) => view.toPx(p);
      const label = bounds(c.pieces.flat());
      return group({ class: "context", "data-id": c.id }, [
        ...c.pieces.map((piece) => polygon(piece.map(px), { class: "context-fill", fill: C.context, stroke: "none" })),
        ...c.rings.map((ring) =>
          polygon(ring.map(px), { class: "context-outline", fill: "none", stroke: C.contextLine, "stroke-width": 1.2 }),
        ),
        ...c.breaks.map((b) =>
          line(px(b.from), px(b.to), {
            class: "context-break",
            stroke: C.ink,
            "stroke-width": 1,
            "stroke-dasharray": "8 3 2 3",
          }),
        ),
        text(px(v((label.minX + label.maxX) / 2, (label.minY + label.maxY) / 2)), c.name, {
          class: "context-name",
          "font-size": 11,
          "text-anchor": "middle",
          fill: C.dim,
        }),
      ]);
    });
}

/** Plan (mm, y north) → SVG (px, y down), turned clockwise by `turn` degrees. */
interface View {
  toPx(p: Vec): Vec;
  toMm(p: Vec): Vec;
  /** mm extent of the drawing along plan x and y, before margins */
  extent: Bounds;
  /** Degrees the sheet is turned clockwise from plan +y up. */
  turn: number;
  width: number;
  height: number;
  /** What the plan draws of each context model, clipped to the extent and the context band (see `clipContext`). */
  context: ContextDrawn[];
}

/**
 * What the plan decides for each storey collection: whether renderPlan draws it, and whether it
 * widens the sheet in makeView. An entry records the decision only, not how it is drawn (the code
 * says that, and the two would drift). Typed over every collection, so a new one fails typecheck
 * here until the plan decides; tests/every-kind.test.ts checks every drawn kind has a `data-id` on
 * its plan. "widens, with its flag" means only the plan sheet, when its makeView flag is set; the
 * viewer's overlay keeps the extent of the rest.
 */
export const PLAN_COLLECTIONS = {
  walls: { draws: "drawn", sheet: "widens" },
  openings: { draws: "wall openings drawn; roof windows are above the cut", sheet: "none: within their walls" },
  recesses: { draws: "drawn", sheet: "none: within their walls" },
  slabs: { draws: "drawn", sheet: "widens" },
  rooms: { draws: "drawn", sheet: "widens" },
  stairs: { draws: "drawn", sheet: "widens" },
  railings: { draws: "drawn", sheet: "widens, with its flag" },
  beams: { draws: "drawn", sheet: "widens, with its flag" },
  trusses: { draws: "drawn", sheet: "widens, with its flag" },
  gutters: { draws: "drawn", sheet: "widens, with its flag" },
  downpipes: { draws: "drawn", sheet: "widens, with its flag" },
  chimneys: { draws: "drawn", sheet: "widens, with its flag" },
  canopies: { draws: "drawn", sheet: "widens, with its flag" },
  surrounds: { draws: "drawn", sheet: "widens, with its flag" },
  furnishings: { draws: "drawn", sheet: "widens, with its flag" },
  trees: { draws: "none: proof of concept; not drawn on the plan yet", sheet: "none: proof of concept" },
  roofs: { draws: "none: the plan is cut below the roof", sheet: "none: the plan is cut below the roof" },
  dormers: { draws: "drawn where it cuts its roof", sheet: "none: within the roof" },
} as const satisfies Record<StoreyCollection, { draws: string; sheet: string }>;

function makeView(
  storey: Storey,
  {
    railings = false,
    furnishings = false,
    structure = false,
    drainage = false,
    canopies = false,
    surrounds = false,
    turn = 0,
    context = [],
    streetLabels = [],
  }: {
    railings?: boolean;
    furnishings?: boolean;
    structure?: boolean;
    drainage?: boolean;
    canopies?: boolean;
    surrounds?: boolean;
    turn?: number;
    context?: readonly PlanContext[];
    streetLabels?: readonly PlanStreet[];
  } = {},
): View {
  const pts: Vec[] = [
    ...storey.walls.flatMap((w) => (wallLength(w) > 0 ? wallSegmentFootprint(w, 0, wallLength(w)) : [toVec(w.start)])),
    ...storey.slabs.flatMap((s) => s.outline.map(toVec)),
    ...storey.rooms.flatMap((r) => r.outline.map(toVec)),
    ...stairPoints(storey),
    // Only the plan sheet includes railings; the viewer's overlay keeps the extent it had.
    ...(railings ? (storey.railings ?? []).flatMap((r) => [toVec(r.start), toVec(r.end)]) : []),
    // Likewise structural members and furnishing footprints: only the plan sheet is widened to hold
    // an outlying one.
    ...(structure ? (storey.beams ?? []).flatMap((b) => beamGeometry(beamSpec(b)).footprint) : []),
    ...(structure ? (storey.trusses ?? []).flatMap((t) => trussGeometry(t).footprint) : []),
    // Chimneys widen the sheet like structure; the viewer's overlay keeps its extent.
    ...(structure ? (storey.chimneys ?? []).flatMap(chimneyFootprint) : []),
    // And gutters and downpipes, for the same reason.
    ...(drainage ? (storey.gutters ?? []).flatMap(gutterFootprint) : []),
    ...(drainage ? (storey.downpipes ?? []).flatMap(downpipeFootprint) : []),
    // And canopies, for the same reason: only the plan sheet is widened to hold an outlying hood.
    ...(canopies
      ? (storey.canopies ?? []).flatMap((c) => {
          const wall = storey.walls.find((w) => w.id === c.wallId);
          return wall ? canopyFootprint(wall, c) : [];
        })
      : []),
    ...(surrounds
      ? (storey.surrounds ?? []).flatMap((sr) => {
          const wall = storey.walls.find((w) => w.id === sr.wallId);
          return wall ? surroundGeometry(wall, sr).footprint : [];
        })
      : []),
    ...(furnishings ? (storey.furnishings ?? []).flatMap(furnishingFootprint) : []),
  ];
  const extent = pts.length ? bounds(pts) : { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
  // The context models the cut passes through, clipped to the extent and the band. The extent itself, which the
  // overall dimensions run along, stays the building's: only the sheet grows to hold them.
  const drawn = clipContext(contextPieces(context, storey.elevation + CUT_HEIGHT), extent);
  // Turn plan mm clockwise about the origin, so a north angle of `turn` points up the sheet.
  const a = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const rot = (p: Vec) => (turn === 0 ? p : v(p.x * cos + p.y * sin, p.y * cos - p.x * sin));
  const unrot = (p: Vec) => (turn === 0 ? p : v(p.x * cos - p.y * sin, p.x * sin + p.y * cos));
  // The sheet holds the turned drawing and the corners of its plan extent, where the overall dimensions run.
  const { minX, minY, maxX, maxY } = extent;
  const sheet = bounds(
    [
      ...(turn === 0 ? [] : pts),
      v(minX, minY),
      v(maxX, minY),
      v(maxX, maxY),
      v(minX, maxY),
      ...drawn.flatMap((c) => c.pieces.flat()),
      ...streetLabels.flatMap((s) => streetLabelCorners(s.label)),
    ].map(rot),
  );
  const toPx = (p: Vec) => {
    const q = rot(p);
    return v(MARGIN.left + (q.x - sheet.minX) * PX_PER_MM, MARGIN.top + (sheet.maxY - q.y) * PX_PER_MM);
  };
  const toMm = (p: Vec) =>
    unrot(v(sheet.minX + (p.x - MARGIN.left) / PX_PER_MM, sheet.maxY - (p.y - MARGIN.top) / PX_PER_MM));
  return {
    toPx,
    toMm,
    extent,
    turn,
    context: drawn,
    width: Math.ceil(MARGIN.left + MARGIN.right + (sheet.maxX - sheet.minX) * PX_PER_MM),
    height: Math.ceil(MARGIN.top + MARGIN.bottom + (sheet.maxY - sheet.minY) * PX_PER_MM),
  };
}

const m2 = (a: number) => `${(a / 1e6).toFixed(1)} m²`;

/** Whether the plan's cut plane passes through the opening, or the recess. */
const isCut = (o: WallOpening | Recess) => o.sillHeight < CUT_HEIGHT && o.sillHeight + o.height > CUT_HEIGHT;

/**
 * Where a stretch of wall ends against an opening's jamb, in wall (along, across) coordinates from
 * the right face to the left: the jamb of the opening's own outline, kept within the wall's length.
 */
function jambEdge(w: Wall, o: WallOpening, jamb: "near" | "far", L: number): Vec[] {
  return jambEdges(openingProfile(w, o))[jamb].map((p) => v(Math.min(L, Math.max(0, p.x)), p.y));
}

/**
 * The corners of the steps a run of recesses makes in one face of a stretch of wall, in order along
 * that face, each in wall (along, across) coordinates: out from the face to the recess's back, along
 * it and back to the face. `inward` is +1 for the right face (the wall's body is to its left) and -1
 * for the left. Only the part of each recess inside the stretch counts.
 */
function notchCorners(rs: readonly Recess[], from: number, to: number, face: number, inward: 1 | -1): Vec[] {
  return rs
    .map((r) => [Math.max(r.offsetAlongWall, from), Math.min(r.offsetAlongWall + r.width, to), r.depth] as const)
    .filter(([a, b]) => b > a)
    .sort(([a], [b]) => a - b)
    .flatMap(([a, b, depth]) => [v(a, face), v(a, face + inward * depth), v(b, face + inward * depth), v(b, face)]);
}

/**
 * The outline of one stretch of wall, in wall (along, across) coordinates: the start edge's first
 * point, the right face with the recesses cut into it, the end edge, then the left face coming back
 * with its recesses, so one polygon with no seam. The stretch's two edges each run right face to left.
 */
function steppedOutline(start: Vec[], end: Vec[], onRight: readonly Recess[], onLeft: readonly Recess[]): Vec[] {
  const rightSteps = notchCorners(onRight, start[0]!.x, end[0]!.x, start[0]!.y, 1);
  // The left face runs back along the wall, so its steps come in the opposite order.
  const leftSteps = notchCorners(onLeft, start.at(-1)!.x, end.at(-1)!.x, start.at(-1)!.y, -1).reverse();
  const outline = [start[0]!, ...rightSteps, ...end, ...leftSteps, ...start.slice(1).reverse()];
  // A recess flush with a stretch's end repeats that corner.
  return outline.filter((point, i) => i === 0 || point.x !== outline[i - 1]!.x || point.y !== outline[i - 1]!.y);
}

/**
 * Wall body minus the gaps cut by its openings, as plan polygons. A recess the cut plane passes
 * through steps its stretch's outline back at its face (the one polygon, so no seam shows); a
 * recess it misses is drawn apart, over the whole wall.
 */
function wallPieces(w: Wall, openings: readonly Opening[], recesses: readonly Recess[] = []): Vec[][] {
  const L = wallLength(w);
  const { left, right } = faceOffsets(w);
  const cutRecesses = recesses.filter((r) => r.wallId === w.id && isCut(r));
  const onRight = cutRecesses.filter((r) => r.face === "right");
  const onLeft = cutRecesses.filter((r) => r.face === "left");
  const cuts = openings
    .filter(isWallOpening)
    .filter((o) => o.wallId === w.id && isCut(o))
    .sort((a, b) => a.offsetAlongWall - b.offsetAlongWall);
  const pieces: Vec[][] = [];
  // A stretch runs from one edge to the next, each listed right face to left face, so its outline
  // is the start edge's first point, the end edge, then the rest of the start edge backwards. It is
  // drawn only if neither face runs backwards (a splay into a neighbour, reported by the checks),
  // which would twist the outline, and at least one has length.
  const piece = (start: Vec[], end: Vec[]) => {
    const rightRun = end[0]!.x - start[0]!.x;
    const leftRun = end.at(-1)!.x - start.at(-1)!.x;
    if (rightRun >= 0 && leftRun >= 0 && rightRun + leftRun > 0)
      pieces.push(steppedOutline(start, end, onRight, onLeft).map((p) => wallPoint(w, p.x, p.y)));
  };
  let start = [v(0, right), v(0, left)];
  let at = 0;
  for (const o of cuts) {
    if (o.offsetAlongWall >= at) piece(start, jambEdge(w, o, "near", L));
    if (o.offsetAlongWall + o.width > at) {
      start = jambEdge(w, o, "far", L);
      at = o.offsetAlongWall + o.width;
    }
  }
  piece(start, [v(L, right), v(L, left)]);
  return pieces;
}

/**
 * Where a recess lies across its wall, from the face it is cut into inwards: the `across` values at
 * the face and at its back, which of the two is nearer the wall's right face first.
 */
function recessAcross(w: Wall, r: Recess): [number, number] {
  const { left, right } = faceOffsets(w);
  return r.face === "left" ? [left - r.depth, left] : [right, right + r.depth];
}

/** The outline of a recess the cut passes through is invisible: the wall's notch already shows it. It only carries the id. */
const HIDDEN_OUTLINE: Attrs = { fill: "none", stroke: "none" };
/** A recess the cut misses is a dashed outline over the whole wall, as an uncut opening's is. */
const DASHED_OUTLINE: Attrs = { fill: "none", stroke: C.dim, "stroke-width": 1, "stroke-dasharray": "4 2" };

/** A recess's plan group: the notch is in the wall's fill when the cut passes through it, so this adds only its id, or the dashed outline when it misses. */
function drawRecess(w: Wall, r: Recess, view: View): Node {
  const [near, far] = recessAcross(w, r);
  const outline = [
    wallPoint(w, r.offsetAlongWall, near),
    wallPoint(w, r.offsetAlongWall + r.width, near),
    wallPoint(w, r.offsetAlongWall + r.width, far),
    wallPoint(w, r.offsetAlongWall, far),
  ].map(view.toPx);
  const cut = isCut(r);
  return group({ class: "recess", "data-id": r.id, "data-cut": String(cut) }, [
    polygon(outline, cut ? HIDDEN_OUTLINE : DASHED_OUTLINE),
  ]);
}

/**
 * Door symbol geometry in plan mm: hinge on the face the door opens towards, leaf drawn fully
 * open (90°). A frame insets the hinge and the closed edge, shrinking the leaf.
 */
export function doorGeometry(w: Wall, d: Door, frameWidth = 0): { hinge: Vec; open: Vec; closed: Vec; leaf: number } {
  const swing = d.swing ?? { hinge: "start", side: "left" };
  const { left, right } = faceOffsets(w);
  // Hinged on the wall's face it opens towards, or with `leafAt` on its own body's face on that side.
  const faceAcross = d.leafAt
    ? doorLeafAcross(w, d, frameWidth > 0) + ((swing.side === "left" ? 1 : -1) * doorBodyDepth(frameWidth > 0)) / 2
    : swing.side === "left"
      ? left
      : right;
  const leaf = d.width - 2 * frameWidth;
  const openAlong = d.offsetAlongWall + frameWidth;
  const closeAlong = d.offsetAlongWall + d.width - frameWidth;
  const hingeAlong = swing.hinge === "start" ? openAlong : closeAlong;
  const closedAlong = swing.hinge === "start" ? closeAlong : openAlong;
  const hinge = wallPoint(w, hingeAlong, faceAcross);
  const outward = vscale(perpLeft(wallDirection(w)), swing.side === "left" ? 1 : -1);
  return { hinge, open: vadd(hinge, vscale(outward, leaf)), closed: wallPoint(w, closedAlong, faceAcross), leaf };
}

/**
 * The band of a sliding door's tracks across its wall: the whole thickness, or with `leafAt` its
 * body, where the IFC writes its leaves (review: not more of the wall than the 3D has).
 */
function slidingBand(w: Wall, d: Door, framed: boolean): { left: number; right: number } {
  if (!d.leafAt) return faceOffsets(w);
  const mid = doorLeafAcross(w, d, framed);
  const half = doorBodyDepth(framed) / 2;
  return { left: mid + half, right: mid - half };
}

/** A sliding door's leaves: one line per leaf in its own track across the wall (or its `leafAt`
 * band), overlapping its neighbours, a tick at each end for the leaf's thickness. No open leaf, no arc. */
function drawSlidingDoor(w: Wall, d: Door, view: View, leaves: number, framed: boolean): Node {
  const { left, right } = slidingBand(w, d, framed);
  const n = Math.max(1, leaves);
  const a = d.offsetAlongWall;
  const overlap = Math.min(100, d.width / (2 * n));
  const nodes: Node[] = [];
  for (let i = 0; i < n; i++) {
    const depth = right + ((left - right) * (i + 1)) / (n + 1);
    const from = Math.max(a, a + (i * d.width) / n - overlap);
    const to = Math.min(a + d.width, a + ((i + 1) * d.width) / n + overlap);
    nodes.push(
      line(view.toPx(wallPoint(w, from, depth)), view.toPx(wallPoint(w, to, depth)), {
        stroke: C.opening,
        "stroke-width": 1.6,
      }),
    );
    for (const e of [from, to]) {
      // The tick stays inside the wall: on a thin wall the outermost tracks sit closer to the
      // faces than a full 20 mm tick would reach.
      const half = Math.min(20, depth - right, left - depth);
      nodes.push(
        line(view.toPx(wallPoint(w, e, depth - half)), view.toPx(wallPoint(w, e, depth + half)), {
          stroke: C.opening,
          "stroke-width": 1.6,
        }),
      );
    }
  }
  return group({ class: "door", "data-id": d.id, "data-sliding": "true" }, nodes);
}

/** A rolling door's guide blocks: 60 mm square, clamped inside the wall's thickness. */
const ROLLING_GUIDE = 60;

/** A rolling door's curtain: one line across the opening where its leaf stands (mid-depth unless
 * it sets `leafAt`), a filled guide block at each end inside the wall. No leaf, no arc. */
function drawRollingDoor(w: Wall, d: Door, view: View, framed: boolean): Node {
  const { left, right } = faceOffsets(w);
  const depth = doorLeafAcross(w, d, framed);
  const a = d.offsetAlongWall;
  const b = a + d.width;
  const half = Math.min(ROLLING_GUIDE, left - right, d.width / 2) / 2;
  const block = (from: number, to: number): Node =>
    polygon(
      [
        wallPoint(w, from, depth - half),
        wallPoint(w, to, depth - half),
        wallPoint(w, to, depth + half),
        wallPoint(w, from, depth + half),
      ].map(view.toPx),
      { fill: C.opening, stroke: "none" },
    );
  return group({ class: "door", "data-id": d.id, "data-rolling": "true" }, [
    line(view.toPx(wallPoint(w, a, depth)), view.toPx(wallPoint(w, b, depth)), {
      stroke: C.opening,
      "stroke-width": 1.6,
    }),
    block(a, a + 2 * half),
    block(b - 2 * half, b),
  ]);
}

function drawDoor(w: Wall, d: Door, view: View, frameWidth = 0, leaves = 2): Node {
  if (d.rolling) return drawRollingDoor(w, d, view, frameWidth > 0);
  if (d.sliding) return drawSlidingDoor(w, d, view, leaves, frameWidth > 0);
  const { hinge, open, closed, leaf } = doorGeometry(w, d, frameWidth);
  // Quarter arc from the open leaf tip back to the closed position, as a polyline (no sweep-flag ambiguity).
  const a0 = Math.atan2(open.y - hinge.y, open.x - hinge.x);
  const c = vsub(closed, hinge);
  let a1 = Math.atan2(c.y, c.x);
  if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI;
  if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
  const N = 24;
  const arc = Array.from({ length: N + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / N;
    return view.toPx(vadd(hinge, v(Math.cos(a) * leaf, Math.sin(a) * leaf)));
  });
  return group({ class: "door", "data-id": d.id }, [
    line(view.toPx(hinge), view.toPx(open), { stroke: C.opening, "stroke-width": 1.6 }),
    polyline(arc, { stroke: C.opening, "stroke-width": 0.7, "stroke-dasharray": "3 2" }),
  ]);
}

/** A door's opening through the wall, in the paper colour: for the 3D wall tops, which aren't cut. */
function drawDoorGap(w: Wall, d: Door, view: View): Node {
  return group({ class: "door-gap", "data-id": d.id }, [
    polygon(wallSegmentFootprint(w, d.offsetAlongWall, d.offsetAlongWall + d.width).map(view.toPx), {
      fill: C.paper,
      stroke: "none",
    }),
  ]);
}

/** Outline, two glass lines, and the frame and glazing bars wherever the cut passes through them. */
function drawWindow(w: Wall, win: Window, view: View, design?: WindowComponent): Node {
  const { left, right } = faceOffsets(w);
  const a = win.offsetAlongWall;
  const b = a + win.width;
  const frame = openingOutline(w, win).map(view.toPx);
  const mid = (left + right) / 2;
  const glassGap = Math.min(25, (left - right) / 6);
  // In the window's own elevation the cut is a horizontal line: the jambs and vertical bars cross it.
  const cutZ = CUT_HEIGHT - win.sillHeight;
  const division = windowDivision(win, design);
  const bars = [...division.frame, ...division.bars].filter((r) => r.z < cutZ && r.z + r.h > cutZ);
  const barHalf = Math.min(GLAZING_BAR_DEPTH, left - right) / 2;
  return group({ class: "window", "data-id": win.id }, [
    polygon(frame, { fill: C.paper, stroke: C.opening, "stroke-width": 0.8 }),
    line(view.toPx(wallPoint(w, a, mid + glassGap)), view.toPx(wallPoint(w, b, mid + glassGap)), {
      stroke: C.glass,
      "stroke-width": 1,
    }),
    line(view.toPx(wallPoint(w, a, mid - glassGap)), view.toPx(wallPoint(w, b, mid - glassGap)), {
      stroke: C.glass,
      "stroke-width": 1,
    }),
    ...bars.map((r) =>
      polygon(
        [
          wallPoint(w, a + r.x, mid - barHalf),
          wallPoint(w, a + r.x + r.w, mid - barHalf),
          wallPoint(w, a + r.x + r.w, mid + barHalf),
          wallPoint(w, a + r.x, mid + barHalf),
        ].map(view.toPx),
        { class: "glazing-bar", fill: C.opening, stroke: "none" },
      ),
    ),
  ]);
}

/** Opening the cut plane misses (e.g. a fanlight): dashed outline over the uncut wall. */
function drawUncut(w: Wall, o: WallOpening, view: View): Node {
  const outline = openingOutline(w, o).map(view.toPx);
  return group({ class: o.kind, "data-id": o.id, "data-cut": "false" }, [
    polygon(outline, {
      fill: "none",
      stroke: o.kind === "window" ? C.glass : C.dim,
      "stroke-width": 1,
      "stroke-dasharray": "4 2",
    }),
  ]);
}

/**
 * A dormer's plan indication: the opening it cuts in the host roof (dashed), its front wall, and
 * the window in that wall, so an attic plan shows where its dormers are as another floor's wall
 * plan shows its windows. The cut is at the plan's own height above the attic floor.
 */
function drawDormer(d: Dormer, plane: RoofPlane, view: View, design?: WindowComponent): Node {
  const { h0 } = dormerHeights(d, plane);
  const frontStart = framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope, plane.thickness);
  const frontEnd = framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope, plane.thickness);
  const backStart = framePoint(plane, d.offsetAlongEaves, d.offsetUpSlope + d.depth, plane.thickness);
  const backEnd = framePoint(plane, d.offsetAlongEaves + d.width, d.offsetUpSlope + d.depth, plane.thickness);
  const [a, b] = [v(frontStart.x, frontStart.y), v(frontEnd.x, frontEnd.y)];
  const along = unit(vsub(b, a));
  const frame = planeFrame(plane);
  const uphill = unit(v(frame.y.x, frame.y.y));
  const t = d.wallThickness;
  const startX = (d.width - d.window.width) / 2;
  const endX = startX + d.window.width;
  const point = (x: number, y: number) => vadd(vadd(a, vscale(along, x)), vscale(uphill, y));
  const sill = h0 + d.window.sillHeight;
  const cut = sill < CUT_HEIGHT && sill + d.window.height > CUT_HEIGHT;
  const windowOutline = [point(startX, 0), point(endX, 0), point(endX, t), point(startX, t)].map(view.toPx);
  const parts: Node[] = [
    polygon([a, b, v(backEnd.x, backEnd.y), v(backStart.x, backStart.y)].map(view.toPx), {
      class: "dormer-opening",
      fill: "none",
      stroke: C.slab,
      "stroke-width": 0.8,
      "stroke-dasharray": "6 3",
    }),
    polygon([point(0, 0), point(d.width, 0), point(d.width, t), point(0, t)].map(view.toPx), {
      class: "dormer-wall",
      fill: C.wall,
      stroke: "none",
    }),
  ];
  if (!cut) {
    parts.push(
      polygon(windowOutline, {
        class: "window",
        "data-id": `${d.id}#window`,
        fill: "none",
        stroke: C.glass,
        "stroke-width": 1,
        "stroke-dasharray": "4 2",
      }),
    );
  } else {
    const mid = t / 2;
    const glassGap = Math.min(25, t / 6);
    const cutZ = CUT_HEIGHT - sill;
    const division = windowDivision({ width: d.window.width, height: d.window.height }, design);
    const bars = [...division.frame, ...division.bars].filter((r) => r.z < cutZ && r.z + r.h > cutZ);
    const barHalf = Math.min(GLAZING_BAR_DEPTH, t) / 2;
    parts.push(
      polygon(windowOutline, {
        class: "window",
        "data-id": `${d.id}#window`,
        fill: C.paper,
        stroke: C.opening,
        "stroke-width": 0.8,
      }),
      line(view.toPx(point(startX, mid + glassGap)), view.toPx(point(endX, mid + glassGap)), {
        stroke: C.glass,
        "stroke-width": 1,
      }),
      line(view.toPx(point(startX, mid - glassGap)), view.toPx(point(endX, mid - glassGap)), {
        stroke: C.glass,
        "stroke-width": 1,
      }),
      ...bars.map((r) =>
        polygon(
          [
            point(startX + r.x, mid - barHalf),
            point(startX + r.x + r.w, mid - barHalf),
            point(startX + r.x + r.w, mid + barHalf),
            point(startX + r.x, mid + barHalf),
          ].map(view.toPx),
          { class: "glazing-bar", fill: C.opening, stroke: "none" },
        ),
      ),
    );
  }
  return group({ class: "dormer", "data-id": d.id }, parts);
}

/** A storey's dormers, in the drawing's view, with the window designs their windows name. */
function dormerNodes(storey: Storey, view: View, designs: Map<string, WindowComponent>): Node[] {
  const planes = new Map((storey.roofs ?? []).flatMap((r) => r.planes).map((p) => [p.id, p]));
  return (storey.dormers ?? []).flatMap((d) => {
    const plane = planes.get(d.roofPlaneId);
    if (!plane) return []; // reported by the checks
    const design = d.window.componentId ? designs.get(d.window.componentId) : undefined;
    return [drawDormer(d, plane, view, design)];
  });
}

/**
 * Attributes laid over the plan's own on lines and on text: the plan uses none, and the 3D
 * annotations (`ANNOTATION_LOOK`) draw heavier lines and haloed text to read over the model.
 */
interface Look {
  line?: Attrs;
  text?: Attrs;
}

/** Without the paper underneath, the viewer's annotations need a halo and the lines more weight. */
const ANNOTATION_LOOK: Look = {
  line: { stroke: C.ink, "stroke-width": 1 },
  text: { stroke: C.paper, "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke" },
};

/** Linear dimension between two plan points, offset perpendicular by `offsetPx` (positive = left of p→q). */
function dimension(p: Vec, q: Vec, label: string, offsetPx: number, view: View, look: Look = {}): Node[] {
  const P = view.toPx(p);
  const Q = view.toPx(q);
  const d = vsub(Q, P);
  const L = Math.hypot(d.x, d.y);
  if (L === 0) return [];
  const u = vscale(d, 1 / L);
  // SVG y is down, so the left normal on screen is (y, -x).
  const n = v(u.y, -u.x);
  const P2 = vadd(P, vscale(n, offsetPx));
  const Q2 = vadd(Q, vscale(n, offsetPx));
  const tick = (c: Vec) =>
    line(vadd(c, vscale(vadd(u, n), -4)), vadd(c, vscale(vadd(u, n), 4)), {
      stroke: C.dim,
      "stroke-width": 1,
      ...look.line,
    });
  const midPt = vadd(vscale(vadd(P2, Q2), 0.5), vscale(n, 6));
  const angle = (Math.atan2(u.y, u.x) * 180) / Math.PI;
  const upright = angle >= 90 || angle < -90 ? angle + 180 : angle;
  const extensions =
    offsetPx === 0
      ? []
      : [
          line(vadd(P, vscale(n, 4)), vadd(P2, vscale(n, 4)), { stroke: C.dim, "stroke-width": 0.5, ...look.line }),
          line(vadd(Q, vscale(n, 4)), vadd(Q2, vscale(n, 4)), { stroke: C.dim, "stroke-width": 0.5, ...look.line }),
        ];
  return [
    ...extensions,
    line(P2, Q2, { stroke: C.dim, "stroke-width": 0.8, ...look.line }),
    tick(P2),
    tick(Q2),
    text(midPt, label, {
      "font-size": 11,
      fill: C.dim,
      "text-anchor": "middle",
      transform: `rotate(${num(upright)} ${num(midPt.x)} ${num(midPt.y)})`,
      ...look.text,
    }),
  ];
}

/** Distance (mm) from a room's edge to its internal dimension lines. */
const ROOM_DIM_INSET = 150;
const ROOM_DIM_STEP = 25;
/** Clearance (px) between a room's label and its dimension lines, room for the dimension figure. */
const ROOM_DIM_CLEAR = 20;

/**
 * A room's clear size: its longest wall-to-wall span east–west and north–south, drawn as dimension
 * lines inside the room. Of the equally long spans, the one nearest the label that stays clear of it
 * is drawn; in a room too narrow for that, the one farthest from the label.
 */
function roomDimensions(id: string, pts: readonly Vec[], label: Bounds, view: View, look: Look = {}): Node[] {
  const b = bounds(pts);
  // Label box in plan mm, widened by the clearance. On a turned sheet its corners map to a turned
  // box, so take the plan bounds of all four.
  const pad = ROOM_DIM_CLEAR / PX_PER_MM;
  const box = bounds(
    [v(label.minX, label.minY), v(label.maxX, label.minY), v(label.maxX, label.maxY), v(label.minX, label.maxY)].map(
      view.toMm,
    ),
  );
  const lo = vsub(v(box.minX, box.minY), v(pad, pad));
  const hi = vadd(v(box.maxX, box.maxY), v(pad, pad));
  const c = vscale(vadd(lo, hi), 0.5);

  const longest = (axis: "x" | "y") => {
    const found: { at: number; span: [number, number]; len: number }[] = [];
    const low = axis === "x" ? b.minX : b.minY;
    const high = axis === "x" ? b.maxX : b.maxY;
    for (let at = low + ROOM_DIM_INSET; at <= high - ROOM_DIM_INSET; at += ROOM_DIM_STEP) {
      for (const span of spans(pts, axis, at)) found.push({ at, span, len: Math.round(span[1] - span[0]) });
    }
    if (!found.length) return undefined;
    const max = Math.max(...found.map((f) => f.len));
    const best = found.filter((f) => f.len === max);
    const clear = best.filter((f) => f.at < lo[axis] || f.at > hi[axis]);
    const near = (f: { at: number }) => Math.abs(f.at - c[axis]);
    if (clear.length) return { ...clear.sort((a, b) => near(a) - near(b))[0]!, clear: true };
    return { ...best.sort((a, b) => near(b) - near(a))[0]!, clear: false };
  };
  const draw = (p: Vec, q: Vec, len: number, towardLabel: boolean) => {
    // The helper writes the figure to the left of p→q on screen: on the label's side when the line is
    // clear of the label, otherwise on the wall side so it doesn't overwrite the label.
    const [P, Q] = [view.toPx(p), view.toPx(q)];
    const left = v(Q.y - P.y, P.x - Q.x);
    return dot(vsub(view.toPx(c), P), left) >= 0 === towardLabel
      ? dimension(p, q, `${len}`, 0, view, look)
      : dimension(q, p, `${len}`, 0, view, look);
  };
  const out: Node[] = [];
  const ew = longest("y");
  if (ew) out.push(...draw(v(ew.span[0], ew.at), v(ew.span[1], ew.at), ew.len, ew.clear));
  const ns = longest("x");
  if (ns) out.push(...draw(v(ns.at, ns.span[0]), v(ns.at, ns.span[1]), ns.len, ns.clear));
  return out.length ? [group({ class: "room-dimensions", "data-id": id }, out)] : [];
}

function northArrow(at: Vec, northAngleDeg: number): Node {
  // northAngle is counter-clockwise from plan +y; SVG rotation is clockwise.
  const a = (northAngleDeg * Math.PI) / 180;
  // The "N" stays upright, just beyond the arrow's tip (5 px lower to centre it vertically).
  const n = v(at.x - 33 * Math.sin(a), at.y - 33 * Math.cos(a) + 5);
  return group({}, [
    group({ transform: `translate(${num(at.x)} ${num(at.y)}) rotate(${num(-northAngleDeg)})` }, [
      el("circle", { cx: 0, cy: 0, r: 22, fill: "none", stroke: C.ink, "stroke-width": 1 }),
      polygon([v(0, -20), v(8, 10), v(0, 4), v(-8, 10)], { fill: C.ink }),
    ]),
    text(n, "N", { "font-size": 14, "font-weight": "bold", "text-anchor": "middle", fill: C.ink }),
  ]);
}

function scaleBar(at: Vec): Node {
  const segMm = 1000;
  const n = 5;
  const segPx = segMm * PX_PER_MM;
  const parts: Node[] = [];
  for (let i = 0; i < n; i++) {
    parts.push(
      el("rect", {
        x: at.x + i * segPx,
        y: at.y,
        width: segPx,
        height: 6,
        fill: i % 2 ? C.paper : C.ink,
        stroke: C.ink,
        "stroke-width": 0.8,
      }),
    );
    parts.push(text(v(at.x + i * segPx, at.y + 20), `${i}`, { "font-size": 10, "text-anchor": "middle", fill: C.ink }));
  }
  parts.push(text(v(at.x + n * segPx, at.y + 20), `${n} m`, { "font-size": 10, "text-anchor": "middle", fill: C.ink }));
  return group({}, parts);
}

/** Overall dimensions: below and to the right of the drawing extent. */
function overallDimensions(view: View, look: Look = {}): Node[] {
  const { extent } = view;
  const sw = v(extent.minX, extent.minY);
  const se = v(extent.maxX, extent.minY);
  const ne = v(extent.maxX, extent.maxY);
  return [
    ...dimension(sw, se, `${extent.maxX - extent.minX}`, -40, view, look),
    ...dimension(se, ne, `${extent.maxY - extent.minY}`, -40, view, look),
  ];
}

/** Where each room's label goes (its centroid, mm) and what it says. */
export function roomTags(storey: Storey): { id: string; name: string; area: string; at: Vec }[] {
  return storey.rooms.map((r) => {
    const pts = r.outline.map(toVec);
    return { id: r.id, name: r.name, area: m2(area(pts)), at: centroid(pts) };
  });
}

/**
 * Where each furnishing's label goes (its centre, mm, and the height of its top above the datum, mm,
 * which is its storey's elevation plus its `elevationOffset` plus its height) and what it says. The
 * plan draws the same text at the furnishing's centre; the viewer hangs it just above the top.
 */
export function furnishingTags(storey: Storey): { id: string; title: string; size: string; at: Vec; top: number }[] {
  return (storey.furnishings ?? []).map((f) => {
    const { title, size } = furnishingLabel(f);
    return {
      id: f.id,
      title,
      size,
      at: toVec(f.at),
      top: storey.elevation + furnishingBase(f) + furnishingSize(f).height,
    };
  });
}

/** Each room's dimensions and, unless `names` is false, its name and area. */
function roomLabels(storey: Storey, view: View, opts: PlanOptions, names = true, look: Look = {}): Node[] {
  const out: Node[] = [];
  for (const r of storey.rooms) {
    const pts = r.outline.map(toVec);
    const c = view.toPx(centroid(pts));
    const { name, area: areaFont } = ROOM_LABEL;
    if (names) {
      out.push(
        text(v(c.x, c.y + name.dy), r.name, {
          "font-size": name.size,
          "font-weight": "bold",
          "text-anchor": "middle",
          fill: C.ink,
          ...look.text,
        }),
      );
      out.push(
        text(v(c.x, c.y + areaFont.dy), m2(area(pts)), {
          "font-size": areaFont.size,
          "text-anchor": "middle",
          fill: C.ink,
          ...look.text,
        }),
      );
    }
    // Rough label extent (px) from character counts; DejaVu Sans averages about 0.6 em per character.
    // Dimensions keep clear of it even when the label is drawn elsewhere (the 3D viewer's billboards).
    const halfW = Math.max(r.name.length * name.size * 0.62, 7 * areaFont.size * 0.6) / 2;
    const dims = (r.dimensionOutline ?? r.outline).map(toVec);
    out.push(
      ...roomDimensions(
        r.id,
        dims,
        { minX: c.x - halfW, maxX: c.x + halfW, minY: c.y - 17, maxY: c.y + (opts.ids ? 29 : 16) },
        view,
        look,
      ),
    );
    if (opts.ids) out.push(text(v(c.x, c.y + 26), r.id, { "font-size": 8, "text-anchor": "middle", fill: C.id }));
  }
  return out;
}

/**
 * An overlay drawing: its primitives in SVG px (1 px = 10 mm, y down, from the drawing's top-left
 * corner), the plan area (mm) they cover edge to edge, and the same primitives as a transparent SVG.
 */
export interface Overlay {
  svg: string;
  bounds: Bounds;
  nodes: Node[];
}

/** A transparent drawing the size of the storey's plan, and the plan area (mm) it covers edge to edge. */
function overlay(storey: Storey, body: (view: View) => Node[]): Overlay {
  const view = makeView(storey);
  const minX = view.extent.minX - MARGIN.left / PX_PER_MM;
  const maxY = view.extent.maxY + MARGIN.top / PX_PER_MM;
  const bounds = { minX, maxY, maxX: minX + view.width / PX_PER_MM, minY: maxY - view.height / PX_PER_MM };
  const nodes = body(view);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${view.width}" height="${view.height}" viewBox="0 0 ${view.width} ${view.height}" font-family="${FONT}, sans-serif">`,
    ...nodes.map(serialise),
    "</svg>",
    "",
  ].join("\n");
  return { svg, bounds, nodes };
}

/**
 * The plan's dimensions (room and overall) and, unless `names` is false, its room labels alone,
 * on a transparent background, for laying in the 3D viewer, with haloed text so it reads over the
 * model.
 */
export function renderPlanAnnotations(storey: Storey, { names = true }: { names?: boolean } = {}): Overlay {
  return overlay(storey, (view) => [
    ...roomLabels(storey, view, { ids: false }, names, ANNOTATION_LOOK),
    ...overallDimensions(view, ANNOTATION_LOOK),
  ]);
}

/**
 * Walls, split around the openings they cut, then door and window symbols, as the plan draws them.
 * `doors` picks what a cut door draws: its swing (the plan), its gap in the paper colour (the 3D
 * wall tops, which aren't cut), or nothing.
 */
function wallsAndOpenings(
  storey: Storey,
  view: View,
  components: Components | undefined,
  doors: "swing" | "gap" = "swing",
  hatched = false,
): Node[] {
  const windowDesigns = new Map((components?.windows ?? []).map((c) => [c.id, c]));
  const doorDesigns = new Map((components?.doors ?? []).map((c) => [c.id, c]));
  const frameWidth = (o: Door) => (o.componentId ? (doorDesigns.get(o.componentId)?.frame?.width ?? 0) : 0);
  const leavesOf = (o: Door) => (o.componentId ? (doorDesigns.get(o.componentId)?.glazing?.columns.length ?? 2) : 2);
  const walls = storey.walls.filter((w) => wallLength(w) > 0);
  const wallById = new Map(walls.map((w) => [w.id, w]));
  const out: Node[] = [];
  // Walls: filled pieces with no outline, so butt joints look continuous. The plan hatches a
  // material wall's poché; the wall-top overlay stays flat charcoal, because the viewer composites
  // it as flat geometry, which cannot carry an SVG pattern reference.
  for (const w of walls) {
    const fill = hatched ? wallFill(w) : C.wall;
    for (const piece of wallPieces(w, storey.openings, storey.recesses)) {
      out.push(polygon(piece.map(view.toPx), { class: "wall", "data-id": w.id, fill, stroke: "none" }));
    }
  }
  for (const r of storey.recesses ?? []) {
    const w = wallById.get(r.wallId);
    if (w) out.push(drawRecess(w, r, view)); // a missing wall is reported by checks
  }
  // Uncut openings last, so a fanlight's dashed outline lies over the gap of the door below it.
  for (const o of storey.openings.filter(isWallOpening).sort((a, b) => Number(!isCut(a)) - Number(!isCut(b)))) {
    const w = wallById.get(o.wallId);
    if (!w) continue; // reported by checks
    if (!isCut(o)) out.push(drawUncut(w, o, view));
    else if (o.kind === "window")
      out.push(drawWindow(w, o, view, o.componentId ? windowDesigns.get(o.componentId) : undefined));
    else if (o.doorway) {
      if (doors === "gap") out.push(drawDoorGap(w, o, view));
    } else if (doors === "gap") {
      out.push(drawDoorGap(w, o, view));
      // A sliding door's leaves lie inside the opening, so the gap laid above the wall tops must
      // carry them or the top view reads as a bare hole.
      if (o.sliding) out.push(drawSlidingDoor(w, o, view, leavesOf(o), frameWidth(o) > 0));
      // So must a rolling door's curtain line and guide blocks.
      if (o.rolling) out.push(drawRollingDoor(w, o, view, frameWidth(o) > 0));
    } else out.push(drawDoor(w, o, view, frameWidth(o), leavesOf(o)));
  }
  return out;
}

/** Each cut door's leaf and swing, as on the plan. */
function doorSwings(storey: Storey, view: View, components: Components | undefined): Node[] {
  const wallById = new Map(storey.walls.map((w) => [w.id, w]));
  const doorDesigns = new Map((components?.doors ?? []).map((c) => [c.id, c]));
  return storey.openings.filter(isWallOpening).flatMap((o) => {
    const w = wallById.get(o.wallId);
    const frame = o.kind === "door" && o.componentId ? (doorDesigns.get(o.componentId)?.frame?.width ?? 0) : 0;
    return w && o.kind === "door" && !o.doorway && isCut(o) && wallLength(w) > 0
      ? [
          drawDoor(
            w,
            o,
            view,
            frame,
            o.componentId ? (doorDesigns.get(o.componentId)?.glazing?.columns.length ?? 2) : 2,
          ),
        ]
      : [];
  });
}

/**
 * The plan's walls, door gaps and windows alone, on a transparent background, for the 3D viewer to
 * lay over the wall tops, so looking down shows what is in the walls below as the plan does. Door
 * swings go on the floor instead (renderFloor).
 */
export function renderWallTops(storey: Storey, components?: Components): Overlay {
  return overlay(storey, (view) => wallsAndOpenings(storey, view, components, "gap"));
}

/**
 * The plan's floor fills (slab and rooms) and door swings alone, on a transparent background, for
 * the 3D viewer's floor. The slab fills the floor outside the room outlines too: bay windows and
 * alcoves are floor even where they are not part of the room's dimensions.
 */
export function renderFloor(storey: Storey, components?: Components): Overlay {
  return overlay(storey, (view) => [
    ...storey.slabs.map((s) =>
      polygon(
        s.outline.map((p) => view.toPx(toVec(p))),
        { "data-id": s.id, fill: slabFill(s.material), stroke: "none" },
      ),
    ),
    ...storey.rooms.map((r) =>
      polygon(
        r.outline.map((p) => view.toPx(toVec(p))),
        { "data-id": r.id, fill: C.room, stroke: "none" },
      ),
    ),
    ...doorSwings(storey, view, components),
  ]);
}

/** Every plan point a stair occupies, so the drawing extent includes one outside the rooms. */
function stairPoints(storey: Storey): Vec[] {
  return (storey.stairs ?? []).flatMap((s) => stairFootprints(s).flat());
}

/** The rise a stair climbs, or null when its target storey is missing, which the checks report. */
function stairRise(model: BuildingModel, storey: Storey, s: Stair): number | null {
  const to = model.storeys.find((x) => x.id === s.toStoreyId);
  return to ? to.elevation - storey.elevation : null;
}

/** A flight's walking-direction arrow: a line up the middle with a head towards its end. */
function flightArrow(f: StairFlight, view: View): Node[] {
  const a = toVec(f.start);
  const d = vsub(toVec(f.end), a);
  const at = (t: number) => view.toPx(vadd(a, vscale(d, t)));
  const tip = at(0.82);
  const tail = at(0.68);
  const along = unit(vsub(tip, tail));
  const across = perpLeft(along);
  const head = polygon([tip, vadd(tail, vscale(across, 3.5)), vsub(tail, vscale(across, 3.5))], {
    fill: C.stair,
    stroke: "none",
  });
  return [line(at(0.18), tail, { stroke: C.stair, "stroke-width": 1.2 }), head];
}

/**
 * A winder's walking-direction arrow: a line from the middle of its entry edge through the middle of
 * each fan line, on to where the next flight starts, with a head at the end. Its last point is the
 * flight's start rather than the middle of the exit edge, so it meets the flight's own arrow even when
 * the flight is narrower than the edge.
 */
function winderArrow(path: Vec[], view: View): Node[] {
  const px = path.map(view.toPx);
  const tip = px[px.length - 1]!;
  const along = unit(vsub(tip, px[px.length - 2]!));
  const tail = vsub(tip, vscale(along, 7));
  const across = perpLeft(along);
  const head = polygon([tip, vadd(tail, vscale(across, 3.5)), vsub(tail, vscale(across, 3.5))], {
    fill: C.stair,
    stroke: "none",
  });
  return [polyline(px, { stroke: C.stair, "stroke-width": 1.2 }), head];
}

/** An element id label, in the same style as the wall and opening ones. */
const idLabel = (p: Vec, id: string): Node =>
  text(v(p.x, p.y + 3), id, {
    "font-size": 8,
    "text-anchor": "middle",
    fill: C.id,
    stroke: C.paper,
    "stroke-width": 2.5,
    "stroke-linejoin": "round",
    "paint-order": "stroke",
  });

/**
 * Stairs, drawn in full as the last geometry layer: each flight's footprint, its tread lines and an
 * up arrow, and each landing's outline. Only `renderPlan` draws them — `renderFloor` and
 * `renderWallTops`, which the viewer composites into its plan-style overlay, do not, so the viewer
 * shows a stair as its own IFC geometry.
 */
/** How an element above the floor is drawn: filled where any of it reaches the cut, else dashed. */
const atCutAttrs = (colour: string, atCut: boolean): Attrs =>
  atCut
    ? { fill: colour, stroke: "none" }
    : { fill: "none", stroke: colour, "stroke-width": 1.2, "stroke-dasharray": "6 3" };

/**
 * A structural member's plan footprint: filled where its section reaches the cut, and a dashed
 * outline where the whole member is overhead. The footprint includes the member's width.
 */
function structureFootprint(g: BeamGeometry, view: View): Node {
  return polygon(g.footprint.map(view.toPx), atCutAttrs(C.structure, g.bottom <= CUT_HEIGHT));
}

/**
 * Beams and trusses, drawn after the walls and openings and before the dormers and furnishings.
 * Each element is one group; a truss draws its two top chords and collar as three members.
 */
function drawStructure(storey: Storey, view: View, opts: PlanOptions): Node[] {
  const out: Node[] = [];
  for (const b of storey.beams ?? []) {
    const parts = [structureFootprint(beamGeometry(beamSpec(b)), view)];
    if (opts.ids) parts.push(idLabel(view.toPx(v((b.start.x + b.end.x) / 2, (b.start.y + b.end.y) / 2)), b.id));
    out.push(group({ class: "beam", "data-id": b.id }, parts));
  }
  for (const t of storey.trusses ?? []) {
    const g = trussGeometry(t);
    const parts = g.members.map((member) => structureFootprint(beamGeometry(member.beam), view));
    if (opts.ids) parts.push(idLabel(view.toPx(v((t.start.x + t.end.x) / 2, (t.start.y + t.end.y) / 2)), t.id));
    out.push(group({ class: "truss", "data-id": t.id }, parts));
  }
  return out;
}

/** The midpoint of a run, where its id label sits. */
const midpoint = (a: Vec, b: Vec): Vec => v((a.x + b.x) / 2, (a.y + b.y) / 2);

function drawGutter(g: Gutter, view: View, opts: PlanOptions): Node {
  const parts = [polygon(gutterFootprint(g).map(view.toPx), atCutAttrs(C.drainage, gutterBottom(g) <= CUT_HEIGHT))];
  if (opts.ids) parts.push(idLabel(view.toPx(midpoint(g.start, g.end)), g.id));
  return group({ class: "gutter", "data-id": g.id }, parts);
}

function drawDownpipe(d: Downpipe, view: View, opts: PlanOptions): Node {
  const centre = view.toPx(v(d.at.x, d.at.y));
  const parts = [
    el("circle", {
      cx: num(centre.x),
      cy: num(centre.y),
      r: num((d.diameter / 2) * PX_PER_MM),
      ...atCutAttrs(C.drainage, downpipeBottom(d) <= CUT_HEIGHT),
    }),
  ];
  if (opts.ids) parts.push(idLabel(centre, d.id));
  return group({ class: "downpipe", "data-id": d.id }, parts);
}

/**
 * Gutters (their footprint, a band as wide as the channel) and downpipes (a circle of their outside
 * diameter), drawn after structure and before furnishings. Each element is one group. A downpipe
 * draws on its own storey's plan only, even where it reaches other storeys.
 */
const drawDrainage = (storey: Storey, view: View, opts: PlanOptions): Node[] => [
  ...(storey.gutters ?? []).map((g) => drawGutter(g, view, opts)),
  ...(storey.downpipes ?? []).map((d) => drawDownpipe(d, view, opts)),
];

function drawChimney(c: Chimney, view: View, opts: PlanOptions): Node {
  const parts = [polygon(chimneyFootprint(c).map(view.toPx), atCutAttrs(C.chimney, chimneyBottom(c) <= CUT_HEIGHT))];
  if (opts.ids) parts.push(idLabel(view.toPx(midpoint(c.start, c.end)), c.id));
  return group({ class: "chimney", "data-id": c.id }, parts);
}

/** Chimney stacks: their plan footprint, drawn after drainage and before the dormers. */
const drawChimneys = (storey: Storey, view: View, opts: PlanOptions): Node[] =>
  (storey.chimneys ?? []).map((c) => drawChimney(c, view, opts));

function drawSurround(s: Surround, wall: Wall, view: View, opts: PlanOptions): Node {
  const g = surroundGeometry(wall, s);
  const parts = g.boxes.map((b) => {
    const pts = [
      wallPoint(wall, b.along[0], b.across[0]),
      wallPoint(wall, b.along[1], b.across[0]),
      wallPoint(wall, b.along[1], b.across[1]),
      wallPoint(wall, b.along[0], b.across[1]),
    ];
    return polygon(pts.map(view.toPx), atCutAttrs(C.surround, b.up[0] <= CUT_HEIGHT));
  });
  if (opts.ids) parts.push(idLabel(view.toPx(midpoint(g.footprint[0]!, g.footprint[2]!)), s.id));
  return group({ class: "surround", "data-id": s.id }, parts);
}

/** Surround bands: their strips, drawn after the walls and openings and before structure. */
const drawSurrounds = (storey: Storey, view: View, opts: PlanOptions): Node[] =>
  (storey.surrounds ?? []).flatMap((s) => {
    const wall = storey.walls.find((w) => w.id === s.wallId);
    return wall ? [drawSurround(s, wall, view, opts)] : []; // a missing host is a check error
  });

function drawCanopy(c: Canopy, wall: Wall, view: View, opts: PlanOptions): Node {
  const footprint = canopyFootprint(wall, c);
  const parts = [polygon(footprint.map(view.toPx), atCutAttrs(C.canopy, canopyBottom(c) <= CUT_HEIGHT))];
  if (opts.ids) parts.push(idLabel(view.toPx(midpoint(footprint[0]!, footprint[2]!)), c.id));
  return group({ class: "canopy", "data-id": c.id }, parts);
}

/** Canopy hoods: their board's plan footprint, drawn after the chimneys and before the dormers. */
const drawCanopies = (storey: Storey, view: View, opts: PlanOptions): Node[] =>
  (storey.canopies ?? []).flatMap((c) => {
    const wall = storey.walls.find((w) => w.id === c.wallId);
    return wall ? [drawCanopy(c, wall, view, opts)] : []; // a missing host is a check error
  });

/**
 * Railings: a line from start to end with a tick at each derived post. A wall-mounted railing has no
 * posts, so it is the line alone. Drawn after the walls and before the stairs, so the stairs remain
 * the last geometry layer. Only `renderPlan` draws them.
 */
function drawRailings(storey: Storey, view: View, opts: PlanOptions): Node[] {
  const out: Node[] = [];
  for (const r of storey.railings ?? []) {
    const d = unit(vsub(toVec(r.end), toVec(r.start)));
    const across = v(d.y, -d.x);
    const parts: Node[] = [
      line(view.toPx(toVec(r.start)), view.toPx(toVec(r.end)), { stroke: C.railing, "stroke-width": 1.2 }),
    ];
    if (!railingIsWallMounted(r)) {
      for (const p of railingPostPoints(r)) {
        const half = vscale(across, POST_SIZE / 2);
        parts.push(
          line(view.toPx(vadd(p, half)), view.toPx(vsub(p, half)), { stroke: C.railing, "stroke-width": 1.2 }),
        );
      }
    }
    if (opts.ids) parts.push(idLabel(view.toPx(v((r.start.x + r.end.x) / 2, (r.start.y + r.end.y) / 2)), r.id));
    out.push(group({ class: "railing", "data-id": r.id }, parts));
  }
  return out;
}

/**
 * Furnishings: the outline of each part's footprint, leaving out a part wholly under a higher one,
 * so what shows is what is seen from above (a table is its top, a chair its seat and back, a bath
 * its rim and recess). The same parts make the IFC body, so the plan and the 3D view cannot
 * disagree. Each carries its label (name or kind, and size) at its centre. Drawn after the walls and
 * before the railings and stairs. Only `renderPlan` draws them.
 */
function drawFurnishings(storey: Storey, view: View, opts: PlanOptions): Node[] {
  const out: Node[] = [];
  for (const f of storey.furnishings ?? []) {
    const stroke = C[FURNISHING_IFC[f.kind].class];
    const parts: Node[] = visibleParts(furnishingGeometry(f).parts).map((p) =>
      polygon(partFootprint(f, p).map(view.toPx), { fill: "none", stroke, "stroke-width": 1 }),
    );
    const c = view.toPx(toVec(f.at));
    const label = furnishingLabel(f);
    const { title, size, idDy } = FURNISHING_LABEL;
    // Upright on the sheet, whatever the furnishing's rotation, so it always reads.
    parts.push(
      text(v(c.x, c.y + title.dy), label.title, {
        "font-size": title.size,
        "font-weight": "bold",
        "text-anchor": "middle",
        fill: C.ink,
      }),
      text(v(c.x, c.y + size.dy), label.size, { "font-size": size.size, "text-anchor": "middle", fill: C.ink }),
    );
    if (opts.ids) parts.push(idLabel(v(c.x, c.y + idDy), f.id));
    out.push(group({ class: "furnishing", "data-id": f.id }, parts));
  }
  return out;
}

function drawStairs(model: BuildingModel, storey: Storey, view: View, opts: PlanOptions): Node[] {
  const out: Node[] = [];
  for (const s of storey.stairs ?? []) {
    const rise = stairRise(model, storey, s);
    const levels = rise === null ? null : stairLevels(s, rise).segments;
    const parts: Node[] = [];
    s.segments.forEach((seg, i) => {
      if (seg.kind === "landing") {
        const pts = seg.outline.map(toVec);
        const body = [polygon(pts.map(view.toPx), { fill: "none", stroke: C.stair, "stroke-width": 1 })];
        if (opts.ids) body.push(idLabel(view.toPx(centroid(pts)), seg.id));
        parts.push(group({ class: "stair-landing", "data-id": seg.id }, body));
        return;
      }
      if (seg.kind === "winder") {
        const fan = winderFan(seg);
        const next = s.segments[i + 1];
        const path = [
          ...fan.walkingLine.slice(0, -1),
          next?.kind === "flight" ? toVec(next.start) : fan.walkingLine.at(-1)!,
        ];
        const outline = seg.outline.map(toVec);
        const body = [
          polygon(outline.map(view.toPx), { fill: "none", stroke: C.stair, "stroke-width": 1 }),
          ...fan.rays.map((r) => line(view.toPx(r.from), view.toPx(r.to), { stroke: C.stair, "stroke-width": 0.7 })),
          ...winderArrow(path, view),
        ];
        if (opts.ids) body.push(idLabel(view.toPx(centroid(outline)), seg.id));
        parts.push(group({ class: "stair-winder", "data-id": seg.id }, body));
        return;
      }
      const level = levels?.[i];
      const going = level?.kind === "flight" ? level.going : 0;
      const body = [
        polygon(flightFootprint(seg).map(view.toPx), { fill: "none", stroke: C.stair, "stroke-width": 1 }),
        ...flightTreads(seg, going).map((t) =>
          line(view.toPx(t.from), view.toPx(t.to), { stroke: C.stair, "stroke-width": 0.7 }),
        ),
        ...flightArrow(seg, view),
      ];
      if (opts.ids)
        body.push(
          idLabel(view.toPx(vadd(toVec(seg.start), vscale(vsub(toVec(seg.end), toVec(seg.start)), 0.4))), seg.id),
        );
      parts.push(group({ class: "stair-flight", "data-id": seg.id }, body));
    });
    if (opts.ids) {
      const pts = stairPoints({ ...storey, stairs: [s] });
      if (pts.length) parts.push(idLabel(view.toPx(centroid(pts)), s.id));
    }
    out.push(group({ class: "stair", "data-id": s.id }, parts));
  }
  return out;
}

export function renderPlan(model: BuildingModel, storey: Storey, opts: PlanOptions): string {
  const northAngle = model.site.northAngle ?? 0;
  const turn = opts.orientation === "project" ? 0 : northAngle;
  const extent = streetExtent(model);
  const streetLabels: PlanStreet[] = (model.streets ?? []).flatMap((street) => {
    const label = planStreetLabel(street, extent, turn);
    return label ? [{ id: street.id, name: street.name, label }] : [];
  });
  const view = makeView(storey, {
    railings: true,
    furnishings: true,
    structure: true,
    drainage: true,
    canopies: true,
    surrounds: true,
    turn,
    ...(opts.context ? { context: opts.context } : {}),
    streetLabels,
  });
  const walls = storey.walls.filter((w) => wallLength(w) > 0);
  const wallById = new Map(walls.map((w) => [w.id, w]));
  const out: Node[] = [];

  // Slabs: fill the floor, with a dashed outline beneath everything. Room fills sit on top.
  for (const s of storey.slabs) {
    out.push(
      polygon(
        s.outline.map((p) => view.toPx(toVec(p))),
        {
          class: "slab",
          "data-id": s.id,
          fill: slabFill(s.material),
          stroke: C.slab,
          "stroke-width": 0.8,
          "stroke-dasharray": "6 3",
        },
      ),
    );
  }

  // Cut door openings show paper over the slab fill, as the viewer's wall tops do. Drawn before the
  // rooms so a room outline that runs into an opening still covers it, as the plan-vs-3D test checks.
  for (const o of storey.openings.filter(isWallOpening)) {
    const w = wallById.get(o.wallId);
    if (w && o.kind === "door" && isCut(o) && wallLength(w) > 0) out.push(drawDoorGap(w, o, view));
  }

  // Rooms: tinted fill; labels are drawn later so walls never cover them.
  for (const r of storey.rooms) {
    out.push(
      polygon(
        r.outline.map((p) => view.toPx(toVec(p))),
        { class: "room", "data-id": r.id, fill: C.room, stroke: "none" },
      ),
    );
  }

  // Context models sit under the building's walls and over its floor fills.
  out.push(...drawContext(view));

  // Street names sit on the road above the context and beneath the building's walls.
  out.push(...drawStreetNames(streetLabels, view));

  out.push(...wallsAndOpenings(storey, view, model.components, "swing", true));

  out.push(...drawSurrounds(storey, view, opts));

  out.push(...drawStructure(storey, view, opts));

  out.push(...drawDrainage(storey, view, opts));

  out.push(...drawChimneys(storey, view, opts));

  out.push(...drawCanopies(storey, view, opts));

  // Dormers sit above the cut, but an attic plan still shows where they are, as a wall plan shows
  // its windows.
  const windowDesigns = new Map((model.components?.windows ?? []).map((c) => [c.id, c]));
  out.push(...dormerNodes(storey, view, windowDesigns));

  out.push(...drawFurnishings(storey, view, opts));

  out.push(...drawRailings(storey, view, opts));

  out.push(...drawStairs(model, storey, view, opts));

  out.push(...roomLabels(storey, view, opts));

  if (opts.ids) {
    for (const w of walls) {
      const p = view.toPx(wallPoint(w, wallLength(w) * 0.25, (faceOffsets(w).left + faceOffsets(w).right) / 2));
      out.push(idLabel(p, w.id));
    }
    for (const o of storey.openings.filter(isWallOpening)) {
      const w = wallById.get(o.wallId);
      if (!w) continue;
      const { left, right } = faceOffsets(w);
      const p = view.toPx(wallPoint(w, o.offsetAlongWall + o.width / 2, (left + right) / 2));
      out.push(idLabel(p, o.id));
    }
    const planeById = new Map((storey.roofs ?? []).flatMap((r) => r.planes).map((p) => [p.id, p]));
    for (const d of storey.dormers ?? []) {
      const plane = planeById.get(d.roofPlaneId);
      if (!plane) continue;
      const q = framePoint(plane, d.offsetAlongEaves + d.width / 2, d.offsetUpSlope + d.depth / 2, plane.thickness);
      out.push(idLabel(view.toPx(v(q.x, q.y)), d.id));
    }
  }

  out.push(...overallDimensions(view));

  const title = `${model.building.name} — ${storey.name} plan`;
  const sub = `Elevation ${storey.elevation} mm · dimensions in mm · 1 px = ${num(1 / PX_PER_MM)} mm`;
  out.push(text(v(MARGIN.left, 28), title, { "font-size": 18, "font-weight": "bold", fill: C.ink }));
  out.push(text(v(MARGIN.left, 46), sub, { "font-size": 11, fill: C.dim }));
  // Where the ground is, and whether this storey is above it: the same rule as the IFC's AboveGround.
  const ground = groundLevel(model);
  const status = groundStatus(storey, ground, new Map(model.storeys.map((s) => [s.id, s])));
  out.push(
    text(v(MARGIN.left, 60), `Ground level ${ground} mm · ${GROUND_STATUS_TEXT[status]}`, {
      "font-size": 11,
      fill: C.dim,
    }),
  );
  // Top right, clear of the overall dimension line below it whichever way the "N" falls.
  out.push(northArrow(v(view.width - 35, 40), northAngle - view.turn));
  out.push(scaleBar(v(MARGIN.left, view.height - 40)));

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${view.width}" height="${view.height}" viewBox="0 0 ${view.width} ${view.height}" font-family="${FONT}">`,
    // Only a storey with a material wall carries the patterns, so an unmarked plan is byte-identical.
    ...(storey.walls.some((w) => w.material) ? [HATCH_DEFS] : []),
    serialise(el("rect", { x: 0, y: 0, width: view.width, height: view.height, fill: C.paper })),
    ...out.map(serialise),
    "</svg>",
    "",
  ].join("\n");
}
