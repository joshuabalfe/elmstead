/**
 * The viewer's styles, in headless Chromium: only what has to keep working. The Style selector lists
 * the five styles and `?style=` sets one; a choice changes the picture and the URL without reloading
 * and leaves the camera, storeys, revision, Diff and model alone, and plan and ifc never use the
 * post-processing path; an effect follows the window and the pixel ratio, builds one composer per
 * switch and frees the last, and draws straight (without errors) while its container is hidden; the
 * ifc, plan and blueprint grids lie at the ground level; room and furnishing labels stay crisp over an
 * effect; blueprint, sketch and measured each still draw their paper; measured runs a line on past
 * the corner where it ends and not beside it, draws dashed hidden lines under Transparency, and gives
 * its textures back when it goes; and on a GPU with no float render targets
 * the effect is skipped and said to be, and a viewer disposed mid-switch leaves the next one's URL
 * alone. Plan's picture is not compared with main's here: it was checked once, by hash, against a
 * build of main (openspec/changes/elm-52-add-viewer-visual-styles). The looks in detail (line width, hatching, speckle, colour of fills, Diff hues) are not
 * tested: they are judged by looking (docs/rendering.md), and the post-processing's own contracts are
 * in tests/style-effects.test.ts. A page load, and an effect style's first frames on a new page, are
 * the slowest things in the suite (CI's software GL is about three times slower than a laptop), so most
 * of the file is steps on one page that goes through the styles, each reading the viewer's own hooks
 * where a hook proves what a picture would. The steps share the page but not its state: each begins
 * by choosing the style (and storeys, switches) it needs, and restores what it moved in a `finally`, so
 * a failure fails its own step and no later one. See src/frontend/scene/style.ts and post.ts.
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
import { choose, openers, renderInfo, viewChanges, viewFades } from "./support/style-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { furnishing, m, mm, pt, wall } from "../src/backend/model/index.js";
import { BACKGROUND, PAPER } from "../src/frontend/scene/effects/blueprint-palette.js";
import { STYLE_IDS } from "../src/frontend/lib/view-style.js";

useViewer();

const COTTAGE = "test-styles-cottage";
const REV = `${COTTAGE}@rear-extension`;
/** The cottage with two furnishings on its ground storey, for the labels over an effect. */
const FURNISHED = "test-styles-furnished";
/** One wall standing alone, whose corner the measured overshoot test looks at. */
const WALL = "test-styles-wall";

let published: Promise<void> | undefined;
/**
 * The cottage, a revision of it with a street level 600 mm below its floor (so the ground and the
 * lowest point of anything differ), and a furnished cottage, published once for this file.
 */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    const revision = await model("models/examples/example-cottage/revisions/rear-extension.ts");
    revision.building.groundLevel = -600 as never;
    await publish(REV, revision);
    const furnished = structuredClone(await model("models/examples/example-cottage"));
    furnished.storeys = [furnished.storeys[0]!]; // labels draw for the topmost shown storey
    furnished.storeys[0]!.furnishings = [
      furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))),
      furnishing("table-a", "table", pt(mm(2000), mm(4000))),
    ];
    await publish(FURNISHED, furnished);
    // A wall 4 m long east-west from the origin, 200 mm thick about its line and 2.4 m high, and nothing
    // else: in the scene its south-east top corner is at x 4, y 2.4, z 0.1 (plan north is -z).
    const lone = structuredClone(await model("models/examples/example-cottage"));
    lone.storeys = [
      {
        ...lone.storeys[0]!,
        walls: [wall("wall-lone", pt(mm(0), mm(0)), pt(m(4), mm(0)), { thickness: mm(200), height: m(2.4) })],
        openings: [],
        slabs: [],
        rooms: [],
        downpipes: [],
      },
    ];
    await publish(WALL, lone);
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

/**
 * How many pixels of a box differ in luma from the pixel to their left by at least `step`. A smooth
 * picture (the paper's vignette and mottling change a fraction of a level from one pixel to the next)
 * has none; a line drawn on it has two edges.
 */
const lumaSteps = (r: Raster, x0: number, y0: number, w: number, h: number, step: number) => {
  let n = 0;
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0 + 1; x < x0 + w; x++)
      if (Math.abs(luma(colourAt(r, x, y)) - luma(colourAt(r, x - 1, y))) >= step) n++;
  return n;
};

/** A 0xrrggbb colour as [r, g, b]. */
const hex = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
/** Put a toolbar switch on or off, and wait for the viewer to have drawn the change. */
const setSwitch = async (target: Page, id: string, on: boolean) => {
  if ((await target.isChecked(`#${id}`)) === on) return;
  const before = await viewChanges(target);
  await target.click(`label:has(#${id})`);
  if (id === "furniture" || id === "ground" || id === "xray")
    await target.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before);
  await nextFrames(target);
};
/** Wait until the effect's composer is the canvas's size, in device pixels, and the canvas has one. */
const composerFitsCanvas = (target: Page, width: number) =>
  target.waitForFunction(
    (w: number) => {
      const info = window.__elmsteadRenderInfo!();
      const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
      return gl.width === w && info.composer?.width === gl.width && info.composer?.height === gl.height;
    },
    width,
    { timeout: 30_000 },
  );
/** Show another model on the page, by the selector, and wait until it is loaded. */
const showModel = async (target: Page, name: string) => {
  await target.selectOption("#model", name);
  await target.waitForFunction(
    (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
    name,
    { timeout: 60_000 },
  );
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

/**
 * How many pixels of a box, given as fractions of the picture, are at least `over` levels brighter than
 * the box's median: a drafting line's pixels on the paper, and none on plain paper, whose vignette and
 * mottling change by less than that from their middle.
 */
const brightLines = (r: Raster, x0: number, x1: number, y0: number, y1: number, over = 12) => {
  const [xa, xb] = [Math.floor(x0 * r.width), Math.floor(x1 * r.width)];
  const [ya, yb] = [Math.floor(y0 * r.height), Math.floor(y1 * r.height)];
  const lums = block(r, xa, ya, xb - xa, yb - ya)
    .map(luma)
    .sort((a, b) => a - b);
  const median = lums[Math.floor(lums.length / 2)]!;
  return lums.filter((v) => v > median + over).length;
};

/** The canvas's size in device pixels. */
const canvasSize = (target: Page) =>
  target.evaluate(() => {
    const c = document.querySelector("canvas")!;
    return { width: c.width, height: c.height };
  });

/** Zoom the camera with a few wheel events on the canvas, as a person's scroll would. */
const zoomCanvas = (target: Page) =>
  target.evaluate(() => {
    const c = document.querySelector("canvas")!;
    const box = c.getBoundingClientRect();
    for (let i = 0; i < 4; i++)
      c.dispatchEvent(
        new WheelEvent("wheel", {
          deltaY: -240,
          clientX: box.left + box.width / 2,
          clientY: box.top + box.height / 2,
          bubbles: true,
          cancelable: true,
        }),
      );
  });

/**
 * The most device pixels to a CSS pixel the effect page's effect draws at while the camera moves. Passed in
 * the URL (`?moving=`) because the viewer's own limit, 1.5, is this page's display ratio and would not drop.
 */
const MOVING = 1;
/** The effect page's size in CSS pixels, drawn at 1.5 device pixels to each. */
const DENSE: Viewport = { width: 320, height: 240 };
const DENSITY = 1.5;

// One page does the work of most of this file, because a page load (and above all an effect style's
// first frames on a new page) costs more than anything a test then asserts. It shows the revision's
// Diff in plan style and goes on, in this order: through the styles and their switches, to the other
// model, to a smaller window, and last to the labels over an effect. Each step chooses the style it
// needs first, and puts back what it moved (storeys, switches, the window) in a `finally`.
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
    await loadViewer(REV, `view=se&labels=0&storeys=storey-ground&diff=1&moving=${MOVING}`, dense);
    await dense.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1)); // dies with a reload
    plan = await canvasPixels(dense);
  }, 120_000);
  afterAll(async () => {
    await dense?.close();
  });

  it("lists the five styles and describes the current one, and no composer is made for plan or ifc", async () => {
    await choose("plan", dense);
    const options = await dense.$$eval("#style option", (os) =>
      os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent })),
    );
    expect(options.map((o) => o.value)).toEqual([...STYLE_IDS]);
    expect(options.map((o) => o.text)).toEqual([
      "Plan",
      "IFC",
      "Blueprint",
      "Sketch",
      "Drawing - Wash",
      "Drawing - Shade",
    ]);
    expect(await dense.inputValue("#style")).toBe("plan");
    expect(await dense.textContent('label[for="style"]')).toBe("Style");
    expect(await dense.getAttribute("#style", "aria-describedby")).toBe("style-description");
    expect(await dense.textContent("#style-description")).toContain("The plan's colours");
    expect(await dense.evaluate(() => new URL(location.href).searchParams.get("style"))).toBeNull();

    await dense.focus("#style"); // as after a click on it
    const fadesBefore = await viewFades(dense);
    await choose("ifc", dense);
    expect(await viewFades(dense), "a real change starts a fade: the counter below can move").toBeGreaterThan(
      fadesBefore,
    );
    expect(await dense.textContent("#style-description")).toContain("The IFC's own colours");
    expect(await dense.evaluate(() => document.activeElement?.id), "keys go to the viewer, not the selector").not.toBe(
      "style",
    );
    const info = await renderInfo(dense);
    expect(info.postProcessing).toBe(false);
    expect(info.composer).toBeNull();
    expect(info.composersCreated).toBe(0);

    // Choosing the style in use changes nothing. A real change starts its fade (and so bumps the fade
    // counter) as soon as the viewer reaches it, and the change counter only when the fade is over; the
    // fade counter is the one to read in a couple of frames, where waiting for the other would be a sleep.
    await choose("plan", dense);
    const [changes, fades] = [await viewChanges(dense), await viewFades(dense)];
    await dense.selectOption("#style", "plan");
    await nextFrames(dense);
    await nextFrames(dense);
    expect(await viewFades(dense), "no fade began").toBe(fades);
    expect(await viewChanges(dense)).toBe(changes);
  }, 120_000);

  it("changes the picture and ?style= without reloading, keeps the camera, storeys, revision and Diff, builds and frees an effect's composer, and plan comes back exactly", async () => {
    await choose("plan", dense);
    const url = () => new URL(dense.url());
    const counters = () =>
      dense.evaluate(() => [window.__elmsteadReloads, window.__elmsteadRevisionChanges, window.__elmsteadViews]);
    const diff = () => dense.evaluate(() => JSON.stringify(window.__elmsteadDiff));
    const [camera, shown, counts, status, diffBefore, planInfo] = [
      (await renderInfo(dense)).camera,
      url().searchParams.toString(),
      await counters(),
      await dense.locator("#status").textContent(),
      await diff(),
      await renderInfo(dense),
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
    // The scene is drawn into a target with depth and the passes into one with neither; this page draws
    // without antialiasing (cheap-rendering.ts), so neither is multisampled.
    expect(info.targets).toEqual({ scene: { samples: 0, depth: true }, passes: { samples: 0, depth: false } });
    expect(info.textures, "the composer's targets are textures").toBeGreaterThan(planInfo.textures);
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
    expect(back.targets).toBeNull();
    expect(back.composersDisposed).toBe(back.composersCreated);
    expect(back.textures, "the composer's textures were given back: none left over").toBe(planInfo.textures);
    expect(await dense.isEnabled("#ground")).toBe(true);
    expect(await dense.isChecked("#ground"), "the switch is as it was before blueprint").toBe(true);
    expect(await kept(), "no reload").toBe(1);
  }, 120_000);

  // The IFC style's grid, the plan style's (the same one) and the blueprint's all lie at the model's
  // ground level, the level of the IFC's ground slab, and not at the lowest point of what is shown
  // (which moves with the storeys). The revision here has its street 600 mm below its floor.
  it("lays the ifc, plan and blueprint grids at the ground slab's level, whatever storeys are shown", async () => {
    try {
      await choose("ifc", dense);
      expect(await gridY(dense)).toBeCloseTo(-0.6, 9);
      expect(await groundM(dense)).toBeCloseTo(-0.6, 9);
      await choose("plan", dense);
      expect(await gridY(dense), "the plan draws the viewer's own grid").toBeCloseTo(-0.6, 9);
      // Only the attic shown: its floor is far above the ground, and the ground stays where it was.
      await selectStorey("storey-attic", dense);
      for (const id of ["ifc", "plan", "blueprint"] as const) {
        await choose(id, dense);
        expect(await gridY(dense), id).toBeCloseTo(-0.6, 9);
        if (id === "ifc") {
          expect(await groundM(dense)).toBeCloseTo(-0.6, 9);
          // The grid stays at the ground level with the ground slab hidden.
          await setSwitch(dense, "ground", false);
          expect(await groundM(dense), "the ground is hidden").toBeNull();
          expect(await gridY(dense), "ground off").toBeCloseTo(-0.6, 9);
        }
      }
    } finally {
      await choose("ifc", dense); // the Ground switch is off while blueprint is on
      await setSwitch(dense, "ground", true);
      if ((await dense.getAttribute("#bar .storey-option-current", "data-storey")) !== "storey-ground")
        await selectStorey("storey-ground", dense);
    }
  }, 120_000);

  it("keeps the style when another model is shown", async () => {
    await choose("blueprint", dense);
    // The page still shows the revision, whose street is 600 mm below its floor.
    expect(await gridY(dense)).toBeCloseTo(-0.6, 9);
    await showModel(dense, COTTAGE);
    expect(await dense.inputValue("#style")).toBe("blueprint");
    const info = await renderInfo(dense);
    expect(info.style).toBe("blueprint");
    expect(info.postProcessing).toBe(true);
    expect(await gridY(dense), "the grid follows the model shown: this one has no ground level").toBe(0);
    expect(await kept(), "no reload").toBe(1);
  }, 120_000);

  it("draws blueprint paper: blue, darker at the edges, with a drafting grid and none of the viewer's own", async () => {
    await choose("blueprint", dense);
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
    // The drafting grid, over a paper-only corner. The paper there is smooth: its vignette and mottling
    // change by a fraction of a level from one pixel to the next (so the block's luma range, 13 with no
    // grid at all, cannot tell a grid from the vignette, and only steps can), and a grid line's edges are
    // steps of 3 levels or more: 612 of them in this block, and 20 with the grid switched off.
    const [bx, by] = [Math.floor(r.width * 0.75), Math.floor(r.height * 0.8)];
    expect(lumaSteps(r, bx, by, 60, 40, 3), "grid lines in the paper's corner").toBeGreaterThan(100);
  }, 120_000);

  it("resizes its composer with the window and keeps filling it, and draws no errors while its container is hidden", async () => {
    await choose("blueprint", dense);
    const size = dense.viewportSize()!;
    try {
      await dense.setViewportSize({ width: 240, height: 180 });
      await composerFitsCanvas(dense, 240 * DENSITY);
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
    } finally {
      await dense.setViewportSize(size);
    }
    await composerFitsCanvas(dense, DENSE.width * DENSITY);

    // A hidden container has no size, and a framebuffer of no size is incomplete: the viewer draws
    // straight, quietly, until it is shown again. (WebGL reports each such draw to the console.)
    const problems: string[] = [];
    const onConsole = (m: { type(): string; text(): string }) => {
      if (m.type() === "error" || m.type() === "warning") problems.push(m.text());
    };
    dense.on("console", onConsole);
    const hide = await dense.addStyleTag({ content: "#container { display: none !important; }" });
    try {
      await dense.waitForFunction(
        () => document.querySelector<HTMLCanvasElement>("#container canvas")!.width === 0,
        null,
        {
          timeout: 30_000,
        },
      );
      for (let i = 0; i < 12; i++) await nextFrames(dense);
      expect(problems).toEqual([]);
      expect((await renderInfo(dense)).composer, "the composer is kept, not sized to nothing").not.toEqual({
        width: 0,
        height: 0,
      });
    } finally {
      dense.off("console", onConsole);
      await hide.evaluate((el) => (el as unknown as Element).remove());
    }
    await composerFitsCanvas(dense, DENSE.width * DENSITY);
    expect(await viewChanges(dense)).toBeGreaterThan(0);
  }, 120_000);

  it("draws sketch paper: warm and grained, with ink outlines and no grid, switching from blueprint to sketch without leaking a composer", async () => {
    await choose("blueprint", dense);
    const before = await renderInfo(dense);
    await choose("sketch", dense);
    const after = await renderInfo(dense);
    expect(after.style).toBe("sketch");
    expect(after.postProcessing).toBe(true);
    // One composer was made for sketch and blueprint's was freed: one alive, as there was.
    expect(after.composersCreated).toBe(before.composersCreated + 1);
    expect(after.composersDisposed).toBe(before.composersDisposed + 1);
    expect(await gridY(dense), "sketch has no grid").toBeNull();
    const r = await canvasPixels(dense);
    // The composer is at the page's pixel ratio, as the canvas is, after the window went small and back.
    expect(r.width).toBe(DENSE.width * DENSITY);
    expect(after.composer).toEqual({ width: r.width, height: r.height });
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
    const last = await renderInfo(dense);
    expect(last.composer).toBeNull();
    expect(last.composersDisposed, "sketch's composer was freed too").toBe(last.composersCreated);
  }, 120_000);

  it("draws measured paper: cream and grained, ruled ink, no grid, and the model's own ground", async () => {
    await choose("blueprint", dense);
    const before = await renderInfo(dense);
    await choose("drawing-wash", dense);
    const after = await renderInfo(dense);
    expect(after.style).toBe("drawing-wash");
    expect(after.postProcessing).toBe(true);
    // One composer was made for measured and blueprint's was freed: one alive, as there was.
    expect(after.composersCreated).toBe(before.composersCreated + 1);
    expect(after.composersDisposed).toBe(before.composersDisposed + 1);
    expect(await gridY(dense), "measured has no grid").toBeNull();
    const r = await canvasPixels(dense);
    expect(r.width).toBe(DENSE.width * DENSITY);
    expect(after.composer).toEqual({ width: r.width, height: r.height });
    const paper = block(r, r.width - 90, 12, 70, 70);
    const [reds, blues] = [0, 2].map((k) => paper.map((c) => c[k]!));
    expect(mean(reds!), "cream: light").toBeGreaterThan(215);
    expect(mean(reds!) - mean(blues!), "cream: warmer than grey").toBeGreaterThan(8);
    expect(new Set(paper.map((c) => c.join(","))).size, "grain, not a flat colour").toBeGreaterThan(20);
    const ink = inkFraction(r);
    expect(ink).toBeGreaterThan(0.003);
    expect(ink).toBeLessThan(0.25);
    // a drawing, not a tint of the ifc picture
    await choose("ifc", dense);
    const ifc = await canvasPixels(dense);
    const ifcTextures = (await renderInfo(dense)).textures;
    expect(differingPixels(r, ifc)).toBeGreaterThan(r.width * r.height * 0.4);
    expect(inkFraction(ifc)).toBeLessThan(ink);
    // the ground is the model's, and the Ground switch still works
    await choose("drawing-wash", dense);
    try {
      const withGround = await canvasPixels(dense);
      await setSwitch(dense, "ground", false);
      const without = await canvasPixels(dense);
      expect(differingPixels(withGround, without), "the ground is drawn").toBeGreaterThan(
        withGround.width * withGround.height * 0.02,
      );
    } finally {
      await setSwitch(dense, "ground", true);
    }
    await choose("ifc", dense);
    const last = await renderInfo(dense);
    expect(last.composer).toBeNull();
    expect(last.composersDisposed, "measured's composer was freed too").toBe(last.composersCreated);
    expect(last.textures, "its targets and the overshoots' textures were given back").toBe(ifcTextures);
  }, 120_000);

  // Transparency draws the edges of what stands behind the shell (here the doors, frames and glazing
  // inside the cottage) as dashed lines under the visible ones: ink that the same view without it
  // lacks, and gives back when it goes off.
  it("draws hidden lines in measured under Transparency, and takes them away again", async () => {
    await choose("drawing-wash", dense);
    const without = await canvasPixels(dense);
    let withXray: Raster;
    try {
      await setSwitch(dense, "xray", true);
      withXray = await canvasPixels(dense);
    } finally {
      await setSwitch(dense, "xray", false);
    }
    // Pixels the hidden lines darkened: well past the grain and the pen's variation, which are the same
    // in both pictures anyway.
    let inked = 0;
    for (let i = 0; i < without.data.length; i += 4) {
      const before = luma([without.data[i]!, without.data[i + 1]!, without.data[i + 2]!]);
      const after = luma([withXray.data[i]!, withXray.data[i + 1]!, withXray.data[i + 2]!]);
      if (after < before - 40) inked++;
    }
    expect(inked, "hidden lines inked").toBeGreaterThan(without.width * without.height * 0.002);
    expect(samePixels(await canvasPixels(dense), without), "and gone with Transparency off").toBe(true);
  }, 120_000);

  // Labels are sprites drawn after the effect, so each lands on the canvas as it does in ifc style,
  // whatever the effect did to the building under it: not tinted, hatched or blurred. The cottage here
  // has a sofa and a table, so there are furnishing labels as well as room labels. Compare the strongly
  // drawn label pixels (those that differ between the same picture with the labels on and off, the
  // furniture itself drawn in both) in ifc style with the same pixels under blueprint. Edge pixels
  // blend with a different background, so a few differ; a tinted or blurred label would differ nearly
  // everywhere.
  it("draws room and furnishing labels in blueprint and measured as they are in ifc style", async () => {
    await choose("ifc", dense);
    await showModel(dense, FURNISHED);
    const labels = ["labels", "furniture-labels"];
    const labelled = async (on: boolean) => {
      await setSwitch(dense, "furniture", true);
      for (const id of labels) await setSwitch(dense, id, on);
      return canvasPixels(dense);
    };
    const ifcOn = await labelled(true);
    const drawn = (hook: "__elmsteadFurnishingLabels" | "__elmsteadRoomLabelObjects") =>
      dense.evaluate((h) => window[h]!().filter((l) => l.drawn).length, hook);
    expect(await drawn("__elmsteadFurnishingLabels"), "the sofa's and the table's labels").toBe(2);
    expect(await drawn("__elmsteadRoomLabelObjects")).toBeGreaterThan(0);
    const ifcOff = await labelled(false);
    expect(await drawn("__elmsteadFurnishingLabels")).toBe(0);
    await labelled(true);
    await choose("blueprint", dense);
    const styled = await canvasPixels(dense);
    expect(await drawn("__elmsteadFurnishingLabels"), "still there over blueprint").toBe(2);
    expect(differingPixels(styled, ifcOn), "the effect changed the building").toBeGreaterThan(
      styled.width * styled.height * 0.2,
    );
    const strong: number[] = [];
    for (let i = 0; i < ifcOn.data.length; i += 4)
      if (Math.max(...[0, 1, 2].map((k) => Math.abs(ifcOn.data[i + k]! - ifcOff.data[i + k]!))) > 60) strong.push(i);
    expect(strong.length, "the labels draw something to compare").toBeGreaterThan(300);
    const alikeUnder = (shot: Raster) =>
      strong.filter((i) => Math.max(...[0, 1, 2].map((k) => Math.abs(ifcOn.data[i + k]! - shot.data[i + k]!))) <= 24)
        .length / strong.length;
    expect(alikeUnder(styled), "label pixels as in ifc style, over blueprint").toBeGreaterThan(0.9);

    await choose("drawing-wash", dense);
    const measured = await canvasPixels(dense);
    expect(await drawn("__elmsteadFurnishingLabels"), "still there over measured").toBe(2);
    expect(differingPixels(measured, ifcOn), "measured changed the building").toBeGreaterThan(
      measured.width * measured.height * 0.2,
    );
    expect(alikeUnder(measured), "label pixels as in ifc style, over measured").toBeGreaterThan(0.9);
  }, 120_000);

  // Last, because it leaves the camera zoomed. An effect's cost follows its pixels, and a pan or an
  // orbit redraws every frame, so the effect draws at a lower pixel ratio while the camera moves and at
  // the display's once it has rested. The canvas itself, which the labels are drawn on, stays at the
  // display's. The zoom is a wheel event on the canvas, so it does not depend on what the toolbar covers.
  it("draws an effect at a lower pixel ratio while the camera moves, and at the display's when it rests", async () => {
    await choose("blueprint", dense);
    const full = { width: DENSE.width * DENSITY, height: DENSE.height * DENSITY };
    const ratio = () => dense.evaluate(() => window.__elmsteadRenderInfo!().pixelRatio);
    await dense.waitForFunction((r) => window.__elmsteadRenderInfo!().pixelRatio === r, DENSITY, { timeout: 30_000 });
    expect((await renderInfo(dense)).composer, "at rest: the display's ratio").toEqual(full);
    await zoomCanvas(dense);
    await dense.waitForFunction((r) => window.__elmsteadRenderInfo!().pixelRatio < r, DENSITY, { timeout: 30_000 });
    const moving = await renderInfo(dense);
    expect(moving.pixelRatio, "no more than the moving ratio").toBeLessThanOrEqual(MOVING);
    expect(moving.composer!.width, "the effect's targets are smaller").toBeLessThanOrEqual(
      Math.ceil(DENSE.width * MOVING),
    );
    expect(await canvasSize(dense), "the canvas, and so the labels on it, stay at the display's").toEqual(full);
    await dense.waitForFunction((r) => window.__elmsteadRenderInfo!().pixelRatio === r, DENSITY, { timeout: 30_000 });
    const rested = await renderInfo(dense);
    expect(rested.composer, "back at the display's ratio").toEqual(full);
    expect(rested.moving).toBe(false);
    expect(await ratio()).toBe(DENSITY);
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
      // The plan style draws the same grid, in the same place, over its ground: lines beside the house
      // and none over the floor, and none from below.
      const plan = await open("labels=0&snapshot=1&style=plan&view=top&storeys=storey-ground");
      expect(await gridY(), "the plan's grid is at the ground level").toBe(0);
      expect(spread(plan, 0.0, 0.1, 0.0, 1.0), "beside the house: grid lines on the ground").toBeGreaterThan(3);
      const planBelow = await open("labels=0&snapshot=1&style=plan&ground=0&camera=12,-1.5,3,4,0,-3");
      expect(spread(planBelow, 0, 0.15, 0, 0.55), "the plan's grid, from below the ground").toBe(0);
      // A snapshot is taken as its camera is set, so an effect in one is always at the full pixel ratio,
      // whatever the camera does: `moving=0.5` would put a moving effect at half of this page's ratio of 1.
      await open("labels=0&snapshot=1&style=blueprint&view=top&storeys=storey-ground&moving=0.5");
      await zoomCanvas(page);
      // Watch every frame of the zoom, not the picture after it: a moving effect rests again within 150 ms.
      const watched = await page.evaluate(
        () =>
          new Promise<{ lowest: number; moved: boolean }>((resolve) => {
            const pose = () => JSON.stringify(window.__elmsteadRenderInfo!().camera);
            const [first, started] = [pose(), performance.now()];
            let lowest = Infinity;
            let moved = false;
            const frame = () => {
              lowest = Math.min(lowest, window.__elmsteadRenderInfo!().pixelRatio);
              moved ||= pose() !== first;
              if (performance.now() - started < 1500) requestAnimationFrame(frame);
              else resolve({ lowest, moved });
            };
            requestAnimationFrame(frame);
          }),
      );
      expect((await renderInfo()).postProcessing).toBe(true);
      expect(watched.moved, "the camera did move").toBe(true);
      expect(watched.lowest, "and the effect stayed at the display's ratio").toBe(1);
    }),
    300_000,
  );

  it(
    "draws the blueprint's grid on the ground only: to the horizon at eye level, and never from below",
    small(async () => {
      // Just above the ground, looking along it: lines on the ground, converging to the horizon, and
      // none above it, where the old upright grid used to fill the picture.
      const eye = await open("labels=0&snapshot=1&style=blueprint&camera=4,1.6,7,4,0.6,-3");
      expect(brightLines(eye, 0.0, 0.1, 0.75, 0.95), "grid lines on the ground").toBeGreaterThan(100);
      // Just below the horizon the rays are almost level: the old angle gate switched the grid off here,
      // so this band is what would catch it coming back.
      expect(
        brightLines(eye, 0.0, 0.1, 0.4, 0.48),
        "lines running to the horizon, where the old angle gate faded them",
      ).toBeGreaterThan(50);
      expect(brightLines(eye, 0.0, 0.1, 0.1, 0.25), "no grid above the horizon").toBe(0);
      // From below the ground the plane is not seen, so the paper behind and around the building is plain.
      const below = await open("labels=0&snapshot=1&style=blueprint&camera=4,-2,8,4,1,-3");
      expect(brightLines(below, 0.0, 0.1, 0.75, 0.95), "no grid from below the ground").toBe(0);
    }),
    120_000,
  );
});

// The measured style's overshoot: where a line ends at a corner the pen runs on past it along the
// line's own direction, and only there. The camera looks straight at one top corner of a wall standing
// alone, with the ground hidden, from above, south and west of it, so the wall's east end is out of
// sight and its vertical south-east edge is a silhouette against the paper. The corner is at the
// middle of the picture, and the edge, a vertical line through it, runs down the picture's middle
// column; its overshoot runs on up that column, into the air above the corner. The wall's top edges
// run off to the left from the corner, so to the right of the column, above the corner, there is
// only paper.
describe("the measured overshoot, at a wall's corner", () => {
  let lone: Page;
  /** At a pixel ratio of 1, so a CSS pixel is a pixel of the picture. */
  const SIZE: Viewport = { width: 320, height: 240 };

  beforeAll(async () => {
    await publishModels();
    await park();
    lone = await newViewerPage(browser!, SIZE, 1);
    await loadViewer(WALL, "style=drawing-wash&labels=0&ground=0&camera=2.8,3.0,2.6,4,2.4,0.1", lone);
  }, 120_000);
  afterAll(async () => {
    await lone?.close();
  });

  it("runs the corner's line on past it, and leaves the paper beside that run clear", async () => {
    const r = await canvasPixels(lone);
    const [cx, cy] = [r.width / 2, r.height / 2];
    const lumaAt = (x: number, y: number) => luma(colourAt(r, x, y));
    /** The darkest pixel of a row across the middle column, two pixels either side of its middle. */
    const inkOn = (y: number) => Math.min(...[-2, -1, 0, 1].map((dx) => lumaAt(cx + dx, y)));
    const paper = mean(block(r, cx + 30, cy - 40, 20, 20).map(luma));
    // The edge itself, below the corner: the heavy line.
    for (const dy of [6, 12, 20])
      expect(paper - inkOn(cy + dy), `the edge, ${dy} px below the corner`).toBeGreaterThan(100);
    // Past the corner, up the column: the overshoot, fading along its length. The first few pixels are
    // left out, where the wall's top edges meet the corner and their own overshoots run on to the right.
    for (let dy = 7; dy <= 11; dy++) {
      expect(paper - inkOn(cy - dy), `${dy} px past the corner`).toBeGreaterThan(30);
      // A few pixels to the side of the overshoot: the paper.
      for (const dx of [5, 8])
        expect(Math.abs(lumaAt(cx + dx, cy - dy) - paper), `${dx} px beside it, ${dy} px up`).toBeLessThan(12);
    }
    // Past the overshoot's length: the paper again.
    expect(paper - inkOn(cy - 30), "beyond the overshoot").toBeLessThan(12);
  }, 120_000);
});

// A page of its own, because it has to be a different browser: one with no float render targets, which
// the effects draw into, and, on it, a viewer that is disposed while a style switch is queued. It costs
// a page load, so it does both, and it is not started until the first page is closed.
describe("a GPU with no float render targets, and a viewer disposed mid-switch", () => {
  let thin: Page;
  const warnings: string[] = [];

  beforeAll(async () => {
    await publishModels();
    await park();
    thin = await newViewerPage(browser!, DENSE, DENSITY);
    // Hide the two extensions the effects' targets need, from the page's first script on.
    await thin.addInitScript(() => {
      const hidden = (name: string) => name === "EXT_color_buffer_float" || name === "EXT_color_buffer_half_float";
      type Context = {
        getExtension(this: unknown, name: string): unknown;
        getSupportedExtensions(this: unknown): string[] | null;
      };
      for (const gl of [WebGL2RenderingContext, WebGLRenderingContext]) {
        const proto = gl.prototype as unknown as Context;
        const { getExtension, getSupportedExtensions } = proto;
        proto.getExtension = function (this: unknown, name: string) {
          return hidden(name) ? null : getExtension.call(this, name);
        };
        proto.getSupportedExtensions = function (this: unknown) {
          return getSupportedExtensions.call(this)?.filter((name) => !hidden(name)) ?? null;
        };
      }
    });
    thin.on("console", (m) => {
      if (m.type() === "warning") warnings.push(m.text());
    });
    await loadViewer(REV, "view=se&labels=0&storeys=storey-ground&style=blueprint", thin);
  }, 120_000);
  afterAll(async () => {
    await thin?.close();
  });

  it("draws the building straight, says so, and still gives the blueprint its pixel ratio and grid height", async () => {
    const info = await renderInfo(thin);
    expect(info.style).toBe("blueprint");
    expect(info.postProcessing, "no composer is in use").toBe(false);
    expect(info.composer).toBeNull();
    expect(info.composersCreated).toBe(0);
    // The blueprint's per-frame update (its pixel-ratio uniform and its grid height, read off the same
    // frame) still runs: this revision's street is 600 mm below its floor, and the effect's own default
    // is 0.
    expect(await gridY(thin), "the effect is still updated each frame").toBeCloseTo(-0.6, 9);
    expect(
      warnings.filter((w) => /float/.test(w)),
      "one warning, once",
    ).toHaveLength(1);
    const r = await canvasPixels(thin);
    expect(r.width).toBe(DENSE.width * DENSITY);
    expect(near(r, [0xd8, 0xd8, 0xd4], 6), "the building was drawn, not left empty").toBe(0);
  }, 120_000);

  it("leaves the next viewer's URL, fade and counters alone when it is disposed with a style switch queued", async () => {
    const next = `?model=${COTTAGE}&marker=next-viewer`;
    // As a string: the test runner rewrites `import()` in a function, and this one is the page's own.
    const left = await thin.evaluate(`(async () => {
      const { createViewer } = await import("/scene/engine.ts");
      const { ViewerStore, initialState } = await import("/state/store.ts");
      const container = document.createElement("div");
      container.style.cssText = "position:fixed;left:0;top:0;width:200px;height:150px";
      document.body.appendChild(container);
      const viewer = await createViewer(container, new ViewerStore(initialState));
      // The next viewer's address, written after this one was made.
      history.replaceState(null, "", ${JSON.stringify(next)});
      const [changes, fades] = [window.__elmsteadViewChanges ?? 0, window.__elmsteadViewFades ?? 0];
      void viewer.chooseStyle("sketch");
      await viewer.dispose();
      // Long enough for a queued switch to have run and its fade to have played, were it to run.
      await new Promise((resolve) => setTimeout(resolve, 600));
      return {
        search: location.search,
        changes: (window.__elmsteadViewChanges ?? 0) - changes,
        fades: (window.__elmsteadViewFades ?? 0) - fades,
        fadeCanvases: document.querySelectorAll("canvas[data-view-fade]").length,
      };
    })()`);
    expect(left).toEqual({ search: next, changes: 0, fades: 0, fadeCanvases: 0 });
  }, 120_000);
});

describe("Drawing - Shade's sheet", () => {
  beforeAll(async () => {
    await publishModels();
  }, 120_000);

  it("draws a title block and north arrow, and Drawing - Wash does not", async () => {
    await loadViewer(WALL, "style=drawing-shade&view=sw&labels=0&ground=0");
    expect(await page.locator("#sheet").count(), "the title block").toBe(1);
    expect(await page.locator("#sheet").textContent(), "says it is orthographic").toContain("Axonometric");
    expect(await page.isChecked("#orthographic")).toBe(true);
    expect(await page.locator("#compass").isVisible(), "the north arrow, with the labels off").toBe(true);
    expect(await page.locator("#compass text").isVisible(), "no N beside it").toBe(false);
    await page.waitForFunction(() => document.body.dataset.style === "drawing-shade");

    await loadViewer(WALL, "style=drawing-wash&view=sw&labels=0&ground=0");
    expect(await page.locator("#sheet").count()).toBe(0);
  }, 120_000);

  it("keeps a camera the URL gives, and draws the sheet when chosen at runtime without moving the camera", async () => {
    await loadViewer(WALL, "style=drawing-shade&labels=0&ground=0&camera=2.8,3.0,2.6,4,2.4,0.1");
    expect(await page.isChecked("#orthographic"), "the URL's camera is perspective").toBe(false);
    expect(await page.locator("#sheet").textContent(), "says it is perspective").toContain("Perspective");
    expect(await page.locator("#sheet").count()).toBe(1);

    await loadViewer(WALL, "style=ifc&labels=0&ground=0");
    const before = await page.evaluate(() => window.__elmsteadRenderInfo!().camera);
    await choose("drawing-shade", page);
    expect(await page.locator("#sheet").count()).toBe(1);
    expect(await page.evaluate(() => window.__elmsteadRenderInfo!().camera)).toEqual(before);
  }, 120_000);
});
