/**
 * The viewer's styles and the Style selector in headless Chromium: the selector lists the five styles,
 * a choice changes the picture and `?style=` without reloading and leaves the camera, storeys,
 * revision and Diff alone, a runtime switch draws what a fresh load of that style draws, switching
 * back restores the old pixels exactly, plan and ifc never use the post-processing path, labels and
 * measurements stay crisp over an effect, and an effect's composer follows resizes and the pixel ratio.
 * The looks themselves are tested in viewer-style-{blueprint,sketch,tiltshift}.test.ts. See src/frontend/scene/style.ts and
 * post.ts.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import {
  browser,
  canvasPixels,
  differingPixels,
  model,
  near,
  outDir,
  page,
  publish,
  samePixels,
  server,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { C } from "../src/shared/render/style.js";
import { STYLE_IDS, type StyleId } from "../src/frontend/lib/view-style.js";

declare global {
  interface Window {
    /** How the picture is drawn: the style, the effect's composer and the camera (src/frontend/scene/engine.ts). */
    __elmsteadRenderInfo?: () => {
      style: string;
      postProcessing: boolean;
      composer: { width: number; height: number } | null;
      targets: { scene: { samples: number; depth: boolean }; passes: { samples: number; depth: boolean } } | null;
      composersCreated: number;
      composersDisposed: number;
      textures: number;
      camera: { position: number[]; target: number[]; zoom: number; orthographic: boolean };
    };
  }
}

useViewer();

const COTTAGE = "test-styles-cottage";
const REV = `${COTTAGE}@rear-extension`;
const EFFECT_STYLES = ["blueprint", "sketch", "tiltshift"] as const;

let published: Promise<void> | undefined;
/** The cottage and one revision of it, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
    // Two measured constraints on the ground floor, which the overlay test draws as red labels.
    const span = (from: { x: number; y: number }, to: { x: number; y: number }) => ({ from, to });
    writeFileSync(
      join(outDir, `${COTTAGE}.constraints.json`),
      formatJson([
        {
          id: "living-corner-to-window",
          scope: "room-living",
          storey: "storey-ground",
          from: { x: 200, y: 200 },
          to: { x: 1375, y: 200 },
          span: span({ x: 200, y: 200 }, { x: 1375, y: 200 }),
          distance: 1175,
        },
        {
          id: "living-window-width",
          scope: "room-living",
          storey: "storey-ground",
          from: { x: 1375, y: 0 },
          to: { x: 2575, y: 0 },
          span: span({ x: 1375, y: 0 }, { x: 2575, y: 0 }),
          distance: 1200,
        },
      ]),
    );
  })());

const open = async (query: string, name = COTTAGE) => {
  await publishModels();
  return viewOf(name, query);
};

const renderInfo = () => page.evaluate(() => window.__elmsteadRenderInfo!());
const viewChanges = () => page.evaluate(() => window.__elmsteadViewChanges ?? 0);
const styleParam = () => new URL(page.url()).searchParams.get("style");

/** Choose a style in the toolbar's selector and wait until the viewer has applied and drawn it. */
async function choose(id: StyleId) {
  const before = await viewChanges();
  await page.selectOption("#style", id);
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const at = (r: Raster, i: number) => [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;

describe("the Style selector", () => {
  it("lists the five styles and shows the current one", async () => {
    await open("view=sw&labels=0");
    const options = await page.$$eval("#style option", (os) =>
      os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent })),
    );
    expect(options.map((o) => o.value)).toEqual([...STYLE_IDS]);
    expect(options.map((o) => o.text)).toEqual(["Plan", "IFC", "Blueprint", "Sketch", "Tilt-shift"]);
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
      for (const id of ["ifc", "blueprint", "sketch", "tiltshift"]) {
        select.value = id;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        seen.push(select.value);
      }
      return seen;
    });
    expect(shown).toEqual(["ifc", "blueprint", "sketch", "tiltshift"]);
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await page.inputValue("#style")).toBe("tiltshift");
    expect(styleParam()).toBe("tiltshift");
    const info = await renderInfo();
    expect(info.style).toBe("tiltshift");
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

  it("draws each effect style differently from every other, the same twice", async () => {
    const seen = new Map<string, Raster>();
    for (const id of STYLE_IDS) {
      const first = await open(`view=sw&labels=0&style=${id}`);
      const second = await open(`view=sw&labels=0&style=${id}`);
      expect(samePixels(first, second), `${id} is deterministic`).toBe(true);
      for (const [other, r] of seen) expect(samePixels(first, r), `${id} differs from ${other}`).toBe(false);
      seen.set(id, first);
    }
  }, 600_000);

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

describe("materials that Fragments makes later", () => {
  /** What a fresh load of `?style=` draws, to compare a runtime switch against. */
  const fresh = (style: string, extra: string) => open(`view=sw&labels=0&${style}&${extra}`);
  const click = async (selector: string) => {
    const before = await viewChanges();
    await page.click(selector);
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
  };

  it("draws a switch made with Transparency on as a fresh load of that style does", async () => {
    for (const [from, to] of [
      ["plan", "ifc"],
      ["plan", "blueprint"],
      ["ifc", "plan"],
      ["blueprint", "plan"],
    ] as const) {
      await fresh(`style=${from}`, "xray=1");
      await choose(to);
      expect(samePixels(await canvasPixels(), await fresh(`style=${to}`, "xray=1")), `${from} to ${to}`).toBe(true);
    }
  }, 600_000);

  it("fades the elements of a style chosen before Transparency was turned on", async () => {
    await open("view=sw&labels=0");
    await choose("ifc");
    await click("label:has(#xray)");
    const switched = await canvasPixels();
    expect(samePixels(switched, await fresh("style=ifc", "xray=1"))).toBe(true);
    expect(differingPixels(switched, await fresh("style=ifc", "xray=0"))).toBeGreaterThan(1000);
  }, 300_000);
});

/** The pixels a label drew: those that differ between the same picture with labels on and off. */
function labelPixels(on: Raster, off: Raster, threshold = 60): number[] {
  const out: number[] = [];
  for (let i = 0; i < on.data.length; i += 4) {
    const d = Math.max(
      Math.abs(on.data[i]! - off.data[i]!),
      Math.abs(on.data[i + 1]! - off.data[i + 1]!),
      Math.abs(on.data[i + 2]! - off.data[i + 2]!),
    );
    if (d > threshold) out.push(i);
  }
  return out;
}

describe("overlays over an effect", () => {
  // The labels are sprites drawn after the effect, so each lands on the canvas as it does in ifc style,
  // whatever the effect did to the building under it: not tinted, hatched or blurred. Compare the
  // strongly drawn label pixels (where the label differs from the same picture without it) in ifc
  // style with the same pixels in each effect style. Edge pixels blend with a different background in
  // each style, so a few differ; a tinted or blurred label would differ nearly everywhere.
  /**
   * The picture an overlay draws in `id` against ifc style: `on` is a query that draws it and `off` one
   * that does not, otherwise alike. Returns how much of what it draws in ifc style is the same under
   * the effect, and how many pixels that is.
   */
  async function overlayAlike(id: string, on: string, off: string) {
    const ifcOn = await open(`${on}&style=ifc`);
    const strong = labelPixels(ifcOn, await open(`${off}&style=ifc`));
    const styled = await open(`${on}&style=${id}`);
    // The effect changed the building: this is not the ifc picture.
    expect(differingPixels(styled, ifcOn)).toBeGreaterThan(styled.width * styled.height * 0.2);
    let alike = 0;
    for (const i of strong) {
      const [a, b] = [at(ifcOn, i), at(styled, i)];
      if (Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])) <= 24) alike++;
    }
    return { drawn: strong.length, alike: alike / strong.length };
  }

  it.each(EFFECT_STYLES)(
    "draws room and furnishing labels in %s as they are in ifc style",
    async (id) => {
      const base = "view=top&snapshot=1&ground=0&storeys=storey-ground";
      const { drawn, alike } = await overlayAlike(id, `${base}&labels=1&furniture=1`, `${base}&labels=0&furniture=0`);
      expect(drawn, "the labels draw something to compare").toBeGreaterThan(300);
      expect(alike, `${id}: label pixels as in ifc style`).toBeGreaterThan(0.9);
    },
    300_000,
  );

  it.each(EFFECT_STYLES)(
    "draws constraint labels and spans in %s as they are in ifc style",
    async (id) => {
      // A close-up from above the ground floor's ceiling, where the constraints are drawn.
      const base = "snapshot=1&ground=0&storeys=storey-ground&labels=0&furniture=0&camera=1.2,5,1.5,1.2,2.5,-0.2";
      const { drawn, alike } = await overlayAlike(id, `${base}&constraints=1`, `${base}&constraints=0`);
      expect(drawn, "the constraints draw something to compare").toBeGreaterThan(100);
      expect(alike, `${id}: constraint pixels as in ifc style`).toBeGreaterThan(0.9);
    },
    300_000,
  );

  it.each(EFFECT_STYLES)(
    "draws a measurement in %s plainly over the picture",
    async (id) => {
      const teal = rgb(C.measure);
      const measured = async (style: string) => {
        await open(`view=sw&labels=0&measure=1&style=${style}`);
        await page.mouse.click(450, 300);
        await page.mouse.click(550, 300);
        await page.waitForFunction(() => window.__elmsteadMeasurements?.length === 1, null, { timeout: 30_000 });
        await page.mouse.move(5, 5); // off the picture, so no snap marker follows the pointer
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        return canvasPixels();
      };
      const ifc = await measured("ifc");
      const styled = await measured(id);
      expect(near(ifc, teal, 12)).toBeGreaterThan(50);
      expect(near(styled, teal, 12)).toBeGreaterThanOrEqual(near(ifc, teal, 12) * 0.8);
    },
    300_000,
  );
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
    const context = await browser!.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 2 });
    const dense = await context.newPage();
    await dense.addInitScript(
      () => ((window as unknown as { __elmsteadAntialias: boolean }).__elmsteadAntialias = false),
    );
    try {
      await publishModels();
      await dense.goto(
        `${server!.resolvedUrls!.local[0]}?model=${encodeURIComponent(COTTAGE)}&view=sw&labels=0&style=sketch`,
      );
      await dense.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
      const [info, canvas] = await dense.evaluate(() => {
        const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
        return [window.__elmsteadRenderInfo!(), { width: gl.width, height: gl.height }] as const;
      });
      expect(canvas.width).toBeGreaterThan(400); // device pixels, not CSS pixels
      expect(info.composer).toEqual(canvas);
    } finally {
      await context.close();
    }
  }, 120_000);
});
