/**
 * The viewer's styles, in headless Chromium: only what has to keep working. The Style selector lists
 * the four styles and `?style=` sets one; a choice changes the picture and the URL without reloading
 * and leaves the camera, storeys, revision, Diff and model alone, and plan and ifc never use the
 * post-processing path; an effect follows the window and the pixel ratio; the ifc and blueprint grids
 * lie at the ground level; labels stay crisp over an effect; and blueprint and sketch each still draw
 * their paper. The looks in detail (line width, hatching, speckle, colour of fills, Diff hues) are not
 * tested: they are judged by looking (docs/rendering.md), and the post-processing's own contracts are
 * in tests/style-effects.test.ts. A page load, and an effect style's first frames on a new page, are
 * the slowest things in the suite (CI's software GL is about three times slower than a laptop), so most
 * of the file is steps on one page that goes through the styles, each reading the viewer's own hooks
 * where a hook proves what a picture would. See src/frontend/scene/style.ts and post.ts.
 */
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  browser,
  canvasPixels,
  differingPixels,
  loadViewer,
  model,
  near,
  page,
  park,
  publish,
  samePixels,
  selectStorey,
  server,
  useViewer,
  withViewport,
} from "./support/viewer-page.js";
import { newViewerPage, SMALL_VIEWPORT, type Viewport } from "./support/cheap-rendering.js";
import { choose, openers, renderInfo, viewChanges } from "./support/style-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { BACKGROUND, PAPER } from "../src/frontend/scene/effects/blueprint-palette.js";
import { STYLE_IDS } from "../src/frontend/lib/view-style.js";

useViewer();

const COTTAGE = "test-styles-cottage";
const REV = `${COTTAGE}@rear-extension`;

let published: Promise<void> | undefined;
/**
 * The cottage, and a revision of it with a street level 600 mm below its floor (so the ground and the
 * lowest point of anything differ), published once for this file.
 */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    const revision = await model("models/examples/example-cottage/revisions/rear-extension.ts");
    revision.building.groundLevel = -600 as never;
    await publish(REV, revision);
  })());

const { open } = openers(publishModels, COTTAGE);
const small =
  <T>(run: () => Promise<T>) =>
  () =>
    withViewport(SMALL_VIEWPORT, run);
type Colour = readonly [number, number, number];
const colourAt = (r: Raster, x: number, y: number): Colour => {
  const i = (y * r.width + x) * 4;
  return [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!];
};
const luma = ([r, g, b]: Colour) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** The picture's pixels in a box, as colours. */
const block = (r: Raster, x0: number, y0: number, w: number, h: number) => {
  const out: Colour[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push(colourAt(r, x, y));
  return out;
};
/** The fraction of the picture that is pen black: darker than any wash. */
const inkFraction = (r: Raster) => {
  let n = 0;
  for (let i = 0; i < r.data.length; i += 4) if (Math.max(r.data[i]!, r.data[i + 1]!, r.data[i + 2]!) < 85) n++;
  return n / (r.width * r.height);
};

/** A 0xrrggbb colour as [r, g, b]. */
const hex = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** Put a toolbar switch on or off, and wait for the viewer to have drawn the change. */
const setSwitch = async (target: Page, id: string, on: boolean) => {
  if ((await target.isChecked(`#${id}`)) === on) return;
  const before = await viewChanges(target);
  await target.click(`label:has(#${id})`);
  if (id === "furniture" || id === "ground")
    await target.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before);
  await nextFrames(target);
};
const nextFrames = (target: Page = page) =>
  target.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

/** Where the viewer reports the current style's grid, in scene metres, or null when the style has none. */
const gridY = (target: Page = page) => target.evaluate(() => window.__elmsteadGridY!());
/** The ground slab's level in metres, or null while it is hidden. */
const groundM = async (target: Page = page) => {
  const g = await target.evaluate(() => window.__elmsteadGround!());
  return g ? g.level / 1000 : null;
};
/** How much the red channel varies over a box given as fractions of the picture. */
const spread = (r: Raster, x0: number, x1: number, y0: number, y1: number) => {
  let lo = 255;
  let hi = 0;
  for (let y = Math.floor(y0 * r.height); y < y1 * r.height; y++)
    for (let x = Math.floor(x0 * r.width); x < x1 * r.width; x++) {
      const v = r.data[(y * r.width + x) * 4]!;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  return hi - lo;
};

/** The effect page's size in CSS pixels, drawn at 1.5 device pixels to each. */
const DENSE: Viewport = { width: 320, height: 240 };
const DENSITY = 1.5;

// One page does the work of most of this file, because a page load (and above all an effect style's
// first frames on a new page) costs more than anything a test then asserts. It shows the revision's
// Diff in plan style and goes on, in this order: through the styles and their switches, to the other
// model, to a smaller window, and last to the grids' height. A test here starts from where the one
// before left the page.
describe("one page, through the styles", () => {
  let dense: Page;
  let plan: Raster;
  const kept = () => dense.evaluate(() => (window as unknown as { __kept?: number }).__kept);
  const nowDrawn = async () => {
    await choose("blueprint", dense);
    return canvasPixels(dense);
  };

  beforeAll(async () => {
    // Vite's first transform of the viewer's modules is the slowest part of the first load: do it while
    // the models are built.
    const warm = server!.warmupRequest("/main.tsx").catch(() => undefined);
    await publishModels();
    await warm;
    await park();
    dense = await newViewerPage(browser!, DENSE, DENSITY);
    await loadViewer(REV, "view=se&labels=0&storeys=storey-ground&diff=1", dense);
    await dense.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1)); // dies with a reload
    plan = await canvasPixels(dense);
  }, 120_000);
  afterAll(async () => {
    await dense?.close();
  });

  it("lists the four styles and describes the current one, and no composer is made for plan or ifc", async () => {
    const options = await dense.$$eval("#style option", (os) =>
      os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent })),
    );
    expect(options.map((o) => o.value)).toEqual([...STYLE_IDS]);
    expect(options.map((o) => o.text)).toEqual(["Plan", "IFC", "Blueprint", "Sketch"]);
    expect(await dense.inputValue("#style")).toBe("plan");
    expect(await dense.textContent('label[for="style"]')).toBe("Style");
    expect(await dense.getAttribute("#style", "aria-describedby")).toBe("style-description");
    expect(await dense.textContent("#style-description")).toContain("The plan's colours");
    expect(await dense.evaluate(() => new URL(location.href).searchParams.get("style"))).toBeNull();

    await dense.focus("#style"); // as after a click on it
    await choose("ifc", dense);
    expect(await dense.textContent("#style-description")).toContain("The IFC's own colours");
    expect(await dense.evaluate(() => document.activeElement?.id), "keys go to the viewer, not the selector").not.toBe(
      "style",
    );
    const info = await renderInfo(dense);
    expect(info.postProcessing).toBe(false);
    expect(info.composer).toBeNull();
    expect(info.composersCreated).toBe(0);

    // Choosing the style in use changes nothing.
    await choose("plan", dense);
    const before = await viewChanges(dense);
    await dense.selectOption("#style", "plan");
    await nextFrames(dense);
    expect(await viewChanges(dense)).toBe(before);
  }, 120_000);

  it("changes the picture and ?style= without reloading, keeps the camera, storeys, revision and Diff, builds and frees an effect's composer, and plan comes back exactly", async () => {
    const url = () => new URL(dense.url());
    const counters = () =>
      dense.evaluate(() => [window.__elmsteadReloads, window.__elmsteadRevisionChanges, window.__elmsteadViews]);
    const diff = () => dense.evaluate(() => JSON.stringify(window.__elmsteadDiff));
    const [camera, shown, counts, status, diffBefore] = [
      (await renderInfo(dense)).camera,
      url().searchParams.toString(),
      await counters(),
      await dense.locator("#status").textContent(),
      await diff(),
    ];
    expect(diffBefore).not.toBe("null");
    expect(await dense.isEnabled("#ground")).toBe(true);

    const blueprint = await nowDrawn();
    expect(url().searchParams.toString()).toBe(`${shown}&style=blueprint`);
    expect(await dense.inputValue("#style")).toBe("blueprint");
    expect(differingPixels(blueprint, plan)).toBeGreaterThan(plan.width * plan.height * 0.3);
    const info = await renderInfo(dense);
    expect(info.style).toBe("blueprint");
    expect(info.postProcessing).toBe(true);
    // The composer is the canvas's size, in device pixels: the display's pixel ratio.
    expect(info.composer).toEqual({ width: blueprint.width, height: blueprint.height });
    expect(blueprint.width).toBe(DENSE.width * DENSITY);
    // Blueprint draws its own grid instead of the ground, so the Ground switch is off while it is on.
    expect(await dense.isDisabled("#ground")).toBe(true);
    expect(await dense.textContent("#ground-note")).toContain("grid");
    expect(await gridY(dense), "the blueprint's grid is at the ground level").toBeCloseTo(-0.6, 9);
    expect(info.camera).toEqual(camera);
    expect(await counters()).toEqual(counts);
    expect(await diff()).toBe(diffBefore);
    expect(await dense.locator("#status").textContent()).toBe(status);
    expect(await dense.isChecked("#diff")).toBe(true);

    await choose("plan", dense);
    expect(url().searchParams.get("style")).toBeNull(); // the default is not kept in the URL
    expect(samePixels(await canvasPixels(dense), plan)).toBe(true);
    const back = await renderInfo(dense);
    expect(back.postProcessing).toBe(false);
    expect(back.composer).toBeNull(); // the composer and its targets are gone
    expect(back.composersDisposed).toBe(back.composersCreated);
    expect(await dense.isEnabled("#ground")).toBe(true);
    expect(await dense.isChecked("#ground"), "the switch is as it was before blueprint").toBe(true);
    expect(await kept(), "no reload").toBe(1);
  }, 120_000);

  // The IFC style's grid and the blueprint's both lie at the model's ground level, the level of the
  // IFC's ground slab, and not at the lowest point of what is shown (which moves with the storeys).
  // The revision here has its street 600 mm below its floor.
  it("lays the ifc and blueprint grids at the ground slab's level, whatever storeys are shown, and the plan has none", async () => {
    await choose("ifc", dense);
    expect(await gridY(dense)).toBeCloseTo(-0.6, 9);
    expect(await groundM(dense)).toBeCloseTo(-0.6, 9);
    await choose("plan", dense);
    expect(await gridY(dense), "the plan has no grid").toBeNull();
    // Only the attic shown: its floor is far above the ground, and the ground stays where it was.
    await selectStorey("storey-attic", dense);
    for (const id of ["ifc", "blueprint"] as const) {
      await choose(id, dense);
      expect(await gridY(dense), id).toBeCloseTo(-0.6, 9);
      if (id === "ifc") {
        expect(await groundM(dense)).toBeCloseTo(-0.6, 9);
        // The grid stays at the ground level with the ground slab hidden.
        await setSwitch(dense, "ground", false);
        expect(await groundM(dense), "the ground is hidden").toBeNull();
        expect(await gridY(dense), "ground off").toBeCloseTo(-0.6, 9);
        await setSwitch(dense, "ground", true);
      }
    }
    await selectStorey("storey-ground", dense);
  }, 120_000);

  it("keeps the style when another model is shown", async () => {
    expect(await gridY(dense)).toBeCloseTo(-0.6, 9);
    await dense.selectOption("#model", COTTAGE);
    await dense.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      COTTAGE,
      { timeout: 60_000 },
    );
    expect(await dense.inputValue("#style")).toBe("blueprint");
    const info = await renderInfo(dense);
    expect(info.style).toBe("blueprint");
    expect(info.postProcessing).toBe(true);
    expect(await gridY(dense), "the grid follows the model shown: this one has no ground level").toBe(0);
    expect(await kept(), "no reload").toBe(1);
  }, 120_000);

  it("draws blueprint paper: blue, darker at the edges, with a drafting grid and none of the viewer's own", async () => {
    const r = await canvasPixels(dense);
    const total = r.width * r.height;
    const blue = ([R, G, B]: readonly number[]) => B! > R! * 1.5 && B! > G!;
    let blues = 0;
    for (let i = 0; i < r.data.length; i += 4) if (blue([r.data[i]!, r.data[i + 1]!, r.data[i + 2]!])) blues++;
    expect(blues, "paper, grid and fills are all blue").toBeGreaterThan(total * 0.8);
    // The corners are the paper's dark edge; the middle of the top edge is nearer the centre, so lighter.
    const corner = mean(block(r, 2, 2, 8, 8).map(luma));
    const edgeMid = mean(block(r, Math.floor(r.width / 2), 2, 8, 8).map(luma));
    expect(edgeMid).toBeGreaterThan(corner + 2);
    expect(near(r, [0xd8, 0xd8, 0xd4], 6), "the viewer's own grey grid is off").toBe(0);
    expect(near(r, hex(BACKGROUND), 2), "the flat background is replaced by the paper").toBeLessThan(total * 0.05);
    expect(near(r, hex(PAPER.edge), 40), "the paper's edge colour is drawn").toBeGreaterThan(0);
    // The drafting grid: paper-only corner region has lines lighter than the paper between them.
    const grid = block(r, Math.floor(r.width * 0.75), Math.floor(r.height * 0.8), 60, 40).map(luma);
    expect(Math.max(...grid) - Math.min(...grid)).toBeGreaterThan(8);
  }, 120_000);

  it("resizes its composer with the window and keeps filling it", async () => {
    const size = dense.viewportSize()!;
    await dense.setViewportSize({ width: 240, height: 180 });
    await dense.waitForFunction(
      (width: number) => {
        const info = window.__elmsteadRenderInfo!();
        const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
        return gl.width === width && info.composer?.width === gl.width && info.composer?.height === gl.height;
      },
      240 * DENSITY,
      { timeout: 30_000 },
    );
    const resized = await canvasPixels(dense);
    // No stale margin: the corners are painted (the picture is opaque) and the picture is the new size.
    for (const [x, y] of [
      [0, 0],
      [resized.width - 1, 0],
      [0, resized.height - 1],
      [resized.width - 1, resized.height - 1],
    ] as const)
      expect(resized.data[(y * resized.width + x) * 4 + 3]).toBe(255);
    expect(resized.width).toBeLessThan(size.width * DENSITY);
    await dense.setViewportSize(size);
  }, 120_000);

  it("draws sketch paper: warm and grained, with ink outlines and no grid", async () => {
    await choose("sketch", dense);
    const r = await canvasPixels(dense);
    const paper = block(r, r.width - 90, 12, 70, 70);
    const [reds, blues] = [0, 2].map((k) => paper.map((c) => c[k]!));
    expect(mean(reds!), "cream: light").toBeGreaterThan(215);
    expect(mean(reds!) - mean(blues!), "cream: warmer than grey").toBeGreaterThan(12);
    expect(new Set(paper.map((c) => c.join(","))).size, "grain, not a flat colour").toBeGreaterThan(20);
    const ink = inkFraction(r);
    expect(ink).toBeGreaterThan(0.005);
    expect(ink).toBeLessThan(0.25);
    // a drawing, not a tint of the ifc picture
    await choose("ifc", dense);
    const ifc = await canvasPixels(dense);
    expect(differingPixels(r, ifc)).toBeGreaterThan(r.width * r.height * 0.5);
    expect(inkFraction(ifc)).toBeLessThan(ink);
  }, 120_000);

  // Labels are sprites drawn after the effect, so each lands on the canvas as it does in ifc style,
  // whatever the effect did to the building under it: not tinted, hatched or blurred. Compare the
  // strongly drawn label pixels (those that differ between the same picture with labels on and off) in
  // ifc style with the same pixels under blueprint. Edge pixels blend with a different background, so a
  // few differ; a tinted or blurred label would differ nearly everywhere.
  it("draws room and furnishing labels in blueprint as they are in ifc style", async () => {
    // The page is in ifc style, where the sketch test left it.
    const labelled = async () => {
      for (const id of ["labels", "furniture", "furniture-labels"]) await setSwitch(dense, id, true);
      return canvasPixels(dense);
    };
    const ifcOn = await labelled();
    await setSwitch(dense, "labels", false);
    await setSwitch(dense, "furniture", false);
    const ifcOff = await canvasPixels(dense);
    await labelled();
    await choose("blueprint", dense);
    const styled = await canvasPixels(dense);
    expect(differingPixels(styled, ifcOn), "the effect changed the building").toBeGreaterThan(
      styled.width * styled.height * 0.2,
    );
    const strong: number[] = [];
    for (let i = 0; i < ifcOn.data.length; i += 4)
      if (Math.max(...[0, 1, 2].map((k) => Math.abs(ifcOn.data[i + k]! - ifcOff.data[i + k]!))) > 60) strong.push(i);
    expect(strong.length, "the labels draw something to compare").toBeGreaterThan(300);
    const alike = strong.filter(
      (i) => Math.max(...[0, 1, 2].map((k) => Math.abs(ifcOn.data[i + k]! - styled.data[i + k]!))) <= 24,
    ).length;
    expect(alike / strong.length, "label pixels as in ifc style").toBeGreaterThan(0.9);
  }, 120_000);
});

describe("a snapshot, and the grids on the ground", () => {
  it(
    "hides the selector, shows the ifc style without a composer, and reads the grid as lines on the ground only: not over the floors or from below",
    small(async () => {
      // The ground storey alone, from above: the ground is at the floor's level, so grid, ground and floor
      // slab are coplanar. The floor shows no grid line, the ground beside the house shows them.
      const r = await open("view=top&labels=0&snapshot=1&storeys=storey-ground");
      expect(await page.inputValue("#style")).toBe("ifc"); // the mode's default, parseStyle: tests/view-style.test.ts
      expect(await page.locator("#style").isVisible()).toBe(false);
      const info = await renderInfo();
      expect(info.postProcessing).toBe(false);
      expect(info.composer).toBeNull();
      expect(info.composersCreated).toBe(0);
      expect(await gridY(), "a model with no ground level: the datum").toBe(0);
      expect(spread(r, 0.16, 0.45, 0.17, 0.42), "floor: flat, no line over it").toBe(0);
      expect(spread(r, 0.0, 0.1, 0.0, 1.0), "beside the house: grid lines on the ground").toBeGreaterThan(3);
      // From below the ground, with no ground drawn, the grid is not seen: it is a surface seen from above.
      const below = await open("labels=0&snapshot=1&style=ifc&ground=0&camera=12,-1.5,3,4,0,-3");
      expect(spread(below, 0, 0.15, 0, 0.55), "from below the ground").toBe(0);
    }),
    300_000,
  );
});
