import type { Door, DoorComponent, DoorGlazing, Room, Wall } from "../schema/schema.js";
import { pointInPolygon } from "./polygon.js";
import { faceOffsets, wallPoint } from "./wall.js";
import { GLAZING_BAR_DEPTH, PANEL_THICKNESS, spans, type Rect } from "./window.js";

/** Width (mm) of the stiles, rails and muntins of a four-panel door. */
export const RAIL_WIDTH = 100;
/** Depth (mm) of a four-panel door's panels; the framework is the leaf's full depth, so they are recessed. */
export const INSET_PANEL_THICKNESS = 20;
/** A rolling door's slat pitch (mm): a slat and the groove above it. */
export const SLAT_PITCH = 100;
/** The groove (mm) between a rolling door's slats. */
export const SLAT_GROOVE = 10;
/**
 * The depth (mm) of a door's body across its wall: with a frame (its design's `frame`), the deeper
 * of the 70 mm frame and the 50 mm leaf; without one, the leaf alone (review).
 */
export const doorBodyDepth = (framed: boolean): number =>
  framed ? Math.max(GLAZING_BAR_DEPTH, PANEL_THICKNESS) : PANEL_THICKNESS;

/** Whether a door's design gives it a frame, which deepens its body. */
export const isFramed = (design: Pick<DoorComponent, "frame"> | undefined): boolean => (design?.frame?.width ?? 0) > 0;

/**
 * Where a door's leaf stands across its wall, in the wall's `across` coordinate (left of its line is
 * positive): the middle of its body. Centred in the wall unless the door sets `leafAt`, when the
 * body's face (`doorBodyDepth(framed)` deep) is `setback` back from that face of the wall.
 */
export function doorLeafAcross(
  w: Pick<Wall, "thickness" | "justification">,
  d: Pick<Door, "leafAt">,
  framed: boolean,
): number {
  const { left, right } = faceOffsets(w);
  if (!d.leafAt) return (left + right) / 2;
  const inset = (d.leafAt.setback ?? 0) + doorBodyDepth(framed) / 2;
  return d.leafAt.face === "left" ? left - inset : right + inset;
}

/** How far (mm) beyond a wall's face to look for a room when deciding whether a door is internal. */
const ROOM_PROBE = 100;
/** The panel rows' heights, bottom to top, as ratios: the upper panels are taller. */
const PANEL_ROWS = [2, 3] as const;
const PANEL_COLUMNS = 2;

export interface DoorDivision {
  leaf: Rect;
  frame: Rect[];
  /** A glazed or four-panel leaf's stiles, rails and muntins or bars; empty for a plain leaf. They tile the leaf with `panels` and `glazing`. */
  members: Rect[];
  /** A four-panel leaf's recessed panels, or a rolling curtain's grooves; empty for a plain or glazed leaf. */
  panels: Rect[];
  /** A glazed leaf's recessed glass panes; empty for a plain or four-panel leaf. */
  glazing: Rect[];
}

/** Whether a room of the storey lies just beyond each face of a wall, level with the middle of an opening. */
export function roomSides(
  wall: Wall,
  opening: { offsetAlongWall: number; width: number },
  rooms: readonly Pick<Room, "outline">[],
): { left: boolean; right: boolean } {
  const { left, right } = faceOffsets(wall);
  const along = opening.offsetAlongWall + opening.width / 2;
  const inRoom = (across: number): boolean => {
    const p = wallPoint(wall, along, across);
    return rooms.some((r) => pointInPolygon(p, r.outline));
  };
  return { left: inRoom(left + ROOM_PROBE), right: inRoom(right - ROOM_PROBE) };
}

/**
 * Whether a door is internal: a room of its storey on each side of its wall, level with the middle
 * of the door. A door with outdoors, or nothing modelled, on either side is not, and keeps a plain leaf.
 */
export function isInternalDoor(
  wall: Wall,
  door: Pick<Door, "offsetAlongWall" | "width">,
  rooms: readonly Pick<Room, "outline">[],
): boolean {
  const sides = roomSides(wall, door, rooms);
  return sides.left && sides.right;
}

/**
 * How a door opening divides into its frame and leaf, from its component. The frame has jambs and
 * a head but no sill, so the leaf reaches the floor; the pieces do not overlap and tile the
 * opening. Without a frame the leaf fills it.
 *
 * A `panelled` leaf (an internal door) is further divided into a four-panel door: two stiles the
 * full height, rails across between them, a muntin between each row's two panels, and the four
 * panels in what is left. Members and panels tile the leaf. A leaf too small to leave a panel
 * stays plain.
 *
 * A design with `glazing` takes precedence over `panelled`: the leaf has stiles and a head rail
 * `railWidth` wide (100 mm without it), a solid lower leaf to `solidHeight` (default the rail
 * width, the bottom rail), and glass panes
 * between bars. Members and glazing tile the leaf; a leaf too small for that stays plain.
 *
 * A `sliding` door's glazing columns are its leaves: the columns' ratios share the leaf space
 * with no bars between (leaves abut, stile to stile), and each leaf carries its own stiles, head
 * rail, solid lower leaf and glass rows. If any leaf is too small for its glass the whole door
 * stays plain.
 *
 * A `rolling` door's leaf is a slatted curtain, whatever its design or `panelled`: `members` are
 * its slats and `panels` the grooves between them (see `rollingCurtain`).
 */
export function doorDivision(
  d: Pick<Door, "width" | "height" | "sliding" | "rolling">,
  design?: Pick<DoorComponent, "frame" | "glazing">,
  panelled = false,
): DoorDivision {
  const f = design?.frame?.width ?? 0;
  const frame: Rect[] = f
    ? [
        { x: 0, z: 0, w: f, h: d.height - f },
        { x: d.width - f, z: 0, w: f, h: d.height - f },
        { x: 0, z: d.height - f, w: d.width, h: f },
      ]
    : [];
  const leaf = { x: f, z: 0, w: d.width - 2 * f, h: d.height - f };
  if (d.rolling) return { leaf, frame, ...rollingCurtain(leaf), glazing: [] };
  if (design?.glazing) {
    const glazed = d.sliding ? slidingLeaves(leaf, design.glazing) : glazedLeaf(leaf, design.glazing);
    return { leaf, frame, ...glazed, panels: [] };
  }
  return { leaf, frame, ...(panelled ? fourPanels(leaf) : { members: [], panels: [] }), glazing: [] };
}

/**
 * A rolling door's curtain: floor(h / 100) slats from the bottom on a 100 mm pitch, each but the top
 * one 90 mm high with a 10 mm groove above it, and the top slat taking what is left (100 mm up to
 * just under 200 mm) with no groove, so the head never ends in a sliver. Slats and grooves span the
 * leaf's width and tile it. A leaf under one pitch high is a single slat, and a leaf the frame
 * fills (no height left) has none.
 */
function rollingCurtain(leaf: Rect): Pick<DoorDivision, "members" | "panels"> {
  if (leaf.h <= 0) return { members: [], panels: [] };
  const n = Math.max(1, Math.floor(leaf.h / SLAT_PITCH));
  const members: Rect[] = [];
  const panels: Rect[] = [];
  for (let i = 0; i < n - 1; i++) {
    const z = leaf.z + i * SLAT_PITCH;
    members.push({ x: leaf.x, z, w: leaf.w, h: SLAT_PITCH - SLAT_GROOVE });
    panels.push({ x: leaf.x, z: z + SLAT_PITCH - SLAT_GROOVE, w: leaf.w, h: SLAT_GROOVE });
  }
  const topZ = (n - 1) * SLAT_PITCH;
  members.push({ x: leaf.x, z: leaf.z + topZ, w: leaf.w, h: leaf.h - topZ });
  return { members, panels };
}

/**
 * A sliding door's leaf spans: the columns' ratios share the leaf width with no bars between,
 * the last leaf snapped to the edge (ratio arithmetic drifts). The glass check tests these same
 * widths, so check and geometry agree on the plain fallback even at the no-glass boundary.
 */
export function slidingLeafSpans(leafWidth: number, columns: readonly number[]): [number, number][] {
  const widths = spans(leafWidth, columns, 0);
  const last = widths[widths.length - 1];
  if (last) last[1] = leafWidth - last[0];
  return widths;
}

/**
 * A sliding door's leaves: one per glazing column, each a glazed leaf of its own (single column
 * within), abutting with no bar between so neighbouring leaves meet stile to stile. Any leaf too
 * small for its glass leaves the whole door plain, as a single leaf too small does.
 */
function slidingLeaves(leaf: Rect, g: DoorGlazing): Pick<DoorDivision, "members" | "glazing"> {
  const members: Rect[] = [];
  const glazing: Rect[] = [];
  for (const [x, w] of slidingLeafSpans(leaf.w, g.columns)) {
    const part = glazedLeaf({ x: leaf.x + x, z: leaf.z, w, h: leaf.h }, { ...g, columns: [1] });
    if (!part.glazing.length) return { members: [], glazing: [] };
    members.push(...part.members);
    glazing.push(...part.glazing);
  }
  return { members, glazing };
}

/**
 * A glazed leaf's stiles, head rail, solid lower leaf and bars, and the panes between them. The
 * stiles and head rail are `railWidth` wide (100 mm without it), the solid lower leaf
 * `solidHeight` (the rail width without it). With
 * one column grid (no `rowColumns`, or a uniform one) the verticals run the full glass height;
 * with per-row columns each row's verticals span only that row and the band between two rows is
 * segmented by the lower row's columns, each segment but the last widened by the bar width to
 * cover the crossings — the window's rule (src/shared/geometry/window.ts), so areas add up.
 */
function glazedLeaf(leaf: Rect, g: DoorGlazing): Pick<DoorDivision, "members" | "glazing"> {
  const r = g.railWidth ?? RAIL_WIDTH;
  const b = g.barWidth;
  const solid = g.solidHeight ?? r;
  const glassX = leaf.x + r;
  const glassW = leaf.w - 2 * r;
  const glassZ = leaf.z + solid;
  const glassH = leaf.h - solid - r;
  if (glassW <= 0 || glassH <= 0) return { members: [], glazing: [] };
  const rows = spans(glassH, g.rows, b);
  // Snap the last pane in each direction to the glass edge: ratio arithmetic accumulates a float
  // error that would otherwise run it a hair under the stile or head rail.
  const lastRow = rows[rows.length - 1];
  if (lastRow) lastRow[1] = glassH - lastRow[0];
  const colsPerRow = rows.map((_, j) => {
    const cols = spans(glassW, g.rowColumns?.[j] ?? g.columns, b);
    const lastCol = cols[cols.length - 1];
    if (lastCol) lastCol[1] = glassW - lastCol[0];
    return cols;
  });
  // Bars that leave no glass make the leaf plain, as a leaf too small for its panels does.
  if (rows.some(([, h]) => h <= 0) || colsPerRow.some((c) => c.some(([, w]) => w <= 0))) {
    return { members: [], glazing: [] };
  }
  const members: Rect[] = [
    { x: leaf.x, z: leaf.z, w: r, h: leaf.h },
    { x: leaf.x + leaf.w - r, z: leaf.z, w: r, h: leaf.h },
    { x: glassX, z: leaf.z + leaf.h - r, w: glassW, h: r },
  ];
  if (solid > 0) members.push({ x: glassX, z: leaf.z, w: glassW, h: solid });
  const glazing: Rect[] = [];
  const sameSpans = (a: [number, number][], c: [number, number][]) =>
    a.length === c.length && a.every(([x, w], i) => x === c[i]![0] && w === c[i]![1]);
  if (colsPerRow.every((c) => sameSpans(c, colsPerRow[0]!))) {
    // One grid for every row: the legacy division, rect-for-rect.
    const cols = colsPerRow[0]!;
    cols.forEach(([x, w], i) => {
      if (i > 0) members.push({ x: glassX + x - b, z: glassZ, w: b, h: glassH });
      rows.forEach(([z, h], j) => {
        glazing.push({ x: glassX + x, z: glassZ + z, w, h });
        if (j > 0) members.push({ x: glassX + x, z: glassZ + z - b, w, h: b });
      });
    });
    return { members, glazing };
  }
  rows.forEach(([z, h], j) => {
    const cols = colsPerRow[j]!;
    cols.forEach(([x, w], i) => {
      glazing.push({ x: glassX + x, z: glassZ + z, w, h });
      if (i > 0) members.push({ x: glassX + x - b, z: glassZ + z, w: b, h });
    });
    if (j > 0) {
      // The band above the lower row, segmented by its columns; all but the last segment take the
      // crossing square too, so the band is covered exactly.
      const lower = colsPerRow[j - 1]!;
      lower.forEach(([x, w], i) => {
        members.push({ x: glassX + x, z: glassZ + z - b, w: i < lower.length - 1 ? w + b : w, h: b });
      });
    }
  });
  return { members, glazing };
}

/** A leaf's stiles, rails, muntins and panels, or none if it is too small to leave a panel. */
function fourPanels(leaf: Rect): Pick<DoorDivision, "members" | "panels"> {
  const r = RAIL_WIDTH;
  const rails = PANEL_ROWS.length + 1;
  const stiles = PANEL_COLUMNS + 1;
  if (leaf.w <= stiles * r || leaf.h <= rails * r) return { members: [], panels: [] };
  const panelW = (leaf.w - stiles * r) / PANEL_COLUMNS;
  const glassH = leaf.h - rails * r;
  const ratios = PANEL_ROWS.reduce((a, b) => a + b, 0);
  const inner = { x: leaf.x + r, w: leaf.w - 2 * r };
  const members: Rect[] = [
    { x: leaf.x, z: leaf.z, w: r, h: leaf.h },
    { x: leaf.x + leaf.w - r, z: leaf.z, w: r, h: leaf.h },
  ];
  const panels: Rect[] = [];
  let z = leaf.z;
  members.push({ ...inner, z, h: r });
  z += r;
  PANEL_ROWS.forEach((ratio) => {
    const h = (glassH * ratio) / ratios;
    for (let c = 0; c < PANEL_COLUMNS; c++) {
      const x = inner.x + c * (panelW + r);
      panels.push({ x, z, w: panelW, h });
      if (c < PANEL_COLUMNS - 1) members.push({ x: x + panelW, z, w: r, h });
    }
    z += h;
    members.push({ ...inner, z, h: r });
    z += r;
  });
  return { members, panels };
}
