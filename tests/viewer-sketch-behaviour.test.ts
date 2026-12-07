/**
 * The sketch style in headless Chromium, in the viewer: Diff colours that stay recognisable, labels
 * drawn over the picture and not into it, a switch that leaves nothing behind and draws what a load
 * draws, a resize, and line weights that follow the CSS pixel and not the device's. What the
 * picture looks like is in viewer-style-sketch.test.ts; its registry and the selector are in
 * tests/viewer-styles.test.ts. See src/frontend/scene/effects/sketch.ts.
 */
import { describe, expect, it } from "vitest";
import { canvasPixels, model, page, publish, samePixels, useViewer, viewOnNewPage } from "./support/viewer-page.js";
import { openers } from "./support/style-page.js";
import { block, inkFraction, mean, SW } from "./support/sketch-pictures.js";
import type { Raster } from "./support/plan-vs-3d.js";

useViewer();

const COTTAGE = "test-sketch-behaviour-cottage";
const REV = `${COTTAGE}@rear-extension`;

let published: Promise<void> | undefined;
/** The cottage and its revision, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
  })());

/** `open` is a load on the shared page; `picture` is the same load once for the whole file, with the page parked. */
const { open, picture } = openers(publishModels, COTTAGE);

describe("the sketch style keeps what the picture says", () => {
  /** How many pixels look green and how many yellow, by colour alone, for Diff's added and changed. */
  const diffColours = (r: Raster) => {
    let green = 0;
    let yellow = 0;
    for (let i = 0; i < r.data.length; i += 4) {
      const [R, G, B] = [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!];
      if (G - R >= 18 && G - B >= 30) green++;
      if (R >= 190 && G >= 150 && R - B >= 90 && R - G <= 60) yellow++;
    }
    return { green, yellow };
  };

  it("draws Diff's added in green and changed in yellow, and none of either without Diff", async () => {
    const plain = diffColours(await picture(`${SW}&style=sketch`, REV));
    const diff = diffColours(await picture(`${SW}&style=sketch&diff=1`, REV));
    expect(diff.green, "added").toBeGreaterThan(plain.green + 300);
    expect(diff.yellow, "changed").toBeGreaterThan(plain.yellow + 60);
  }, 240_000);

  it("draws labels over the picture as they are in the ifc style, not washed or hatched with it", async () => {
    const base = "view=top&snapshot=1&ground=0&storeys=storey-ground";
    const [sketchOn, sketchOff] = [
      await picture(`${base}&labels=1&furniture=1&style=sketch`),
      await picture(`${base}&labels=0&furniture=0&style=sketch`),
    ];
    const ifcOn = await picture(`${base}&labels=1&furniture=1&style=ifc`);
    // The pixels the labels drew in the sketch: those that differ with the labels off.
    let [drawn, alike] = [0, 0];
    for (let i = 0; i < sketchOn.data.length; i += 4) {
      const d = Math.max(
        Math.abs(sketchOn.data[i]! - sketchOff.data[i]!),
        Math.abs(sketchOn.data[i + 1]! - sketchOff.data[i + 1]!),
        Math.abs(sketchOn.data[i + 2]! - sketchOff.data[i + 2]!),
      );
      if (d <= 60) continue;
      drawn++;
      const same = [0, 1, 2].every((k) => Math.abs(sketchOn.data[i + k]! - ifcOn.data[i + k]!) <= 24);
      if (same) alike++;
    }
    expect(drawn, "the labels draw something").toBeGreaterThan(300);
    expect(alike / drawn).toBeGreaterThan(0.9);
  }, 180_000);

  it("leaves nothing of itself behind when the style is left, and a switch draws what a load draws", async () => {
    const sketchFresh = await picture("view=sw&labels=0&style=sketch");
    const plan = await open("view=sw&labels=0");
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.selectOption("#style", "sketch");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(samePixels(await canvasPixels(), sketchFresh)).toBe(true);
    const mid = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.selectOption("#style", "plan");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, mid, { timeout: 60_000 });
    expect(samePixels(await canvasPixels(), plan)).toBe(true);
  }, 240_000);
});

describe("the sketch style follows the window and the pixel ratio", () => {
  it("redraws at the new size with its paper and ink", async () => {
    await open(`${SW}&style=sketch`);
    const size = page.viewportSize()!;
    try {
      await page.setViewportSize({ width: 560, height: 420 });
      await page.waitForFunction(
        () => {
          const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
          const info = window.__elmsteadRenderInfo!();
          return gl.width < 600 && info.composer?.width === gl.width && info.composer?.height === gl.height;
        },
        null,
        { timeout: 30_000 },
      );
      const r = await canvasPixels();
      expect(r.width).toBeLessThan(600);
      expect(inkFraction(r)).toBeGreaterThan(0.01);
      const paper = block(r, r.width - 50, 10, 40, 40);
      expect(mean(paper.map((c) => c[0]))).toBeGreaterThan(215); // no stale or unpainted margin
    } finally {
      await page.setViewportSize(size);
    }
  }, 120_000);

  it("draws the same weight of ink per CSS pixel on a 2x display", async () => {
    await publishModels();
    // Both at 400 x 300 CSS pixels: the same picture, drawn with 1 and with 4 device pixels to each.
    const inkAt = async (scale: number) => {
      const r = await viewOnNewPage(COTTAGE, `${SW}&style=sketch`, {
        viewport: { width: 400, height: 300 },
        deviceScaleFactor: scale,
      });
      return { width: r.width, fraction: inkFraction(r) };
    };
    const [one, two] = [await inkAt(1), await inkAt(2)];
    expect(two.width).toBe(one.width * 2);
    expect(one.fraction).toBeGreaterThan(0.005);
    // the same lines in CSS pixels cover the same share of the picture, give or take sampling
    expect(two.fraction / one.fraction).toBeGreaterThan(0.6);
    expect(two.fraction / one.fraction).toBeLessThan(1.6);
  }, 120_000);
});
