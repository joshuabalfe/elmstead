/**
 * Derived downpipe geometry. A downpipe is vertical: the model stores a plan point, a top and a
 * bottom height (relative to its storey floor, so either may lie beyond the storey) and an outside
 * diameter and wall thickness. The section is an annulus. The checks, the IFC writer, the round-trip,
 * the framing and the plan all call these functions, so they agree on the pipe's size and volume.
 *
 * Lengths are plain float millimetres.
 */
import type { Downpipe } from "../schema/schema.js";
import { toVec, v, type Vec } from "./vec.js";

/** A downpipe's stored numbers, with a plain point. */
export interface DownpipeSpec {
  id: string;
  at: Vec;
  top: number;
  bottom: number;
  diameter: number;
  thickness: number;
}

export interface DownpipeGeometry {
  /** The pipe's length, `top − bottom`, mm. Not above zero is a model-check error. */
  length: number;
  /** Outside radius, mm. */
  outerRadius: number;
  /** Inside radius (the bore), mm. */
  innerRadius: number;
  /** The section's area, `π(R² − r²)`, mm². */
  area: number;
  /** `area × length`, mm³ (analytic: a meshed circle is a little smaller). */
  volume: number;
  /** The plan bounding square around the circle, for the drawing extent and the framing. */
  footprint: Vec[];
}

/** A model downpipe as a plain-number spec. */
export const downpipeSpec = (d: Downpipe): DownpipeSpec => ({
  id: d.id,
  at: toVec(d.at),
  top: d.top,
  bottom: d.bottom,
  diameter: d.diameter,
  thickness: d.thickness,
});

export function downpipeGeometry(d: DownpipeSpec): DownpipeGeometry {
  const outerRadius = d.diameter / 2;
  const innerRadius = outerRadius - d.thickness;
  const length = d.top - d.bottom;
  const area = Math.PI * (outerRadius * outerRadius - innerRadius * innerRadius);
  return {
    length,
    outerRadius,
    innerRadius,
    area,
    volume: area * length,
    footprint: [
      v(d.at.x - outerRadius, d.at.y - outerRadius),
      v(d.at.x + outerRadius, d.at.y - outerRadius),
      v(d.at.x + outerRadius, d.at.y + outerRadius),
      v(d.at.x - outerRadius, d.at.y + outerRadius),
    ],
  };
}

/** The downpipe's highest point. */
export const downpipeTop = (d: Downpipe): number => Math.max(d.top, d.bottom);

/** The downpipe's lowest point. */
export const downpipeBottom = (d: Downpipe): number => Math.min(d.top, d.bottom);

/** The downpipe's plan bounding square. */
export const downpipeFootprint = (d: Downpipe): Vec[] => downpipeGeometry(downpipeSpec(d)).footprint;
