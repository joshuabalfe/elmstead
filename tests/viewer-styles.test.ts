/**
 * The viewer's styles and the Style selector in headless Chromium: the selector lists the four styles,
 * a choice changes the picture and `?style=` without reloading and leaves the camera, storeys,
 * revision and Diff alone, switching back restores the old pixels exactly, plan and ifc never use
 * the post-processing path, quick choices draw only the last, and an effect's composer follows
 * resizes and the pixel ratio. A switch with Transparency on, and labels and measurements over an
 * effect, are in viewer-style-features.test.ts; the looks themselves in
 * viewer-style-{blueprint,sketch}.test.ts. See src/frontend/scene/style.ts and post.ts.
 */
import { describe, expect, it } from "vitest";
import {
  browser,
  canvasPixels,
  differingPixels,
  loadViewer,
  model,
  page,
  park,
  publish,
  samePixels,
  useViewer,
  withViewport,
} from "./support/viewer-page.js";
import { newViewerPage, SMALL_VIEWPORT } from "./support/cheap-rendering.js";
import { choose, EFFECT_STYLES, openers, renderInfo, viewChanges } from "./support/style-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { STYLE_IDS } from "../src/frontend/lib/view-style.js";

useViewer();

const COTTAGE = "test-styles-cottage";
const REV = `${COTTAGE}@rear-extension`;
const isEffect = (id: string) => (EFFECT_STYLES as readonly string[]).includes(id);

let published: Promise<void> | undefined;
/** The cottage and one revision of it, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
  })());

const { open } = openers(publishModels, COTTAGE);

const styleParam = () => new URL(page.url()).searchParams.get("style");

describe("the Style selector", () => {
  it("lists the four styles and shows the current one", async () => {
    await open("view=sw&labels=0");
    const options = await page.$$eval("#style option", (os) =>
      os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent })),
    );
    expect(options.map((o) => o.value)).toEqual([...STYLE_IDS]);
    expect(options.map((o) => o.text)).toEqual(["Plan", "IFC", "Blueprint", "Sketch"]);
    expect(await page.inputValue("#style")).toBe("plan");
    expect(await page.isEnabled("#style")).toBe(true);
    // A visible label names it, and the current style's description sits beneath it.
    expect(await page.textContent('label[for="style"]')).toBe("Style");
    expect(await page.locator('label[for="style"]').isVisible()).toBe(true);
    expect(await page.getAttribute("#style", "aria-describedby")).toBe("style-description");
    expect(await page.textContent("#style-description")).toContain("The plan's colours");
    await choose("ifc");
    expect(await page.textContent("#style-description")).toContain("The IFC's own colours");
  }, 120_000);

  it("shows the style ?style= asked for, and is not drawn in a snapshot", async () => {
    await open("view=sw&labels=0&style=sketch");
    expect(await page.inputValue("#style")).toBe("sketch");
    expect((await renderInfo()).style).toBe("sketch");
    await open("view=sw&labels=0&snapshot=1");
    expect(await page.inputValue("#style")).toBe("ifc");
    expect(await page.locator("#style").isVisible()).toBe(false);
  }, 120_000);

  it("falls back to the mode's default for an unknown style", async () => {
    await open("view=sw&labels=0&style=watercolour");
    expect((await renderInfo()).style).toBe("plan");
    await open("view=sw&labels=0&style=watercolour&snapshot=1");
    expect((await renderInfo()).style).toBe("ifc");
  }, 120_000);
});

describe("plan and ifc draw straight to the canvas", () => {
  it("never make a composer, in either mode", async () => {
    for (const q of ["style=plan", "style=ifc", "snapshot=1", "snapshot=1&style=plan"]) {
      await open(`view=sw&labels=0&${q}`);
      const info = await renderInfo();
      expect(info.postProcessing, q).toBe(false);
      expect(info.composer, q).toBeNull();
      expect(info.composersCreated, q).toBe(0);
    }
  }, 180_000);

  it("gives a snapshot with no ?style= the picture of ?style=ifc", async () => {
    const q = "view=sw&labels=0&snapshot=1";
    expect(samePixels(await open(q), await open(`${q}&style=ifc`))).toBe(true);
  }, 120_000);
});

describe("choosing a style", () => {
  it("changes the picture and ?style= without reloading, and choosing plan restores the plan exactly", async () => {
    const plan = await open("view=sw&labels=0");
    expect(styleParam()).toBeNull();
    await page.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1)); // dies with a reload
    const reloads = await page.evaluate(() => window.__elmsteadReloads ?? 0);

    await choose("blueprint");
    expect(styleParam()).toBe("blueprint");
    expect(await page.inputValue("#style")).toBe("blueprint");
    const blueprint = await canvasPixels();
    expect(differingPixels(blueprint, plan)).toBeGreaterThan(plan.width * plan.height * 0.3);
    const info = await renderInfo();
    expect(info.style).toBe("blueprint");
    expect(info.postProcessing).toBe(true);
    expect(info.composer).toEqual({ width: blueprint.width, height: blueprint.height });
    // Only the target the scene is drawn into is multisampled and has depth; the other gets full-screen passes.
    const antialias = await page.evaluate(
      () =>
        document.querySelector<HTMLCanvasElement>("#container canvas")!.getContext("webgl2")!.getContextAttributes()!
          .antialias,
    );
    expect(info.targets!.scene).toEqual({ samples: antialias ? 4 : 0, depth: true });
    expect(info.targets!.passes).toEqual({ samples: 0, depth: false });

    await choose("plan");
    expect(styleParam()).toBeNull(); // the default is not kept in the URL
    expect(samePixels(await canvasPixels(), plan)).toBe(true);
    const back = await renderInfo();
    expect(back.postProcessing).toBe(false);
    expect(back.composer).toBeNull(); // the composer and its targets are gone
    expect(back.composersDisposed).toBe(back.composersCreated);

    expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);
    expect(await page.evaluate(() => window.__elmsteadReloads ?? 0)).toBe(reloads);
  }, 240_000);

  it("gives plan, ifc, plan the original plan pixels, and ifc what ?style=ifc draws", async () => {
    const plan = await open("view=sw&labels=0");
    await choose("ifc");
    expect(styleParam()).toBe("ifc");
    const ifc = await canvasPixels();
    expect(differingPixels(ifc, plan)).toBeGreaterThan(1000);
    await choose("plan");
    expect(samePixels(await canvasPixels(), plan)).toBe(true);
    expect(samePixels(ifc, await open("view=sw&labels=0&style=ifc"))).toBe(true);
  }, 240_000);

  it("changes nothing when the style in use is chosen again", async () => {
    const plan = await open("view=sw&labels=0");
    const before = await viewChanges();
    await page.selectOption("#style", "plan");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await viewChanges()).toBe(before);
    expect(styleParam()).toBeNull();
    expect(samePixels(await canvasPixels(), plan)).toBe(true);
    // And with a style that was set by the URL, which is not the default.
    await open("view=sw&labels=0&style=ifc");
    const ifc = await canvasPixels();
    await page.selectOption("#style", "ifc");
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(styleParam()).toBe("ifc");
    expect(samePixels(await canvasPixels(), ifc)).toBe(true);
  }, 180_000);

  it("shows each choice at once and draws only the last of several quick ones", async () => {
    await open("view=sw&labels=0");
    const before = await viewChanges();
    const created = (await renderInfo()).composersCreated;
    // What a held arrow key does to a closed select: a change per press, before the viewer has drawn any.
    const shown = await page.evaluate(() => {
      const select = document.querySelector<HTMLSelectElement>("#style")!;
      const seen: string[] = [];
      for (const id of ["ifc", "blueprint", "sketch"]) {
        select.value = id;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        seen.push(select.value);
      }
      return seen;
    });
    expect(shown).toEqual(["ifc", "blueprint", "sketch"]);
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await page.inputValue("#style")).toBe("sketch");
    expect(styleParam()).toBe("sketch");
    const info = await renderInfo();
    expect(info.style).toBe("sketch");
    expect(info.composersCreated - created, "the choices in between were not drawn").toBe(1);
    expect((await viewChanges()) - before).toBe(1);
  }, 240_000);

  it("leaves the keyboard shortcuts working after a choice", async () => {
    await open("view=sw&labels=0");
    await page.focus("#style"); // as after a click on it
    await choose("ifc");
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe("style");
    const storey = () => page.getAttribute("#storeys", "data-storey");
    const top = await storey();
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(
      (was: string | null) => document.querySelector("#storeys")?.getAttribute("data-storey") !== was,
      top,
      {
        timeout: 60_000,
      },
    );
    expect(await page.inputValue("#style")).toBe("ifc"); // the key stepped the storeys, not the selector
  }, 240_000);

  // Pictures from one renderer that only have to be equal or different, so a quarter of the pixels.
  it(
    "draws each style differently from every other, and plan and ifc the same twice",
    () =>
      withViewport(SMALL_VIEWPORT, async () => {
        const seen = new Map<string, Raster>();
        for (const id of STYLE_IDS) {
          const first = await open(`view=sw&labels=0&style=${id}`);
          // Blueprint and sketch are drawn twice and compared in their own files (viewer-style-blueprint
          // and viewer-style-sketch): an effect style's load is the slowest thing here.
          if (!isEffect(id))
            expect(samePixels(first, await open(`view=sw&labels=0&style=${id}`)), `${id} is deterministic`).toBe(true);
          for (const [other, r] of seen) expect(samePixels(first, r), `${id} differs from ${other}`).toBe(false);
          seen.set(id, first);
        }
      }),
    300_000,
  );

  it("keeps the camera, storeys, revision and Diff, and a model change keeps the style", async () => {
    await open("view=se&labels=0&storeys=storey-ground&diff=1", REV);
    await page.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1));
    const counters = () =>
      page.evaluate(() => [window.__elmsteadReloads, window.__elmsteadRevisionChanges, window.__elmsteadViews]);
    const diff = () => page.evaluate(() => JSON.stringify(window.__elmsteadDiff));
    const [camera, shown, counts, status] = [
      (await renderInfo()).camera,
      new URL(page.url()).searchParams.toString(),
      await counters(),
      await page.locator("#status").textContent(),
    ];
    const diffBefore = await diff();
    expect(diffBefore).not.toBe("null");

    await choose("sketch");
    expect(new URL(page.url()).searchParams.get("style")).toBe("sketch");
    expect(new URL(page.url()).searchParams.toString()).toBe(`${shown}&style=sketch`);
    expect((await renderInfo()).camera).toEqual(camera);
    expect(await counters()).toEqual(counts);
    expect(await diff()).toBe(diffBefore);
    expect(await page.locator("#status").textContent()).toBe(status);
    expect(await page.isChecked("#diff")).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);

    // Showing another model draws it in the chosen style.
    await page.selectOption("#model", COTTAGE);
    await page.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      COTTAGE,
      { timeout: 60_000 },
    );
    expect((await renderInfo()).style).toBe("sketch");
    expect(await page.inputValue("#style")).toBe("sketch");
    expect((await renderInfo()).postProcessing).toBe(true);
  }, 300_000);
});

describe("an effect follows the viewport", () => {
  it("resizes its composer with the window and keeps filling it", async () => {
    await open("view=sw&labels=0&style=blueprint");
    const size = page.viewportSize()!;
    try {
      await page.setViewportSize({ width: 640, height: 480 });
      await page.waitForFunction(
        () => {
          const info = window.__elmsteadRenderInfo!();
          const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
          return gl.width < 700 && info.composer?.width === gl.width && info.composer?.height === gl.height;
        },
        null,
        { timeout: 30_000 },
      );
      const small = await canvasPixels();
      // No stale margin: the corners are painted (the picture is opaque) and the picture is the new size.
      for (const [x, y] of [
        [0, 0],
        [small.width - 1, 0],
        [0, small.height - 1],
        [small.width - 1, small.height - 1],
      ] as const)
        expect(small.data[(y * small.width + x) * 4 + 3]).toBe(255);
      expect(small.width).toBeLessThan(size.width);
    } finally {
      await page.setViewportSize(size);
    }
  }, 120_000);

  it("draws at the display's pixel ratio", async () => {
    await publishModels();
    await park();
    const dense = await newViewerPage(browser!, { width: 400, height: 300 }, 2);
    try {
      await loadViewer(COTTAGE, "view=sw&labels=0&style=sketch", dense);
      const [info, canvas] = await dense.evaluate(() => {
        const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
        return [window.__elmsteadRenderInfo!(), { width: gl.width, height: gl.height }] as const;
      });
      expect(canvas.width).toBeGreaterThan(400); // device pixels, not CSS pixels
      expect(info.composer).toEqual(canvas);
    } finally {
      await dense.close();
    }
  }, 120_000);
});
