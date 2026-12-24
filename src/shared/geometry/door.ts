import type { Door, DoorComponent, DoorGlazing, Room, Wall } from "../schema/schema.js";
import { pointInPolygon } from "./polygon.js";
import { faceOffsets, wallPoint } from "./wall.js";
import { spans, type Rect } from "./window.js";

/** Width (mm) of the stiles, rails and muntins of a four-panel door. */
export const RAIL_WIDTH = 100;
/** Depth (mm) of a four-panel door's panels; the framework is the leaf's full depth, so they are recessed. */
export const INSET_PANEL_THICKNESS = 20;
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
  /** A four-panel leaf's recessed panels; empty for a plain or glazed leaf. */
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
 * A design with `glazing` takes precedence over `panelled`: the leaf has 100 mm stiles and a head
 * rail, a solid lower leaf to `solidHeight` (default 100 mm, the bottom rail), and glass panes
 * between bars. Members and glazing tile the leaf; a leaf too small for that stays plain.
 *
 * A `sliding` door's glazing columns are its leaves: the columns' ratios share the leaf space
 * with no bars between (leaves abut, stile to stile), and each leaf carries its own stiles, head
 * rail, solid lower leaf and glass rows. If any leaf is too small for its glass the whole door
 * stays plain.
 */
export function doorDivision(
  d: Pick<Door, "width" | "height" | "sliding">,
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
  if (design?.glazing) {
    const glazed = d.sliding ? slidingLeaves(leaf, design.glazing) : glazedLeaf(leaf, design.glazing);
    return { leaf, frame, ...glazed, panels: [] };
  }
  return { leaf, frame, ...(panelled ? fourPanels(leaf) : { members: [], panels: [] }), glazing: [] };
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

/** A glazed leaf's stiles, head rail, solid lower leaf and bars, and the panes between them. */
function glazedLeaf(leaf: Rect, g: DoorGlazing): Pick<DoorDivision, "members" | "glazing"> {
  const r = RAIL_WIDTH;
  const solid = g.solidHeight ?? r;
  const glassX = leaf.x + r;
  const glassW = leaf.w - 2 * r;
  const glassZ = leaf.z + solid;
  const glassH = leaf.h - solid - r;
  if (glassW <= 0 || glassH <= 0) return { members: [], glazing: [] };
  const cols = spans(glassW, g.columns, g.barWidth);
  const rows = spans(glassH, g.rows, g.barWidth);
  // Snap the last pane in each direction to the glass edge: ratio arithmetic accumulates a float
  // error that would otherwise run it a hair under the stile or head rail.
  const lastCol = cols[cols.length - 1];
  if (lastCol) lastCol[1] = glassW - lastCol[0];
  const lastRow = rows[rows.length - 1];
  if (lastRow) lastRow[1] = glassH - lastRow[0];
  // Bars that leave no glass make the leaf plain, as a leaf too small for its panels does.
  if (cols.some(([, w]) => w <= 0) || rows.some(([, h]) => h <= 0)) return { members: [], glazing: [] };
  const members: Rect[] = [
    { x: leaf.x, z: leaf.z, w: r, h: leaf.h },
    { x: leaf.x + leaf.w - r, z: leaf.z, w: r, h: leaf.h },
    { x: glassX, z: leaf.z + leaf.h - r, w: glassW, h: r },
  ];
  if (solid > 0) members.push({ x: glassX, z: leaf.z, w: glassW, h: solid });
  const glazing: Rect[] = [];
  cols.forEach(([x, w], i) => {
    if (i > 0) members.push({ x: glassX + x - g.barWidth, z: glassZ, w: g.barWidth, h: glassH });
    rows.forEach(([z, h], j) => {
      glazing.push({ x: glassX + x, z: glassZ + z, w, h });
      if (j > 0) members.push({ x: glassX + x, z: glassZ + z - g.barWidth, w, h: g.barWidth });
    });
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
