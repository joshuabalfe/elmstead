/**
 * Roof slope maths for model files: what a model needs to place walls, windows and railings under or
 * on a pitched roof, so the trigonometry is written once. Pitches are in degrees, as a roof plane's
 * are.
 *
 * `pitchFrom`, `slopeLength`, `riseOver` and `runFor` return exact (float) millimetres, as the
 * derived stair dimensions do: a model often combines several (the average of two slope lengths,
 * less half a window) and rounds once, with `mm(Math.round(...))`, `Math.floor` or `Math.ceil` as
 * the use needs. `undersideAt` and `topAt` are for a plane that is already built, and round down:
 * a wall stopped at the underside stays under the roof, and a height at the top stays within the
 * roof's body, so start something that sits on the roof at `topAt(...) + 1`. A height a hair under a
 * whole millimetre, from float noise, counts as that millimetre, so a pitch from `pitchFrom` meets
 * its rise exactly.
 */
import * as plane from "../../shared/geometry/roof.js";
import type { Point, RoofPlane } from "../../shared/schema/schema.js";
import { deg, mm, type Deg, type Mm } from "../../shared/schema/units.js";

const radians = (pitch: number): number => (pitch * Math.PI) / 180;

/** Rounds down to the mm, as `mm()` would accept a value within float noise of one: 3199.9999999999995 is 3200. */
const floorMm = (v: number): Mm => mm(Math.floor(v + 1e-6));

/** The pitch, in degrees, of a slope that rises `rise` over a plan run of `run`. */
export const pitchFrom = (rise: number, run: number): Deg => deg((Math.atan(rise / run) * 180) / Math.PI);

/** The length measured on the slope of a plan run at `pitch`: what a roof window's `upSlope` is in. */
export const slopeLength = (planRun: number, pitch: number): number => planRun / Math.cos(radians(pitch));

/** How far a slope at `pitch` rises over a plan run. */
export const riseOver = (planRun: number, pitch: number): number => planRun * Math.tan(radians(pitch));

/** The plan run over which a slope at `pitch` rises `rise`. */
export const runFor = (rise: number, pitch: number): number => rise / Math.tan(radians(pitch));

/** A roof plane's underside above the storey floor at a plan point, rounded down to the mm. */
export const undersideAt = (p: RoofPlane, at: Point): Mm => floorMm(plane.undersideAt(p, at));

/** A roof plane's top surface above the storey floor at a plan point, rounded down to the mm. */
export const topAt = (p: RoofPlane, at: Point): Mm => floorMm(plane.topAt(p, at));
