import type { Door, DoorComponent, Room, Wall } from "../schema/schema.js";
import { pointInPolygon } from "./polygon.js";
import { faceOffsets, wallPoint } from "./wall.js";
import type { Rect } from "./window.js";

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
  /** A four-panel leaf's stiles, rails and muntins; empty for a plain leaf. They tile the leaf with `panels`. */
  members: Rect[];
  /** A four-panel leaf's recessed panels; empty for a plain leaf. */
  panels: Rect[];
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
 */
export function doorDivision(
  d: Pick<Door, "width" | "height">,
  design?: Pick<DoorComponent, "frame">,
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
  return { leaf, frame, ...(panelled ? fourPanels(leaf) : { members: [], panels: [] }) };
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
