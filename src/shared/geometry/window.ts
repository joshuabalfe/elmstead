import type { Window, WindowComponent } from "../schema/schema.js";
import { archClippedArea, archGeometry, type ArchGeometry } from "./arch.js";

/** Depth (mm, across the wall) of frames and glazing bars; deeper than the glass so they stand proud of it. */
export const GLAZING_BAR_DEPTH = 70;
/** Width (mm) of the frame a window has when its design does not specify one. */
export const DEFAULT_FRAME_WIDTH = 50;

/** The width of a window's frame: its design's, or the default when there is no design or it has no frame. */
export function windowFrameWidth(design?: Pick<WindowComponent, "frame">): number {
  return design?.frame?.width ?? DEFAULT_FRAME_WIDTH;
}

/** Thickness of the simple door leaf / glazing panel bodies. */
export const PANEL_THICKNESS = 50;

/** A rectangle in the window's own elevation: x from its left edge, z up from its sill, mm. */
export interface Rect {
  x: number;
  z: number;
  w: number;
  h: number;
}

export interface WindowDivision {
  panes: Rect[];
  bars: Rect[];
  frame: Rect[];
  /** The arched head, when the window has one; each piece is clipped to it (see pieceArea). */
  arch?: ArchGeometry | undefined;
}

/**
 * How a window's opening divides into frame, glass panes and the bars between them, from its
 * component (ratios and widths, so one design fits any size). Without a design's frame it has the default frame; without glazing it is one pane.
 *
 * The pieces never overlap: the frame's head and sill run the full width with the jambs between
 * them. With one column grid (no `rowColumns`, or a uniform one) vertical bars run the full height
 * and horizontal bars only between them; with per-row columns each row's verticals span only that
 * row, and the band between two rows is segmented by the lower row's columns, each segment but the
 * last widened by the bar width to cover the crossings. So their areas add up to the opening's,
 * and volumes can be checked exactly.
 */
export function windowDivision(
  win: Pick<Window, "width" | "height" | "arch">,
  design?: Pick<WindowComponent, "glazing" | "frame">,
): WindowDivision {
  const f = windowFrameWidth(design);
  const arch = win.arch ? archGeometry(win.width, win.height, win.arch.rise) : undefined;
  const frame: Rect[] = f
    ? [
        { x: 0, z: 0, w: win.width, h: f },
        { x: 0, z: win.height - f, w: win.width, h: f },
        { x: 0, z: f, w: f, h: win.height - 2 * f },
        { x: win.width - f, z: f, w: f, h: win.height - 2 * f },
      ]
    : [];
  const inner = { x: f, z: f, w: win.width - 2 * f, h: win.height - 2 * f };
  const glazing = design?.glazing;
  if (!glazing) return { panes: [inner], bars: [], frame, arch };
  const { columns, rows, barWidth: b, rowColumns } = glazing;
  const levels = spans(inner.h, rows, b);
  const colsPerRow = levels.map((_, j) => spans(inner.w, rowColumns?.[j] ?? columns, b));
  const panes: Rect[] = [];
  const bars: Rect[] = [];
  const sameSpans = (a: [number, number][], c: [number, number][]) =>
    a.length === c.length && a.every(([x, w], i) => x === c[i]![0] && w === c[i]![1]);
  if (colsPerRow.every((c) => sameSpans(c, colsPerRow[0]!))) {
    // One grid for every row: the legacy division, rect-for-rect.
    const cols = colsPerRow[0]!;
    cols.forEach(([x, w], i) => {
      if (i > 0) bars.push({ x: inner.x + x - b, z: inner.z, w: b, h: inner.h });
      levels.forEach(([z, h], j) => {
        panes.push({ x: inner.x + x, z: inner.z + z, w, h });
        if (j > 0) bars.push({ x: inner.x + x, z: inner.z + z - b, w, h: b });
      });
    });
    return { panes, bars, frame, arch };
  }
  levels.forEach(([z, h], j) => {
    const cols = colsPerRow[j]!;
    cols.forEach(([x, w], i) => {
      panes.push({ x: inner.x + x, z: inner.z + z, w, h });
      if (i > 0) bars.push({ x: inner.x + x - b, z: inner.z + z, w: b, h });
    });
    if (j > 0) {
      // The band above the lower row, segmented by its columns; all but the last segment take the
      // crossing square too, so the band is covered exactly.
      const lower = colsPerRow[j - 1]!;
      lower.forEach(([x, w], i) => {
        bars.push({ x: inner.x + x, z: inner.z + z - b, w: i < lower.length - 1 ? w + b : w, h: b });
      });
    }
  });
  return { panes, bars, frame, arch };
}

/** [start, size] of each pane along a length split by bars `b` wide, panes in the given ratios. */
export function spans(length: number, ratios: readonly number[], b: number): [number, number][] {
  const glass = length - (ratios.length - 1) * b;
  const total = ratios.reduce((a, r) => a + r, 0);
  let at = 0;
  return ratios.map((r) => {
    const size = (glass * r) / total;
    const span: [number, number] = [at, size];
    at += size + b;
    return span;
  });
}

/** A division piece's area: its rect clipped to the arch when there is one, else its rect area. */
export function pieceArea(division: WindowDivision, r: Rect): number {
  return division.arch ? archClippedArea(division.arch, r.x, r.x + r.w, r.z, r.z + r.h) : r.w * r.h;
}

/** The whole division's area: its pieces' clipped areas, which add up to the opening's. */
export function divisionArea(division: WindowDivision): number {
  const sum = (rs: Rect[]) => rs.reduce((a, r) => a + pieceArea(division, r), 0);
  return sum(division.panes) + sum(division.bars) + sum(division.frame);
}
