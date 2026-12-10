/**
 * The sun the viewer's slider places, apart from three.js and the DOM, so the arc, the URL value and
 * the light can be tested without a browser.
 *
 * The slider runs 0 → 1 from east through south to west: a stylised UK day, from sunrise through
 * noon to sunset. The compass azimuth is measured clockwise from true north, while
 * `site.northAngle` is true north counter-clockwise from plan +y.
 * The scene is Y up with plan +y along −Z, so a direction with a positive z points plan-south.
 */

import { SHADOW_MIN_ELEVATION } from "../../shared/geometry/sun.js";

/** The slider value at the middle of the arc, due south. */
export const SUN_DEFAULT = 0.5;

export const SUN_MIN = 0;
export const SUN_MAX = 1;

const DEG = Math.PI / 180;

/** The sun's compass azimuth (degrees clockwise from true north) at a slider value: east → south → west. */
export function sunAzimuth(value: number): number {
  return 90 + 180 * value;
}

/**
 * The sun's elevation (degrees above the horizon) at a slider value: the shared floor at the ends,
 * 60° at the middle. This is a stylised UK day, not a solar model; the floor's value also sizes the
 * ground the shadow falls on.
 */
export function sunElevation(value: number): number {
  return SHADOW_MIN_ELEVATION + 40 * Math.sin(Math.PI * value);
}

/** The nearest of the slider's three labels: east below a quarter, west above three quarters. */
export function sunLabel(value: number): "E" | "S" | "W" {
  if (value < 0.25) return "E";
  if (value > 0.75) return "W";
  return "S";
}

/** Clamp a finite slider value to the arc. */
export function clampSun(value: number): number {
  return Math.min(SUN_MAX, Math.max(SUN_MIN, value));
}

/**
 * The sun setting from `?sun=`: absent, empty or not a finite number is off (`null`); a finite value
 * is clamped to the arc. `0` is a real position (east), not off.
 */
export function parseSun(params: Pick<URLSearchParams, "get">): number | null {
  const raw = params.get("sun");
  if (raw === null) return null;
  const text = raw.trim();
  if (text === "") return null;
  const value = Number(text);
  return Number.isFinite(value) ? clampSun(value) : null;
}

/** A unit vector from the model toward the sun, in the scene's coordinates (Y up, plan +y along −Z). */
export function sunDirection(value: number, northAngle = 0): { x: number; y: number; z: number } {
  const azimuth = (sunAzimuth(value) - northAngle) * DEG;
  const elevation = sunElevation(value) * DEG;
  const cosElevation = Math.cos(elevation);
  return {
    x: cosElevation * Math.sin(azimuth),
    y: Math.sin(elevation),
    z: -cosElevation * Math.cos(azimuth),
  };
}

/**
 * The light's colour and intensity at a slider value: white and 1.8 at midday, warmer (`#ffdcae`)
 * and dimmer (1.0) at sunrise and sunset. The components are sRGB, like the shared style table.
 */
export function sunLighting(value: number): { rgb: readonly [number, number, number]; intensity: number } {
  const end = Math.abs(2 * value - 1); // 0 at the middle, 1 at either end
  const mix = (middle: number, edge: number) => middle + (edge - middle) * end;
  return {
    rgb: [1, mix(1, 0.863), mix(1, 0.682)],
    intensity: mix(1.8, 1.0),
  };
}
