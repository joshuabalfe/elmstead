import type { Dormer, Room, Wall, Window } from "../schema/schema.js";
import { roomSides } from "./door.js";
import { openingExtent } from "./opening.js";
import { faceOffsets } from "./wall.js";

/** How far (mm) an external sill board stands proud of the outer face. */
export const SILL_PROUD = 60;
/** How far (mm) the board runs past each side of the opening, like a sill's horns. */
export const SILL_HORN = 50;
/** The board's thickness (mm). */
export const SILL_THICKNESS = 30;
/**
 * How far (mm) the board's top sits below the opening's bottom. The wall's own sill face is in that
 * plane, and the board's embedded strip would share it, so the two would z-fight, speckling the
 * white board with the face's colour.
 */
export const SILL_DROP = 1;
/** How far (mm) the board runs into the wall, so it sits in the masonry rather than against it. */
export const SILL_EMBED = 20;

/** A wall window's external sill board, in the window's own frame (X along the wall from the opening's centre, Y across it from mid-thickness, positive to the wall's left, Z up from the sill). */
export interface WallSill {
  /** The wall face the board stands on, the outside one. */
  side: "left" | "right";
  /** Its length along the wall: the opening's extent at that face, plus a horn each side. */
  width: number;
  /** Its centre along the wall, from the opening's centre. */
  centreX: number;
  /** Its centre across the wall, from the wall's mid-thickness. */
  centreY: number;
  /** Across the wall: embedded plus proud. */
  depth: number;
  thickness: number;
  /** Its underside, up from the opening's bottom (negative). */
  bottom: number;
  volume: number;
}

/** A dormer window's external sill board, in the front wall's frame (X across, Y up from the sill, Z through the wall, 0 at the outer face and negative outwards). */
export interface DormerSill {
  width: number;
  /** Its centre across, from the window's centre. */
  centreX: number;
  /** Where it starts through the wall: the outer end, `-SILL_PROUD`. */
  z: number;
  /** Through the wall: proud plus embedded. */
  depth: number;
  thickness: number;
  /** Its underside, up from the window's sill (negative). */
  bottom: number;
  volume: number;
}

const DEPTH = SILL_EMBED + SILL_PROUD;
const volumeOf = (width: number): number => width * DEPTH * SILL_THICKNESS;

/**
 * The face of a wall that a window looks outdoors from: the one without a room beside it. A room
 * on one side means the other is outside; no room on either side falls back to the wall's right
 * face, the outside of a wall drawn clockwise; rooms on both sides mean an internal window and no
 * outside face.
 */
export function outsideFace(
  wall: Wall,
  window: Pick<Window, "offsetAlongWall" | "width">,
  rooms: readonly Pick<Room, "outline">[],
): "left" | "right" | undefined {
  const { left, right } = roomSides(wall, window, rooms);
  if (left && right) return undefined;
  return left ? "right" : right ? "left" : "right";
}

/** A wall window's external sill, or undefined if it is switched off or the window is internal. */
export function wallSill(wall: Wall, window: Window, rooms: readonly Pick<Room, "outline">[]): WallSill | undefined {
  if (window.externalSill === false) return undefined;
  const side = outsideFace(wall, window, rooms);
  if (!side) return undefined;
  const [from, to] = openingExtent(wall, window, side);
  const { left, right } = faceOffsets(wall);
  const face = (side === "left" ? left : right) - (left + right) / 2;
  const width = to - from + 2 * SILL_HORN;
  return {
    side,
    width,
    centreX: (from + to) / 2 - (window.offsetAlongWall + window.width / 2),
    centreY: face + ((side === "left" ? 1 : -1) * (SILL_PROUD - SILL_EMBED)) / 2,
    depth: DEPTH,
    thickness: SILL_THICKNESS,
    bottom: -(SILL_DROP + SILL_THICKNESS),
    volume: volumeOf(width),
  };
}

/** A dormer window's external sill on its front wall's outer face, or undefined if it is switched off. */
export function dormerSill(d: Pick<Dormer, "window">): DormerSill | undefined {
  if (d.window.externalSill === false) return undefined;
  return {
    width: d.window.width + 2 * SILL_HORN,
    centreX: 0,
    z: -SILL_PROUD,
    depth: DEPTH,
    thickness: SILL_THICKNESS,
    bottom: -(SILL_DROP + SILL_THICKNESS),
    volume: volumeOf(d.window.width + 2 * SILL_HORN),
  };
}
