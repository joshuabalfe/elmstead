/**
 * Derived beam geometry. The model stores a plan run, a top-face height at each end, and a
 * rectangular section; everything here follows. The checks, the IFC writer, the round-trip, the room
 * framing and the plan all call these functions, so they agree on the member's shape and volume.
 *
 * The top face is the datum: it runs from `(start, startTop)` to `(end, endTop)`. `width` is
 * horizontal across the plan run and `depth` is measured square to the top face. The ends are plumb,
 * so the top face covers the whole plan run. In the side plane the profile is the parallelogram
 * `(0, 0), (L, R), (L, R − depth/cos θ), (0, −depth/cos θ)`, extruded `width` across the run and
 * centred on the plan line. Its volume is `S × width × depth`, where `S` is the 3D run length.
 *
 * Lengths are plain float millimetres, heights relative to the storey floor. A zero plan run is a
 * model-check error; these functions throw rather than invent a direction.
 */
import type { Beam } from "../schema/schema.js";
import type { PrismSolid } from "./prism.js";
import { perpLeft, toVec, unit, v, vsub, type Vec } from "./vec.js";

/** A beam's stored numbers, with plain points: a model beam or one derived from a truss. */
export interface BeamSpec {
  id: string;
  start: Vec;
  end: Vec;
  startTop: number;
  endTop: number;
  width: number;
  depth: number;
}

export interface BeamGeometry {
  /** The derived prism: the profile plane is the vertical plane of the run. */
  solid: PrismSolid;
  /** Plan run length, mm. Zero is a model-check error. */
  run: number;
  /** Top-face rise from start to end, mm. */
  rise: number;
  /** 3D length along the top face, mm. */
  length: number;
  /** The section's vertical drop: `depth / cos θ`, mm. */
  verticalDepth: number;
  /** The highest point of the top face. */
  top: number;
  /** The lowest point of the underside. */
  bottom: number;
  /** `S × width × depth`, mm³. */
  volume: number;
  /** The plan footprint including the width, anticlockwise: start-left, end-left, end-right, start-right. */
  footprint: Vec[];
}

/** A model beam as a plain-number spec. */
export const beamSpec = (b: Beam): BeamSpec => ({
  id: b.id,
  start: toVec(b.start),
  end: toVec(b.end),
  startTop: b.startTop,
  endTop: b.endTop,
  width: b.width,
  depth: b.depth,
});

/** A plain zero, never -0, so frames compare and serialise cleanly. */
const nz = (n: number): number => (n === 0 ? 0 : n);

export function beamGeometry(b: BeamSpec): BeamGeometry {
  const delta = vsub(b.end, b.start);
  const run = Math.hypot(delta.x, delta.y);
  if (run === 0) throw new Error(`${b.id}: zero-run beam cannot be written to IFC`);
  const rise = b.endTop - b.startTop;
  const length = Math.hypot(run, rise);
  const verticalDepth = (b.depth * length) / run;
  const along = unit(delta);
  // The profile's X runs along the plan line and its Y is up, so X × Y is the plan line's right
  // normal. The origin sits half the width to the left, so extrusion fills [left, right].
  const left = perpLeft(along);
  const right = v(-left.x, -left.y);
  const x = { x: nz(along.x), y: nz(along.y), z: 0 };
  const y = { x: 0, y: 0, z: 1 };
  const z = { x: nz(right.x), y: nz(right.y), z: 0 };
  const origin = {
    x: b.start.x - z.x * (b.width / 2),
    y: b.start.y - z.y * (b.width / 2),
    z: b.startTop,
  };
  const top = Math.max(b.startTop, b.endTop);
  const bottom = Math.min(b.startTop, b.endTop) - verticalDepth;
  return {
    solid: {
      id: b.id,
      origin,
      x,
      y,
      z,
      outline: [v(0, -verticalDepth), v(run, rise - verticalDepth), v(run, rise), v(0, 0)],
      depth: b.width,
    },
    run,
    rise,
    length,
    verticalDepth,
    top,
    bottom,
    volume: length * b.width * b.depth,
    footprint: [
      v(b.start.x + left.x * (b.width / 2), b.start.y + left.y * (b.width / 2)),
      v(b.end.x + left.x * (b.width / 2), b.end.y + left.y * (b.width / 2)),
      v(b.end.x + right.x * (b.width / 2), b.end.y + right.y * (b.width / 2)),
      v(b.start.x + right.x * (b.width / 2), b.start.y + right.y * (b.width / 2)),
    ],
  };
}

/** The beam's plan run length: zero is a check error. */
export const beamRun = (b: BeamSpec): number => Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);

/** The beam's highest top-face point. */
export const beamTop = (b: BeamSpec): number => Math.max(b.startTop, b.endTop);

/** The beam's lowest underside point. */
export const beamBottom = (b: BeamSpec): number => beamGeometry(b).bottom;

/** The beam's plan footprint including its width. */
export const beamFootprint = (b: BeamSpec): Vec[] => beamGeometry(b).footprint;
