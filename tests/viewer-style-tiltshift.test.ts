/**
 * The tilt-shift style's look in headless Chromium: a sharp band across the picture with the top and
 * bottom blurred, boosted colour, a lawn for the ground, the same picture twice, and labels and Diff
 * colours that survive it. See src/frontend/scene/effects/tiltshift.ts.
 */
import { describe, expect, it } from "vitest";
import { canvasPixels, model, page, publish, samePixels, useViewer, viewOf } from "./support/viewer-page.js";
import type { Raster } from "./support/plan-vs-3d.js";

useViewer();

const COTTAGE = "test-tiltshift-cottage";
const REV = `${COTTAGE}@rear-extension`;

let published: Promise<void> | undefined;
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
  })());

const open = async (query: string, name = COTTAGE) => {
  await publishModels();
  return viewOf(name, query);
};

const luma = (r: Raster, x: number, y: number) => {
  const i = (y * r.width + x) * 4;
  return 0.2126 * r.data[i]! + 0.7152 * r.data[i + 1]! + 0.0722 * r.data[i + 2]!;
};

/** How sharp the sharpest edges in the rows `[from, to)` (fractions of the height) are: the 99.8th percentile of the step to a neighbour. */
function edgeSharpness(r: Raster, from: number, to: number): number {
  const steps: number[] = [];
  for (let y = Math.floor(r.height * from); y < Math.min(Math.floor(r.height * to), r.height - 1); y++)
    for (let x = 0; x < r.width - 1; x++)
      steps.push(Math.max(Math.abs(luma(r, x, y) - luma(r, x + 1, y)), Math.abs(luma(r, x, y) - luma(r, x, y + 1))));
  steps.sort((a, b) => a - b);
  return steps[Math.floor(steps.length * 0.998)]!;
}

/** The mean saturation (HSV) of the pixels the picture draws, 0 to 1. */
function meanSaturation(r: Raster): number {
  let sum = 0;
  for (let i = 0; i < r.data.length; i += 4) {
    const [R, G, B] = [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!];
    const max = Math.max(R, G, B);
    sum += max === 0 ? 0 : (max - Math.min(R, G, B)) / max;
  }
  return sum / (r.data.length / 4);
}

const pixel = (r: Raster, x: number, y: number) => {
  const i = (y * r.width + x) * 4;
  return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;
};

describe("the tilt-shift style", () => {
  it("is sharp in a band across the picture and blurred above and below it", async () => {
    const r = await open("view=sw&labels=0&ground=0&style=tiltshift");
    const [top, middle, bottom] = [edgeSharpness(r, 0.1, 0.25), edgeSharpness(r, 0.5, 0.65), edgeSharpness(r, 0.85, 1)];
    expect(middle, "the band keeps its edges").toBeGreaterThan(25);
    expect(top, "above the band").toBeLessThan(middle * 0.4);
    expect(bottom, "below the band").toBeLessThan(middle * 0.4);
    // The same building without the effect has sharp edges at the top as well: the blur is the effect's.
    const ifc = await open("view=sw&labels=0&ground=0&style=ifc");
    expect(edgeSharpness(ifc, 0.1, 0.25)).toBeGreaterThan(top * 2);
  }, 300_000);

  it("boosts the colour, and the ground is a lawn on a pale page", async () => {
    const tilt = await open("view=sw&labels=0&style=tiltshift");
    const ifc = await open("view=sw&labels=0&style=ifc");
    expect(meanSaturation(tilt)).toBeGreaterThan(meanSaturation(ifc) * 1.5);
    // Straight below the building, on the lawn: green. In the top corner, on the page: pale.
    const [lr, lg, lb] = pixel(tilt, Math.floor(tilt.width * 0.5), Math.floor(tilt.height * 0.93));
    expect(lg, "the lawn is green").toBeGreaterThan(lr + 15);
    expect(lg).toBeGreaterThan(lb + 40);
    const [pr, pg, pb] = pixel(tilt, Math.floor(tilt.width * 0.5), 4);
    expect(Math.min(pr, pg, pb), "the page is pale").toBeGreaterThan(190);
    // No grid over the lawn.
    expect(edgeSharpness(tilt, 0.03, 0.15)).toBeLessThan(3);
  }, 300_000);

  it("ends the lawn in a clean edge, like the base of a diorama, instead of fading into the page", async () => {
    const r = await open("camera=4,26,0.01,4,0,-3&labels=0&style=tiltshift");
    const y = Math.floor(r.height * 0.55);
    const green = (x: number) => {
      const [R, G, B] = pixel(r, x, y);
      return G > R + 15 && G > B + 40;
    };
    // Walk out from the middle of the picture to the right: the last lawn pixel, then the page.
    let edge = Math.floor(r.width / 2);
    while (edge < r.width - 1 && !(green(edge) && !green(edge + 1) && !green(edge + 2))) edge++;
    expect(edge, "the lawn ends inside the picture").toBeLessThan(r.width - 10);
    for (let x = edge + 4; x < edge + 12; x++) {
      const [R, G, B] = pixel(r, x, y);
      expect(Math.min(R, G, B), `the page right after the edge, at x=${x}`).toBeGreaterThan(185);
    }
    // Just inside the edge the lawn is solid, not a mix with the page: its rim is darker than the lawn.
    const [rr, rg] = pixel(r, edge - 2, y);
    const [lr, lg] = pixel(r, edge - 40, y);
    expect(rg, "a darker rim").toBeLessThan(lg);
    expect(rg).toBeGreaterThan(rr + 15);
    expect(lg).toBeGreaterThan(lr + 25);
  }, 300_000);

  it("keeps the lawn green and the shapes apart in Transparency", async () => {
    const r = await open("view=sw&labels=0&style=tiltshift&xray=1");
    const [R, G, B] = pixel(r, Math.floor(r.width * 0.5), Math.floor(r.height * 0.93));
    expect(G, "the lawn is still green").toBeGreaterThan(R + 12);
    expect(G).toBeGreaterThan(B + 30);
    // Not a milky haze: the lawn, the shells and the page are apart in brightness.
    const lumas: number[] = [];
    for (let y = 0; y < r.height; y += 3) for (let x = 0; x < r.width; x += 3) lumas.push(luma(r, x, y));
    lumas.sort((a, b) => a - b);
    expect(lumas[Math.floor(lumas.length * 0.98)]! - lumas[Math.floor(lumas.length * 0.02)]!).toBeGreaterThan(60);
  }, 300_000);

  it("draws the same picture twice, and a runtime switch draws what a fresh load does, labels crisp", async () => {
    const q = "view=sw&style=tiltshift"; // labels on
    const first = await open(q);
    const second = await open(q);
    expect(samePixels(first, second)).toBe(true);

    await open("view=sw&style=plan");
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.selectOption("#style", "tiltshift");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    // The frame after the switch builds the composer and compiles the passes: give a slow machine a few frames.
    let switched = await canvasPixels();
    for (let tries = 0; tries < 20 && !samePixels(switched, first); tries++) {
      await page.waitForTimeout(500);
      switched = await canvasPixels();
    }
    expect(samePixels(switched, first)).toBe(true);

    // The label is drawn over the blur, so its text is still sharp: it differs from the picture without labels.
    const without = await open("view=sw&labels=0&style=tiltshift");
    let sharpLabelPixels = 0;
    for (let i = 0; i < first.data.length; i += 4)
      if (Math.abs(first.data[i]! - without.data[i]!) > 100) sharpLabelPixels++;
    expect(sharpLabelPixels).toBeGreaterThan(100);
  }, 300_000);

  it("keeps the colours of Diff mode", async () => {
    const off = await open("view=se&labels=0&style=tiltshift", REV);
    const on = await open("view=se&labels=0&style=tiltshift&diff=1", REV);
    const yellow = (r: Raster) => {
      let n = 0;
      for (let i = 0; i < r.data.length; i += 4)
        if (r.data[i]! > 190 && r.data[i + 1]! > 150 && r.data[i + 2]! < 120 && r.data[i]! > r.data[i + 1]!) n++;
      return n;
    };
    // The changed window is yellow; nothing else is that colour.
    expect(yellow(on)).toBeGreaterThan(300);
    expect(yellow(off)).toBeLessThan(yellow(on) / 5);
    // The added extension is a green ghost on the lawn: more saturated green than the lawn alone.
    let ghost = 0;
    for (let i = 0; i < on.data.length; i += 4) {
      const [R, G, B] = [on.data[i]!, on.data[i + 1]!, on.data[i + 2]!];
      if (G > 170 && G > R + 40 && G > B + 60 && G - Math.min(R, B) > 70) ghost++;
    }
    expect(ghost).toBeGreaterThan(0);
  }, 300_000);
});
