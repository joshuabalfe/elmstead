/**
 * The sketch style in headless Chromium: what makes it look hand drawn. Warm paper with grain behind
 * everything, ink outlines that waver instead of running straight, hatching in the shade and flat
 * washes elsewhere, the same picture on every load, line weights that follow the CSS pixel and not
 * the device's, Diff colours that stay recognisable, Transparency that keeps its ink, labels drawn
 * over the picture and not into it, and a switch that leaves nothing behind. The style's registry
 * and the selector are in tests/viewer-styles.test.ts. See src/frontend/scene/effects/sketch.ts.
 */
import { describe, expect, it } from "vitest";
import {
  browser,
  canvasPixels,
  differingPixels,
  model,
  page,
  publish,
  samePixels,
  server,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";
import { withoutAntialiasing } from "./support/cheap-rendering.js";
import type { Raster } from "./support/plan-vs-3d.js";

useViewer();

const COTTAGE = "test-sketch-cottage";
const REV = `${COTTAGE}@rear-extension`;
const ELMSTEAD = "test-sketch-elmstead";

let published: Promise<void> | undefined;
/** The cottage and its revision, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
  })());

const open = async (query: string, name = COTTAGE) => {
  await publishModels();
  return viewOf(name, query);
};

/** A picture of the whole building from a corner, in the style asked for. */
const SW = "view=sw&labels=0&snapshot=1";
/** The ground floor from above, on plan axes: its walls lie along pixel rows and columns. */
const TOP = "view=top&orient=project&storeys=storey-ground&ground=0&labels=0&furniture=0&snapshot=1";

const at = (r: Raster, x: number, y: number) => {
  const i = (y * r.width + x) * 4;
  return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;
};
const luma = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** Pen black: darker than any wash. */
const isInk = (c: readonly [number, number, number]) => Math.max(c[0], c[1], c[2]) < 85;

/** The picture's pixels in a box, as colours. */
function block(r: Raster, x0: number, y0: number, w: number, h: number) {
  const out: (readonly [number, number, number])[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push(at(r, x, y));
  return out;
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const deviation = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

/**
 * How many specks of pen black there are: connected runs of ink pixels (eight-way) of `min` to `max`
 * pixels in all and under six across (a single dark pixel is grain), with no other ink within `clear` pixels. A pen outline or a hatch stroke is long, and
 * the end of one has ink near it; a speck is a crack in the geometry, or noise in a detector, drawn as
 * a dot on its own.
 */
function inkSpecks(r: Raster, min = 4, max = 24, clear = 6): number {
  const ink = new Uint8Array(r.width * r.height);
  for (let i = 0; i < ink.length; i++) ink[i] = isInk([r.data[i * 4]!, r.data[i * 4 + 1]!, r.data[i * 4 + 2]!]) ? 1 : 0;
  const label = new Int32Array(r.width * r.height);
  const stack: number[] = [];
  const small: { id: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  let ids = 0;
  for (let start = 0; start < ink.length; start++) {
    if (ink[start] !== 1 || label[start]) continue;
    const id = ++ids;
    let [size, x0, y0, x1, y1] = [0, r.width, r.height, 0, 0];
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop()!;
      size++;
      const [x, y] = [i % r.width, Math.floor(i / r.width)];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= r.width || ny >= r.height) continue;
          const j = ny * r.width + nx;
          if (ink[j] === 1 && !label[j]) {
            label[j] = id;
            stack.push(j);
          }
        }
    }
    if (size >= min && size <= max && x1 - x0 < 6 && y1 - y0 < 6) small.push({ id, x0, y0, x1, y1 });
  }
  return small.filter(({ id, x0, y0, x1, y1 }) => {
    for (let y = Math.max(0, y0 - clear); y <= Math.min(r.height - 1, y1 + clear); y++)
      for (let x = Math.max(0, x0 - clear); x <= Math.min(r.width - 1, x1 + clear); x++) {
        const l = label[y * r.width + x]!;
        if (l && l !== id) return false;
      }
    return true;
  }).length;
}

/** The fraction of the picture that is pen black. */
function inkFraction(r: Raster): number {
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) if (isInk([r.data[i]!, r.data[i + 1]!, r.data[i + 2]!])) n++;
  return n / (r.width * r.height);
}

describe("the sketch style's picture", () => {
  it("is the same on every load", async () => {
    const first = await open(`${SW}&style=sketch`);
    const second = await open(`${SW}&style=sketch`);
    expect(samePixels(first, second)).toBe(true);
    // and it is a picture: neither the ifc's nor the plan's
    expect(differingPixels(first, await open(`${SW}&style=ifc`))).toBeGreaterThan(first.width * first.height * 0.5);
  }, 240_000);

  it("is warm grained paper where there is nothing drawn, with no grid", async () => {
    const r = await open(`${SW}&style=sketch`);
    const paper = block(r, r.width - 90, 12, 70, 70);
    const [reds, greens, blues] = [0, 1, 2].map((k) => paper.map((c) => c[k]!));
    // cream: light, and warmer than grey
    expect(mean(reds!)).toBeGreaterThan(215);
    expect(mean(reds!) - mean(blues!)).toBeGreaterThan(12);
    expect(mean(greens!)).toBeLessThan(mean(reds!));
    // grain: not a flat colour, and not noise loud enough to be a texture of its own
    const lumas = paper.map(luma);
    expect(deviation(lumas)).toBeGreaterThan(1.2);
    expect(deviation(lumas)).toBeLessThan(14);
    expect(new Set(paper.map((c) => c.join(","))).size).toBeGreaterThan(40);
  }, 120_000);

  it("draws ink outlines and washes, mostly washes", async () => {
    const r = await open(`${SW}&style=sketch`);
    const ink = inkFraction(r);
    expect(ink).toBeGreaterThan(0.005);
    expect(ink).toBeLessThan(0.25);
    // not a tint: the ifc picture has no ink black outside its few dark things
    expect(inkFraction(await open(`${SW}&style=ifc`))).toBeLessThan(ink);
  }, 120_000);

  it("wavers: an outline along a pixel column is not straight", async () => {
    const r = await open(`${TOP}&style=sketch`);
    // The column with the most ink down the middle of the picture is a long vertical wall.
    const [y0, y1] = [Math.round(r.height * 0.25), Math.round(r.height * 0.7)];
    let best = 0;
    let bestCount = 0;
    for (let x = 0; x < r.width; x++) {
      let n = 0;
      for (let y = y0; y < y1; y++) if (isInk(at(r, x, y))) n++;
      if (n > bestCount) [best, bestCount] = [x, n];
    }
    expect(bestCount).toBeGreaterThan((y1 - y0) * 0.3);
    // Where the pen is, row by row: the centre of the ink near that column, to a fraction of a pixel.
    const centres: number[] = [];
    for (let y = y0; y < y1; y++) {
      let [weight, moment] = [0, 0];
      for (let x = Math.max(0, best - 9); x <= Math.min(r.width - 1, best + 9); x++) {
        const w = Math.max(0, 150 - luma(at(r, x, y)));
        weight += w;
        moment += w * x;
      }
      if (weight > 0) centres.push(moment / weight);
    }
    expect(centres.length).toBeGreaterThan((y1 - y0) * 0.9);
    const range = Math.max(...centres) - Math.min(...centres);
    expect(deviation(centres), "the line moves").toBeGreaterThan(0.25);
    expect(range, "by a pixel or two, not wildly").toBeGreaterThan(1.2);
    expect(range).toBeLessThan(10);
  }, 120_000);

  it("hatches the shade and leaves the lit walls washed", async () => {
    const r = await open(`${SW}&style=sketch`);
    // Tiles 12 px square: a hatched tile is mid-dark with a lot of variation, a washed tile light and even.
    let hatched = 0;
    let washed = 0;
    const T = 12;
    for (let ty = 0; ty + T <= r.height; ty += T)
      for (let tx = 0; tx + T <= r.width; tx += T) {
        const lumas = block(r, tx, ty, T, T).map(luma);
        const [m, d] = [mean(lumas), deviation(lumas)];
        if (m > 90 && m < 190 && d > 22) hatched++;
        if (m > 150 && m < 235 && d < 7) washed++;
      }
    expect(hatched, "tiles of hatching").toBeGreaterThan(60);
    expect(washed, "tiles of flat wash").toBeGreaterThan(60);
  }, 120_000);

  it("keeps Transparency's ink and still draws something different", async () => {
    const solid = await open(`${SW}&style=sketch`);
    const xray = await open(`${SW}&style=sketch&xray=1`);
    expect(differingPixels(xray, solid)).toBeGreaterThan(solid.width * solid.height * 0.05);
    expect(inkFraction(xray)).toBeGreaterThan(0.004);
    expect(inkFraction(xray)).toBeLessThan(inkFraction(solid));
  }, 180_000);
});

describe("the sketch style is a clean drawing", () => {
  it("has no speckle in a wall in shade, and no specks of ink on a roof", async () => {
    const north = await open("view=nw&labels=0&snapshot=1&style=sketch");
    const roofs = await open(`view=top&labels=0&snapshot=1&style=sketch`);
    // a big roof, from above: the geometry has hairline cracks and specks, which are not ink
    await publish(ELMSTEAD, await model("models/elmstead"));
    const terrace = await viewOf(ELMSTEAD, "view=top&labels=0&snapshot=1&style=sketch");
    // the wall between the window and the corner, which the sun does not reach: hatched, never a dither
    const wall = block(north, 385, 380, 70, 90);
    const [dark, black] = [wall.filter((c) => luma(c) < 110).length, wall.filter(isInk).length].map(
      (n) => n / wall.length,
    );
    expect(black, "pen black in the shaded wall").toBeLessThan(0.04);
    expect(dark, "dark in the shaded wall").toBeLessThan(0.12);
    expect(inkSpecks(north)).toBeLessThan(12);
    expect(inkSpecks(roofs)).toBeLessThan(12);
    expect(inkSpecks(terrace)).toBeLessThan(12);
  }, 180_000);

  it("washes a roof as a muted tile colour, not a saturated one", async () => {
    const r = await open(`${SW}&style=sketch`);
    let [n, sat, warm] = [0, 0, 0];
    for (let i = 0; i < r.data.length; i += 4) {
      const [R, G, B] = [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!];
      if (R > 150 && R - G > 35 && R - B > 35 && G > 60) {
        n++;
        sat += (R - Math.min(G, B)) / R;
        warm += R - B;
      }
    }
    expect(n, "the roof is there, and reads red").toBeGreaterThan(5_000);
    expect(sat / n, "but muted").toBeLessThan(0.5);
  }, 120_000);

  it("leaves a floor pale", async () => {
    const r = await open("view=sw&storeys=storey-attic&labels=0&snapshot=1&style=sketch");
    // the attic's floor, between the gable ends and short of the dormers: its slab is mid grey in the IFC
    const mid = block(r, Math.round(r.width * 0.3), Math.round(r.height * 0.275), 40, 14).map(luma);
    expect(mean(mid)).toBeGreaterThan(170);
  }, 120_000);

  it("lays the ground as a pale wash on the paper", async () => {
    const r = await open(`${SW}&style=sketch`);
    const g = block(r, 20, r.height - 80, 60, 60);
    expect(mean(g.map(luma))).toBeGreaterThan(190);
  }, 120_000);
});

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
    const plain = diffColours(await open(`${SW}&style=sketch`, REV));
    const diff = diffColours(await open(`${SW}&style=sketch&diff=1`, REV));
    expect(diff.green, "added").toBeGreaterThan(plain.green + 300);
    expect(diff.yellow, "changed").toBeGreaterThan(plain.yellow + 60);
  }, 240_000);

  it("draws labels over the picture as they are in the ifc style, not washed or hatched with it", async () => {
    const base = "view=top&snapshot=1&ground=0&storeys=storey-ground";
    const [sketchOn, sketchOff] = [
      await open(`${base}&labels=1&furniture=1&style=sketch`),
      await open(`${base}&labels=0&furniture=0&style=sketch`),
    ];
    const ifcOn = await open(`${base}&labels=1&furniture=1&style=ifc`);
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
    const plan = await open("view=sw&labels=0");
    const sketchFresh = await open("view=sw&labels=0&style=sketch");
    await open("view=sw&labels=0");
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
    const inkAt = async (scale: number) => {
      const p = await browser!.newPage({ viewport: { width: 400, height: 300 }, deviceScaleFactor: scale });
      await withoutAntialiasing(p);
      try {
        await p.goto(`${server!.resolvedUrls!.local[0]}?model=${COTTAGE}&${SW}&style=sketch`);
        await p.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 90_000 });
        const failed = await p.evaluate(() => window.__elmsteadError);
        if (failed) throw new Error(`viewer failed: ${failed}`);
        const { width, height, ink } = await p.evaluate(() => {
          const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
          const c = document.createElement("canvas");
          [c.width, c.height] = [gl.width, gl.height];
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(gl, 0, 0);
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (Math.max(d[i]!, d[i + 1]!, d[i + 2]!) < 85) n++;
          return { width: c.width, height: c.height, ink: n };
        });
        return { width, height, fraction: ink / (width * height) };
      } finally {
        await p.close();
      }
    };
    const [one, two] = [await inkAt(1), await inkAt(2)];
    expect(two.width).toBe(one.width * 2);
    expect(one.fraction).toBeGreaterThan(0.005);
    // the same lines in CSS pixels cover the same share of the picture, give or take sampling
    expect(two.fraction / one.fraction).toBeGreaterThan(0.6);
    expect(two.fraction / one.fraction).toBeLessThan(1.6);
  }, 300_000);
});
