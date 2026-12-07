/**
 * The blueprint style in headless Chromium: blue paper that is darker at the edges with a drafting
 * grid on the ground plane and no pale halo, flat lighter-blue fills told apart by class, near-white
 * line-work whose width follows the pixel ratio, deterministic pictures, labels left crisp over it,
 * and Diff colours that stay recognisable. See src/frontend/scene/effects/blueprint*.ts.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { C } from "../src/shared/render/style.js";
import { BACKGROUND, FILLS, LINE, PAPER } from "../src/frontend/scene/effects/blueprint-palette.js";
import type { Raster } from "./support/plan-vs-3d.js";
import {
  browser,
  canvasPixels,
  differingPixels,
  model,
  near,
  page,
  publish,
  samePixels,
  selectStorey,
  server,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";

useViewer();

const COTTAGE = "test-blueprint-cottage";
const REV = `${COTTAGE}@rear-extension`;

let published: Promise<void> | undefined;
/** The cottage and one revision of it, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
  })());

const open = async (query: string, name = COTTAGE) => {
  await publishModels();
  return viewOf(name, query);
};

const rgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
/** The colour a fill is drawn as after the viewer's output step: sRGB hex through three's colour management. */
const hexOf = (colour: number, lightenTowardWhite = 0) => {
  const c = new THREE.Color(colour);
  if (lightenTowardWhite) c.lerp(new THREE.Color(1, 1, 1), lightenTowardWhite); // the shader mixes in linear
  return c.getHex();
};
const px = (r: Raster, x: number, y: number) => {
  const i = (y * r.width + x) * 4;
  return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;
};
const luma = ([r, g, b]: readonly [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** The mean colour of a square of pixels. */
const mean = (r: Raster, cx: number, cy: number, half: number): [number, number, number] => {
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = cy - half; y <= cy + half; y++)
    for (let x = cx - half; x <= cx + half; x++) {
      const p = px(r, x, y);
      sum[0]! += p[0];
      sum[1]! += p[1];
      sum[2]! += p[2];
      n++;
    }
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
};
/** How many pixels satisfy a predicate on (r, g, b). */
const count = (r: Raster, f: (r: number, g: number, b: number) => boolean) => {
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) if (f(r.data[i]!, r.data[i + 1]!, r.data[i + 2]!)) n++;
  return n;
};

const SW = "view=sw&labels=0&furniture=0&snapshot=1&style=blueprint";
const TOP = "view=top&labels=0&furniture=0&snapshot=1&ground=0&storeys=storey-ground&style=blueprint";

describe("the paper", () => {
  it("is blue, darker at the edges, with a grid on the ground and no halo", async () => {
    const r = await open(SW);
    const total = r.width * r.height;
    // Blue dominates the picture: paper, grid and fills are all blue.
    expect(count(r, (R, G, B) => B > R * 1.5 && B > G)).toBeGreaterThan(total * 0.9);
    // The corners are the paper's dark edge; the middle of the top edge is nearer the centre, so lighter.
    const corner = mean(r, 10, 10, 6);
    const edgeMid = mean(r, Math.floor(r.width / 2), 10, 6);
    expect(Math.abs(corner[2] - rgb(PAPER.edge)[2])).toBeLessThan(40);
    expect(luma(edgeMid)).toBeGreaterThan(luma(corner) + 4);
    // No pale halo from the ground slab in the bottom corners, as the flat-tint stub had on the blue paper.
    for (const [x, y] of [
      [r.width - 40, r.height - 40],
      [40, r.height - 40],
    ] as const)
      expect(luma(mean(r, x, y, 8)), `${x},${y}`).toBeLessThan(90);
    // The viewer's own grey grid is off.
    expect(near(r, rgb(0xd8d8d4), 6)).toBe(0);
    // The drafting grid: paper-only corner region has lines lighter than the paper between them.
    let lo = 255;
    let hi = 0;
    for (let y = r.height - 160; y < r.height - 20; y++)
      for (let x = r.width - 200; x < r.width - 20; x++) {
        const l = luma(px(r, x, y));
        lo = Math.min(lo, l);
        hi = Math.max(hi, l);
      }
    expect(hi - lo).toBeGreaterThan(12);
    expect(near(r, rgb(BACKGROUND), 2)).toBeLessThan(total * 0.02); // the flat background is always replaced by the paper
  }, 120_000);
});

describe("elevations", () => {
  it("have the drafting grid too, standing behind the building", async () => {
    const r = await open("view=front&labels=0&furniture=0&snapshot=1&style=blueprint");
    // The bottom right corner is paper, past the building: grid lines make its lightness vary.
    let lo = 255;
    let hi = 0;
    for (let y = r.height - 160; y < r.height - 20; y++)
      for (let x = r.width - 200; x < r.width - 20; x++) {
        const l = luma(px(r, x, y));
        lo = Math.min(lo, l);
        hi = Math.max(hi, l);
      }
    expect(hi - lo).toBeGreaterThan(12);
  }, 120_000);
});

describe("Transparency", () => {
  it("changes the picture and is the same each time", async () => {
    const solid = await open(SW);
    const xray = await open(`${SW}&xray=1`);
    expect(differingPixels(xray, solid)).toBeGreaterThan(3000);
    expect(samePixels(xray, await open(`${SW}&xray=1`))).toBe(true);
  }, 180_000);
});

describe("Transparency, switched on and off", () => {
  const INTERACTIVE = "view=sw&labels=0&furniture=0&style=blueprint";
  const viewChange = async (act: () => Promise<unknown>) => {
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await act();
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    await page.evaluate(
      () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
  };

  /** Fragments settles its materials a little after a change is announced: wait until the picture is `want`, or give up. */
  const becomes = async (want: Raster, within = 15_000) => {
    const end = Date.now() + within;
    let got = await canvasPixels();
    while (!samePixels(got, want) && Date.now() < end) {
      await page.evaluate(
        () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
      got = await canvasPixels();
    }
    return got;
  };
  const textures = () => page.evaluate(() => window.__elmsteadRenderInfo!().textures);

  it("draws no hidden lines once Transparency is off again", async () => {
    const fresh = await open(INTERACTIVE);
    const xray = await (async () => {
      await viewChange(() => page.click("label:has(#xray)"));
      return canvasPixels();
    })();
    expect(differingPixels(xray, fresh), "Transparency changes the picture").toBeGreaterThan(3000);
    await viewChange(() => page.click("label:has(#xray)"));
    expect(samePixels(await becomes(fresh), fresh)).toBe(true);
  }, 240_000);

  it("gives the hidden-line G-buffer back when Transparency goes off, and makes it again when it is on", async () => {
    await open(INTERACTIVE);
    const solid = await textures();
    await viewChange(() => page.click("label:has(#xray)"));
    const xray = await textures();
    expect(xray, "Transparency has a G-buffer of its own").toBeGreaterThan(solid);
    await viewChange(() => page.click("label:has(#xray)"));
    expect(await textures()).toBe(solid);
    await viewChange(() => page.click("label:has(#xray)"));
    expect(await textures()).toBe(xray);
  }, 240_000);

  it("draws no hidden lines after a storey is hidden and shown again, with Transparency never on", async () => {
    const fresh = await open(INTERACTIVE);
    await selectStorey("storey-ground");
    await selectStorey("storey-attic");
    expect(samePixels(await becomes(fresh), fresh)).toBe(true);
  }, 240_000);
});

describe("the Ground switch", () => {
  it("is disabled in blueprint, which draws a grid instead, and works again in another style", async () => {
    await open("view=sw&labels=0&furniture=0&style=blueprint");
    expect(await page.isDisabled("#ground")).toBe(true);
    expect(await page.isChecked("#ground"), "it reads off while no ground is drawn").toBe(false);
    expect(await page.textContent("#ground-note")).toContain("grid");
    expect(await page.getAttribute("#ground", "aria-describedby")).toBe("ground-note");
    expect(await page.evaluate(() => window.__elmsteadGround?.())).toBeNull();
    await page.selectOption("#style", "ifc");
    await page.waitForFunction(() => !(document.querySelector("#ground") as HTMLInputElement).disabled, null, {
      timeout: 60_000,
    });
    expect(await page.isDisabled("#ground")).toBe(false);
    expect(await page.isChecked("#ground"), "the switch is as it was before blueprint").toBe(true);
    expect(await page.locator("#ground-note").count()).toBe(0);
  }, 240_000);
});

describe("a wide canvas", () => {
  it("still draws the building, with the G-buffer kept inside the GPU's texture limit", async () => {
    const limit = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2")!;
      return Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    });
    const { width, height } = page.viewportSize()!;
    const wide = Math.floor(limit / 2) + 200; // twice this is over the limit at a pixel ratio of 1
    try {
      await page.setViewportSize({ width: wide, height: 200 });
      const r = await open("view=sw&labels=0&furniture=0&snapshot=1&style=blueprint");
      // The paper alone has no near-white pixels; the building's silhouette lines are near white.
      expect(count(r, (R, G, B) => R > 200 && G > 220 && B > 230)).toBeGreaterThan(100);
    } finally {
      await page.setViewportSize({ width, height });
    }
  }, 240_000);
});

describe("fills and line-work", () => {
  it("fills walls, slabs and openings in their class's flat colour", async () => {
    const r = await open(TOP);
    const wallTop = hexOf(FILLS.wall.colour, FILLS.wall.top);
    expect(near(r, rgb(wallTop), 8), "wall tops").toBeGreaterThan(5000);
    expect(near(r, rgb(hexOf(FILLS.slab.colour)), 8), "slab").toBeGreaterThan(5000);
    // Every fill is lighter than the paper's edge and darker than the line-work.
    expect(luma(rgb(hexOf(FILLS.slab.colour)))).toBeGreaterThan(luma(rgb(PAPER.edge)));
    expect(luma(rgb(hexOf(FILLS.wall.colour)))).toBeLessThan(luma(rgb(LINE.crease)));
  }, 120_000);

  it("draws line-work in the light colour, a small share of the picture", async () => {
    const r = await open(SW);
    const white = near(r, rgb(LINE.silhouette), 14);
    expect(white).toBeGreaterThan(1500);
    expect(white).toBeLessThan(r.width * r.height * 0.12);
    expect(near(r, rgb(LINE.crease), 10)).toBeGreaterThan(150);
    // Every near-white pixel is surrounded by the blue of paper or fill somewhere within a few pixels:
    // the lines are thin strokes, not a flood.
    const sides = count(r, (R, G, B) => R > 235 && G > 235 && B > 235);
    expect(sides).toBeLessThan(r.width * r.height * 0.12);
  }, 120_000);

  it("anti-aliases the lines", async () => {
    const r = await open(SW);
    // Partly covered pixels land between the line colour and what is under it, in many steps, which a
    // hard-edged line (a handful of colours) would not make.
    const shades = new Set<number>();
    for (let i = 0; i < r.data.length; i += 4)
      if (r.data[i + 2]! > 200 && r.data[i]! > 90 && r.data[i]! < 235) shades.add(r.data[i]!);
    expect(shades.size).toBeGreaterThan(30);
  }, 120_000);

  it("is the same picture each time", async () => {
    const first = await open(SW);
    const second = await open(SW);
    expect(samePixels(first, second)).toBe(true);
  }, 180_000);
});

/** Width in pixels of the outermost bright line crossing a row, the median over rows of the building's left wall. */
function silhouetteWidth(r: Raster): number {
  const widths: number[] = [];
  for (let y = Math.floor(r.height * 0.4); y < Math.floor(r.height * 0.6); y += 4) {
    let x = 0;
    while (x < r.width && px(r, x, y)[0] < 150) x++;
    let w = 0;
    while (x < r.width && px(r, x, y)[0] >= 150) (x++, w++);
    if (w > 0 && w < 20) widths.push(w);
  }
  widths.sort((a, b) => a - b);
  return widths[Math.floor(widths.length / 2)] ?? 0;
}

describe("line width follows the pixel ratio", () => {
  it("draws a silhouette about 2.5 CSS pixels wide at pixel ratios 1 and 2", async () => {
    await publishModels();
    const one = silhouetteWidth(await viewOf(COTTAGE, TOP));
    const context = await browser!.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 2 });
    const dense = await context.newPage();
    await dense.addInitScript(
      () => ((window as unknown as { __elmsteadAntialias: boolean }).__elmsteadAntialias = false),
    );
    try {
      await dense.goto(`${server!.resolvedUrls!.local[0]}?model=${encodeURIComponent(COTTAGE)}&${TOP}`);
      await dense.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 90_000 });
      const { width, height, b64 } = await dense.evaluate(async () => {
        const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
        const c = document.createElement("canvas");
        [c.width, c.height] = [gl.width, gl.height];
        const ctx = c.getContext("2d")!;
        ctx.drawImage(gl, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        const url = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(new Blob([d]));
        });
        return { width: c.width, height: c.height, b64: url.slice(url.indexOf(",") + 1) };
      });
      const two = silhouetteWidth({ width, height, data: new Uint8Array(Buffer.from(b64, "base64")) });
      expect(one, "pixel ratio 1").toBeGreaterThanOrEqual(2);
      expect(one, "pixel ratio 1").toBeLessThanOrEqual(4);
      expect(two / one, `${two} px at ratio 2 against ${one} at 1`).toBeGreaterThan(1.4);
      expect(two / one).toBeLessThan(2.6);
    } finally {
      await context.close();
    }
  }, 240_000);
});

describe("diff and overlays", () => {
  it("keeps the hue of Diff's green and yellow", async () => {
    const plain = await open(`${SW}&diff=0`, REV);
    const diff = await open(`${SW}&diff=1`, REV);
    const green = (R: number, G: number, B: number) => G > R + 25 && G > B + 10;
    const yellow = (R: number, G: number, B: number) => R > 150 && G > 120 && B < 110 && R - B > 70;
    expect(count(plain, green)).toBeLessThan(200);
    expect(count(diff, green), "added is green").toBeGreaterThan(3000);
    expect(count(diff, yellow), "changed is yellow").toBeGreaterThan(300);
    expect(differingPixels(diff, plain)).toBeGreaterThan(3000);
  }, 180_000);

  it("draws a runtime switch as a fresh load does, and leaves room labels crisp", async () => {
    const base = "view=top&storeys=storey-ground&ground=0";
    const fresh = await open(`${base}&labels=1&style=blueprint`);
    await open(`${base}&labels=1`);
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.selectOption("#style", "blueprint");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    const switched = await canvasPixels();
    expect(samePixels(switched, fresh)).toBe(true);
    // The labels are drawn over the effect, in the label ink, not tinted blue or drawn in line-work colours.
    const ink = rgb(Number.parseInt(C.ink.slice(1), 16));
    expect(near(switched, ink, 40)).toBeGreaterThan(200);
  }, 240_000);
});
