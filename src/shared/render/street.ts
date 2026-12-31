/**
 * Where a street name sits, shared by the plan drawings and the 3D viewer so both views agree.
 * A street is a straight or once-bent carriageway run (from → bend → to) and its kerb-to-kerb
 * width; its label is centred on the middle of the run, along the segment there, turned to read
 * upright for the given sheet turn.
 */
import { planBounds, storeyFootprint } from "../geometry/extent.js";
import { CONTEXT_BAND } from "../geometry/placement.js";
import { convexOverlap, type Bounds } from "../geometry/polygon.js";
import { len, perpLeft, toVec, unit, v, vadd, vscale, vsub, type Vec } from "../geometry/vec.js";
import type { StoreyCollection } from "../schema/kinds.js";
import type { BuildingModel, Street } from "../schema/schema.js";
import { STREET_LABEL } from "./style.js";

/** A street name's placement: its text box centre (plan mm), baseline angle (radians CCW from plan +x), letter height and estimated width (mm). */
export interface StreetLabel {
  at: Vec;
  angle: number;
  height: number;
  width: number;
}

/** A plan street name: the street's id and name, with its computed label. */
export interface PlanStreet {
  id: string;
  name: string;
  label: StreetLabel;
}

const EPS = 1e-9;

/** A street is admitted and framed against the building footprint without its roof overhangs. */
const NOT_ROOF: ReadonlySet<StoreyCollection> = new Set(["roofs"]);

/** The model-wide building plan extent that street labels admit and frame against. */
export function streetExtent(model: Pick<BuildingModel, "storeys">): Bounds | null {
  return planBounds(model.storeys.flatMap((s) => storeyFootprint(s, NOT_ROOF)));
}

/** The run's points in order: from, the optional bend, to. */
const runPoints = (street: Street): Vec[] => [
  toVec(street.from),
  ...(street.bend ? [toVec(street.bend)] : []),
  toVec(street.to),
];

/** The total length (mm) of a street's run along its segments. */
export function streetRunLength(street: Street): number {
  const pts = runPoints(street);
  return pts.slice(1).reduce((sum, p, i) => sum + len(vsub(p, pts[i]!)), 0);
}

interface Run {
  total: number;
  mid: Vec;
  dir: Vec;
}

/** The middle of the run and the direction of the segment there. */
function runGeometry(street: Street): Run {
  const pts = runPoints(street);
  const segments = pts
    .slice(1)
    .map((p, i) => ({ from: pts[i]!, delta: vsub(p, pts[i]!), length: len(vsub(p, pts[i]!)) }));
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  const target = total / 2;
  let acc = 0;
  for (const seg of segments) {
    if (seg.length <= EPS) continue;
    if (acc + seg.length >= target - EPS) {
      const t = Math.min(1, Math.max(0, (target - acc) / seg.length));
      return { total, mid: vadd(seg.from, vscale(seg.delta, t)), dir: unit(seg.delta) };
    }
    acc += seg.length;
  }
  const first = segments.find((s) => s.length > EPS) ?? { from: pts[0]!, delta: v(1, 0), length: 0 };
  return { total, mid: first.from, dir: unit(first.delta) };
}

/** The run's direction, flipped so the text reads left to right on a sheet turned clockwise by `turn` degrees (bottom to top when almost vertical). */
function readingDirection(dir: Vec, turn: number): Vec {
  const a = (turn * Math.PI) / 180;
  const sx = dir.x * Math.cos(a) + dir.y * Math.sin(a);
  const sy = dir.y * Math.cos(a) - dir.x * Math.sin(a);
  return sx < -EPS || (Math.abs(sx) <= EPS && sy < 0) ? vscale(dir, -1) : dir;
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

/** Whether any segment's carriageway rectangle overlaps the plan band. */
function adjacent(street: Street, extent: Bounds): boolean {
  const band = bandCorners(extent);
  const pts = runPoints(street);
  const w2 = street.width / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const delta = vsub(p1, p0);
    if (len(delta) <= EPS) continue;
    const n = perpLeft(unit(delta));
    const rect = [vadd(p0, vscale(n, w2)), vadd(p1, vscale(n, w2)), vadd(p1, vscale(n, -w2)), vadd(p0, vscale(n, -w2))];
    if (convexOverlap(rect, band)) return true;
  }
  return false;
}

/** The target letter height (font size) for a street: its share of the carriageway width. */
export const streetTargetHeight = (street: Pick<Street, "width">): number => street.width * STREET_LABEL.heightShare;

/** The text box's length in mm for a letter height. */
export const streetNameWidth = (name: string, height: number): number => name.length * STREET_LABEL.charWidth * height;

/** The label's letter height: the target share of the carriageway width, shrunk to fit the run. */
const labelHeight = (street: Street, runLength: number) =>
  Math.min(
    streetTargetHeight(street),
    (STREET_LABEL.fitShare * runLength) / (street.name.length * STREET_LABEL.charWidth),
  );

function placement(street: Street, r: Run, turn: number): StreetLabel {
  const height = labelHeight(street, r.total);
  const width = streetNameWidth(street.name, height);
  const dir = readingDirection(r.dir, turn);
  return { at: r.mid, angle: Math.atan2(dir.y, dir.x), height, width };
}

/**
 * The plan's street label, or null when the street's carriageway does not overlap the plan band
 * (CONTEXT_BAND around the model-wide extent) or its name is too small to read there.
 */
export function planStreetLabel(street: Street, extent: Bounds | null, turn: number): StreetLabel | null {
  if (!extent || !adjacent(street, extent)) return null;
  const r = runGeometry(street);
  if (labelHeight(street, r.total) < STREET_LABEL.minHeight) return null;
  return placement(street, r, turn);
}

/** The admitted plan labels of a model, in model order; shared by the plan sheet and camera framing. */
export function planStreetLabels(
  model: Pick<BuildingModel, "storeys"> & { streets?: readonly Street[] | undefined },
  turn: number,
): PlanStreet[] {
  const extent = streetExtent(model);
  if (!extent) return [];
  return (model.streets ?? []).flatMap((street) => {
    const label = planStreetLabel(street, extent, turn);
    return label ? [{ id: street.id, name: street.name, label }] : [];
  });
}

/** The 3D viewer's street label: always present, centred on the middle of the run. */
export function street3dLabel(street: Street, turn: number): StreetLabel {
  return placement(street, runGeometry(street), turn);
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
