/**
 * Where a street name sits, shared by the plan drawings and the 3D viewer so both views agree.
 * A street is a straight carriageway run and its kerb-to-kerb width; its label lies just inside
 * the kerb nearest the building, along the run, turned to read upright for the given sheet turn.
 */
import { buildingPlanExtent } from "../geometry/ground.js";
import { CONTEXT_BAND } from "../geometry/placement.js";
import { convexOverlap, type Bounds } from "../geometry/polygon.js";
import { dot, len, perpLeft, unit, v, vadd, vscale, vsub, type Vec } from "../geometry/vec.js";
import type { BuildingModel, Street } from "../schema/schema.js";
import { STREET_LABEL } from "./style.js";

/** A street name's placement: its text box centre (plan mm), baseline angle (radians CCW from plan +x), letter height and estimated width (mm). */
export interface StreetLabel {
  at: Vec;
  angle: number;
  height: number;
  width: number;
}

const EPS = 1e-9;
const toVec = (p: { x: number; y: number }): Vec => v(p.x, p.y);

/** The model-wide building plan extent that street labels admit and frame against. */
export function streetExtent(model: Pick<BuildingModel, "storeys">): Bounds | null {
  return buildingPlanExtent(model);
}

/**
 * The run's direction, flipped so the text reads left to right on a sheet turned clockwise by
 * `turn` degrees (bottom to top when almost vertical). `turn` is the plan's effective turn
 * (`site.northAngle`, or 0 for project orientation; `site.northAngle` for the 3D top view).
 */
function readingDirection(from: Vec, to: Vec, turn: number): Vec {
  const u = unit(vsub(to, from));
  const a = (turn * Math.PI) / 180;
  const sx = u.x * Math.cos(a) + u.y * Math.sin(a);
  const sy = u.y * Math.cos(a) - u.x * Math.sin(a);
  return sx < -EPS || (Math.abs(sx) <= EPS && sy < 0) ? vscale(u, -1) : u;
}

/** The plan band: the extent grown by CONTEXT_BAND on every side. */
const bandCorners = (extent: Bounds): Vec[] => {
  const { minX, maxX, minY, maxY } = {
    minX: extent.minX - CONTEXT_BAND,
    maxX: extent.maxX + CONTEXT_BAND,
    minY: extent.minY - CONTEXT_BAND,
    maxY: extent.maxY + CONTEXT_BAND,
  };
  return [v(minX, minY), v(maxX, minY), v(maxX, maxY), v(minX, maxY)];
};

interface Frame {
  p0: Vec;
  u: Vec;
  n: Vec;
  L: number;
  band: Vec[];
  adjacent: boolean;
  /** The intersection of the run with the plan band's projection along the run, clipped to [0, L]. */
  overlap: [number, number];
  nearSide: number;
}

function frame(street: Street, extent: Bounds): Frame {
  const p0 = toVec(street.from);
  const p1 = toVec(street.to);
  const delta = vsub(p1, p0);
  const u = unit(delta);
  const n = perpLeft(u);
  const L = len(delta);
  const band = bandCorners(extent);
  const w2 = street.width / 2;
  const rect = [
    vadd(p0, vscale(n, w2)),
    vadd(vadd(p0, vscale(u, L)), vscale(n, w2)),
    vadd(vadd(p0, vscale(u, L)), vscale(n, -w2)),
    vadd(p0, vscale(n, -w2)),
  ];
  const adjacent = convexOverlap(rect, band);
  const along = band.map((c) => dot(vsub(c, p0), u));
  const overlap: [number, number] = [Math.max(0, Math.min(...along)), Math.min(L, Math.max(...along))];
  const centre = v((extent.minX + extent.maxX) / 2, (extent.minY + extent.maxY) / 2);
  const nearSide = dot(vsub(centre, p0), n) >= 0 ? 1 : -1;
  return { p0, u, n, L, band, adjacent, overlap, nearSide };
}

/** The text box's length in mm for a letter height. */
const textWidth = (name: string, height: number) => name.length * STREET_LABEL.charWidth * height;

/** The target letter height, clamped so the glyph box can sit inside the carriageway. */
const targetHeight = (street: Street) =>
  Math.max(0, Math.min(street.width * STREET_LABEL.heightShare, street.width - STREET_LABEL.kerbGap));

/** Centre the label in the run where the run is long enough for it. */
const anchorAlong = (mid: number, width: number, L: number) =>
  L >= width ? Math.min(Math.max(mid, width / 2), L - width / 2) : L / 2;

function placement(street: Street, f: Frame, along: number, height: number, turn: number): StreetLabel {
  const width = textWidth(street.name, height);
  const alongAt = anchorAlong(along, width, f.L);
  const across = f.nearSide * (street.width / 2 - STREET_LABEL.kerbGap - height / 2);
  const at = vadd(vadd(f.p0, vscale(f.u, alongAt)), vscale(f.n, across));
  const dir = readingDirection(toVec(street.from), toVec(street.to), turn);
  return { at, angle: Math.atan2(dir.y, dir.x), height, width };
}

/**
 * The plan's street label, or null when the street's carriageway does not overlap the plan band
 * (CONTEXT_BAND around the model-wide extent) or its name is too small to read at the plan edge.
 */
export function planStreetLabel(street: Street, extent: Bounds | null, turn: number): StreetLabel | null {
  if (!extent) return null;
  const f = frame(street, extent);
  if (!f.adjacent) return null;
  const available = Math.max(0, f.overlap[1] - f.overlap[0]);
  const fit = available > 0 ? (STREET_LABEL.fitShare * available) / (street.name.length * STREET_LABEL.charWidth) : 0;
  const height = Math.min(targetHeight(street), fit);
  if (height < STREET_LABEL.minHeight) return null;
  return placement(street, f, (f.overlap[0] + f.overlap[1]) / 2, height, turn);
}

/** The 3D viewer's street label: always present, near the building when the street is adjacent. */
export function street3dLabel(street: Street, extent: Bounds | null, turn: number): StreetLabel {
  const height = targetHeight(street);
  if (!extent) {
    const p0 = toVec(street.from);
    const p1 = toVec(street.to);
    const dir = readingDirection(p0, p1, turn);
    const at = vscale(vadd(p0, p1), 0.5);
    return { at, angle: Math.atan2(dir.y, dir.x), height, width: textWidth(street.name, height) };
  }
  const f = frame(street, extent);
  const along = f.adjacent ? (f.overlap[0] + f.overlap[1]) / 2 : f.L / 2;
  const width = textWidth(street.name, height);
  const across = f.nearSide * (street.width / 2 - STREET_LABEL.kerbGap - height / 2);
  const at = vadd(vadd(f.p0, vscale(f.u, anchorAlong(along, width, f.L))), vscale(f.n, across));
  const dir = readingDirection(toVec(street.from), toVec(street.to), turn);
  return { at, angle: Math.atan2(dir.y, dir.x), height, width };
}

/** The four corners of a label's text rectangle in plan mm, the width padded by 10 % for the sheet bounds. */
export function streetLabelCorners(label: StreetLabel): Vec[] {
  const dir = v(Math.cos(label.angle), Math.sin(label.angle));
  const across = perpLeft(dir);
  const halfW = (label.width * 1.1) / 2;
  const halfH = label.height / 2;
  return [
    vadd(vadd(label.at, vscale(dir, halfW)), vscale(across, halfH)),
    vadd(vadd(label.at, vscale(dir, -halfW)), vscale(across, halfH)),
    vadd(vadd(label.at, vscale(dir, -halfW)), vscale(across, -halfH)),
    vadd(vadd(label.at, vscale(dir, halfW)), vscale(across, -halfH)),
  ];
}
