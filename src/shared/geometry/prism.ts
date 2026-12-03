/**
 * A closed profile in a local plane, extruded along the frame's Z. The dormer, beam and truss
 * geometry all produce this, and the IFC writer turns it into an IfcLocalPlacement plus an
 * IfcExtrudedAreaSolid, so the three kinds use one extrusion path.
 */
import type { Vec3 } from "./roof.js";
import type { Vec } from "./vec.js";

export interface PrismSolid {
  /** The derived part id. */
  id: string;
  /** The profile's origin in storey coordinates. */
  origin: Vec3;
  /** The profile's X axis, unit. */
  x: Vec3;
  /** The profile's Y axis, unit. */
  y: Vec3;
  /** The extrusion direction, unit: `x × y`, the profile plane's normal. */
  z: Vec3;
  /** Closed outline in the profile's X–Y, mm, relative to `origin`. */
  outline: Vec[];
  /** Extrusion depth along +Z, mm. */
  depth: number;
}
