/**
 * What the sketch tests measure in a picture, shared by viewer-style-sketch.test.ts (the look) and
 * viewer-sketch-behaviour.test.ts (what the picture says, and a resize or a denser display), which
 * are two files so that CI runs them as two groups.
 */
import type { Raster } from "./plan-vs-3d.js";

/** A picture of the whole building from a corner, snapshot mode, labels off. */
export const SW = "view=sw&labels=0&snapshot=1";

export const at = (r: Raster, x: number, y: number) => {
  const i = (y * r.width + x) * 4;
  return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;
};
export const luma = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** Pen black: darker than any wash. */
export const isInk = (c: readonly [number, number, number]) => Math.max(c[0], c[1], c[2]) < 85;

/** The picture's pixels in a box, as colours. */
export function block(r: Raster, x0: number, y0: number, w: number, h: number) {
  const out: (readonly [number, number, number])[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push(at(r, x, y));
  return out;
}
export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** The fraction of the picture that is pen black. */
export function inkFraction(r: Raster): number {
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) if (isInk([r.data[i]!, r.data[i + 1]!, r.data[i + 2]!])) n++;
  return n / (r.width * r.height);
}
