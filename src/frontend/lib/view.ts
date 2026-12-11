import {
  CAMERA_VIEWS,
  CARDINAL_NAMES,
  ELEVATION_NAMES,
  type CameraView,
  type CardinalView,
  type ElevationView,
  type View,
} from "../../shared/render/views.js";

/** The requested camera view, falling back to the plan-like top view for anything unknown. */
export const parseView = (value: string | null): CameraView =>
  CAMERA_VIEWS.includes(value as CameraView) ? (value as CameraView) : "top";

export interface CameraForView {
  direction: readonly [number, number, number];
  projection: "Orthographic" | "Perspective";
}

/** `?orient=project` keeps plan +y up and plan-axis corners; anything else orients to true north. */
export const parseOrient = (value: string | null): "north" | "project" => (value === "project" ? "project" : "north");

/**
 * Camera snaps are axonometric: the N/W/E/S snaps stand on the model's true axes and turn with
 * `northAngle`, while the flat Front/Back/Left/Right elevations stay level and follow the model's
 * `frontAngle`. Both angles are degrees counter-clockwise from plan +y. The plan-corner ids keep the
 * snapshot cameras the 3D PNGs have always used. Top looks straight down, turned so true north is
 * up the screen. The scene has plan +y along −Z.
 */
export function cameraForView(view: CameraView, snapshot: boolean, northAngle = 0, frontAngle = 180): CameraForView {
  if (view === "top") {
    const a = (northAngle * Math.PI) / 180;
    // True south in plan axes is (sin a, −cos a).
    return { direction: [0.0001 * Math.sin(a), 1, 0.0001 * Math.cos(a)], projection: "Orthographic" };
  }
  if (view === "n" || view === "e" || view === "s" || view === "w") {
    const a = (northAngle * Math.PI) / 180;
    const [x, y] = SNAP_DIRECTIONS[view];
    // True north is (−sin a, cos a) in plan axes; east is 90° clockwise from it.
    const planX = x * Math.cos(a) - y * Math.sin(a);
    const planY = x * Math.sin(a) + y * Math.cos(a);
    return {
      direction: [Math.SQRT2 * planX, snapshot ? 0.7 : 1, -Math.SQRT2 * planY],
      projection: snapshot ? "Perspective" : "Orthographic",
    };
  }
  if (view === "front" || view === "back" || view === "left" || view === "right") {
    const a = (frontAngle * Math.PI) / 180;
    const [frontX, frontY] = [-Math.sin(a), Math.cos(a)];
    const flat: Record<ElevationView, readonly [number, number]> = {
      front: [frontX, -frontY],
      back: [-frontX, frontY],
      left: [frontY, frontX],
      right: [-frontY, -frontX],
    };
    const nudge = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n);
    const [x, z] = flat[view];
    return { direction: [nudge(x), 0, nudge(z)], projection: "Orthographic" };
  }
  const [x, y] = CORNERS[view];
  return {
    direction: [x, snapshot ? 0.7 : 1, -y],
    projection: snapshot ? "Perspective" : "Orthographic",
  };
}

/** Where each plan-corner camera stands, in plan x and y. */
const CORNERS: Record<Exclude<View, "top">, readonly [number, number]> = {
  sw: [-1, -1],
  se: [1, -1],
  ne: [1, 1],
  nw: [-1, 1],
};

/** Where each true-axis snap stands, in plan x and y before the north angle turns it. */
const SNAP_DIRECTIONS: Record<CardinalView, readonly [number, number]> = {
  n: [0, 1],
  e: [1, 0],
  s: [0, -1],
  w: [-1, 0],
};

/**
 * How much more of the screen the plan box needs in the Top view once it is turned by `northAngle`:
 * the turned box's half-extents against the screen's aspect, over the unturned box's. Exactly 1 with
 * no north angle, so framing tuned for a plan-aligned box carries over to a turned one.
 */
export function turnedTopFit(halfX: number, halfZ: number, northAngle: number, aspect: number): number {
  if (northAngle % 360 === 0) return 1;
  const a = (northAngle * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  const fit = (w: number, h: number) => Math.max(w / aspect, h);
  return fit(halfX * c + halfZ * s, halfX * s + halfZ * c) / fit(halfX, halfZ);
}

/**
 * How much of its bounding sphere the camera fits. Top looks straight down the height, so its sphere
 * is loose: an interactive Top fits it whole, and a snapshot takes a tighter factor, widened by
 * `turned` (see `turnedTopFit`) when the plan is turned. The other views fit the whole sphere plus a
 * little air, so no corner of the building is cropped; interactive views sit a touch looser than the
 * snapshots the PNGs were rendered with.
 */
export function fitFactor(view: CameraView, snapshot: boolean, turned: number): number {
  if (view === "top") return snapshot ? 0.78 * turned : 1;
  return snapshot ? 0.92 : 1.1;
}

export type Vec3 = readonly [number, number, number];

/** A parsed `?camera=`: where the camera is, what it looks at, and its zoom when the URL gave one. */
export interface CameraSpec {
  position: Vec3;
  target: Vec3;
  zoom: number | undefined;
}

/**
 * `?camera=px,py,pz,tx,ty,tz[,zoom]`: a position and a target in scene metres, and optionally the
 * zoom. Throws unless it is six finite numbers, or seven with a positive zoom.
 */
export function parseCameraSpec(spec: string): CameraSpec {
  const parts = spec.split(",");
  const v = parts.map(Number);
  // Number("") is 0, so a truncated "1,2,3,,5,6" or a trailing comma would read as a zero.
  if ((v.length !== 6 && v.length !== 7) || parts.some((p) => p.trim() === "") || v.some((n) => !Number.isFinite(n)))
    throw new Error(`?camera needs six or seven numbers, got "${spec}"`);
  if (v.length === 7 && v[6]! <= 0) throw new Error(`?camera needs a positive zoom, got "${spec}"`);
  return { position: [v[0]!, v[1]!, v[2]!], target: [v[3]!, v[4]!, v[5]!], zoom: v[6] };
}

/**
 * The `?camera=` value for a pose: metres to the micrometre, zoom to four significant figures, so a
 * camera that has not moved formats the same string every time. The micrometre is deliberate: the
 * Top view's heading lives in a horizontal offset of the eye from its target of only a few
 * millimetres (see `cameraForView`), and rounding the two to a millimetre each would turn the plan.
 * The zoom is left out when it is `undefined`, which is the perspective camera's.
 */
export function formatCameraSpec(position: Vec3, target: Vec3, zoom?: number): string {
  // + 0 turns −0 into 0; a number too large to scale (a URL can ask for 1e306) is written as it is.
  const round = (n: number) => `${(Number.isFinite(n * 1e6) ? Math.round(n * 1e6) / 1e6 : n) + 0}`;
  const values = [...position, ...target].map(round);
  if (zoom !== undefined) values.push(`${Number(zoom.toPrecision(4))}`);
  return values.join(",");
}

/** `?proj=ortho` asks for the orthographic camera; anything else, or nothing, is perspective. */
export const parseProjection = (value: string | null): "Orthographic" | "Perspective" =>
  value === "ortho" ? "Orthographic" : "Perspective";

/** The camera bar's buttons, in their order: the cardinal snaps, the flat elevations, then Top. */
export function viewLabels(): { view: CameraView; label: string; title: string }[] {
  const views = ["n", "w", "e", "s", "front", "back", "left", "right", "top"] as const;
  return views.map((view) => {
    if (view === "top") return { view, label: "Top", title: "Top view" };
    if (view === "front" || view === "back" || view === "left" || view === "right")
      return { view, label: ELEVATION_NAMES[view], title: `Flat ${ELEVATION_NAMES[view].toLowerCase()} elevation` };
    return { view, label: view.toUpperCase(), title: `Isometric view from true ${CARDINAL_NAMES[view]}` };
  });
}
