/**
 * A window's circular arched head, in the window's own elevation: x from its left edge, z up from its
 * sill, mm. The head spans the width, springing at `height - rise` with the apex at `height`. The arc
 * is exact (centre and radius), and areas under it are closed-form integrals, so the clipped grid's
 * pane areas add up exactly and the round-trip can expect them.
 */

export interface ArchGeometry {
  width: number;
  height: number;
  rise: number;
  /** The springing line: `height - rise`, where the arc meets the jambs. */
  springing: number;
  /** The arc's radius. */
  R: number;
  /** The arc centre's x (the window's centre line). */
  cx: number;
  /** The arc centre's z: on the springing line for a semicircle, below it for a segmental arch. */
  cz: number;
}

/** The arc through the two springing corners and the apex, from the width, height and rise. */
export function archGeometry(width: number, height: number, rise: number): ArchGeometry {
  const R = (rise * rise + (width / 2) ** 2) / (2 * rise);
  const springing = height - rise;
  return { width, height, rise, springing, R, cx: width / 2, cz: springing - (R - rise) };
}

/** The opening's top edge at x: the arc's height, for x in [0, width]. */
export function archTopAt(a: ArchGeometry, x: number): number {
  const dx = x - a.cx;
  return a.cz + Math.sqrt(Math.max(0, a.R * a.R - dx * dx));
}

/** Antiderivative of archTopAt: the area under the arc down to z = 0, from x = 0 to x. */
function arcIntegral(a: ArchGeometry, x: number): number {
  const dx = x - a.cx;
  const s = Math.sqrt(Math.max(0, a.R * a.R - dx * dx));
  return a.cz * x + 0.5 * dx * s + 0.5 * a.R * a.R * Math.asin(Math.max(-1, Math.min(1, dx / a.R)));
}

/** The circular-segment head area above the springing line (a semicircle's is π R² / 2). */
export function archSegmentArea(a: ArchGeometry): number {
  return arcIntegral(a, a.width) - arcIntegral(a, 0) - a.width * a.springing;
}

/** The whole arched opening's area: the rectangular body plus the segment head. */
export function archOpeningArea(a: ArchGeometry): number {
  return a.width * a.springing + archSegmentArea(a);
}

/**
 * The area of the rect [x0, x1] × [z0, z1] clipped to under the arc — the part of a grid piece that
 * lies in the opening. Exact: the x-range is split where the arc crosses z0 and z1, and each stretch
 * integrates in closed form. A piece wholly below the springing keeps its full rect area.
 */
export function archClippedArea(a: ArchGeometry, x0: number, x1: number, z0: number, z1: number): number {
  x0 = Math.max(0, x0);
  x1 = Math.min(a.width, x1);
  if (x1 <= x0 || z1 <= z0) return 0;
  const cross = (level: number): number[] => {
    const d2 = a.R * a.R - (level - a.cz) ** 2;
    if (d2 < 0) return [];
    const d = Math.sqrt(d2);
    return [a.cx - d, a.cx + d].filter((x) => x > x0 && x < x1);
  };
  const pts = [x0, ...cross(z0), ...cross(z1), x1].sort((p, q) => p - q);
  let area = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const lo = pts[i]!;
    const hi = pts[i + 1]!;
    const top = archTopAt(a, (lo + hi) / 2);
    if (top <= z0) continue; // the arc is below the piece here: no opening
    if (top >= z1)
      area += (hi - lo) * (z1 - z0); // the arc is above the piece: full height
    else area += arcIntegral(a, hi) - arcIntegral(a, lo) - z0 * (hi - lo); // the arc crosses the piece
  }
  return area;
}
