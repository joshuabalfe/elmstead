/**
 * The viewer's styles, in headless Chromium: only what has to keep working. The Style selector lists
 * the four styles and `?style=` sets one; a choice changes the picture and the URL without reloading
 * and leaves the camera, storeys, revision, Diff and model alone, and plan and ifc never use the
 * post-processing path; an effect follows the window and the pixel ratio; the ifc and blueprint grids
 * lie at the ground level; labels stay crisp over an effect; and blueprint and sketch each still draw
 * their paper. The looks in detail (line width, hatching, speckle, colour of fills, Diff hues) are not
 * tested: they are judged by looking (docs/rendering.md), and the post-processing's own contracts are
 * in tests/style-effects.test.ts. Effect pictures are the slowest thing in the suite, so this file
 * takes blueprint for any test that does not depend on a particular look. See src/frontend/scene/style.ts
 * and post.ts.
 */
import { describe, expect, it } from "vitest";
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
  useViewer,
  withViewport,
} from "./support/viewer-page.js";
import { newViewerPage, SMALL_VIEWPORT } from "./support/cheap-rendering.js";
import { choose, openers, renderInfo, viewChanges } from "./support/style-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { BACKGROUND, PAPER } from "../src/frontend/scene/effects/blueprint-palette.js";
import { STYLE_IDS } from "../src/frontend/lib/view-style.js";

useViewer();

const COTTAGE = "test-styles-cottage";
const REV = `${COTTAGE}@rear-extension`;
/** The cottage with a street level 600 mm below its floor, so the ground and the lowest point of anything differ. */
const LOW = "test-styles-low";

let published: Promise<void> | undefined;
/** The cottage, a revision of it and a low-ground copy, published once for this file. */
const publishModels = () =>
  (published ??= (async () => {
    const cottage = await model("models/examples/example-cottage");
    await publish(COTTAGE, cottage);
    await publish(REV, await model("models/examples/example-cottage/revisions/rear-extension.ts"));
    const low = structuredClone(cottage);
    low.building.groundLevel = -600 as never;
    await publish(LOW, low);
  })());

const { open, picture } = openers(publishModels, COTTAGE);
const small =
  <T>(run: () => Promise<T>) =>
  () =>
    withViewport(SMALL_VIEWPORT, run);
/** A picture of the whole building from a corner, snapshot mode, labels off. */
const SW = "view=sw&labels=0&snapshot=1";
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
const styleParam = () => new URL(page.url()).searchParams.get("style");
const nextFrames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

describe("the Style selector", () => {
  it("lists the four styles, describes the current one and hides in a snapshot", async () => {
    await open("view=sw&labels=0");
    const options = await page.$$eval("#style option", (os) =>
      os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent })),
    );
    expect(options.map((o) => o.value)).toEqual([...STYLE_IDS]);
    expect(options.map((o) => o.text)).toEqual(["Plan", "IFC", "Blueprint", "Sketch"]);
    expect(await page.inputValue("#style")).toBe("plan");
    expect(await page.textContent('label[for="style"]')).toBe("Style");
    expect(await page.getAttribute("#style", "aria-describedby")).toBe("style-description");
    expect(await page.textContent("#style-description")).toContain("The plan's colours");
    await choose("ifc");
    expect(await page.textContent("#style-description")).toContain("The IFC's own colours");

    // A snapshot hides the selector and shows the ifc style (an unknown value is the mode's default:
    // parseStyle, tests/view-style.test.ts).
    await open("view=sw&labels=0&snapshot=1");
    expect(await page.inputValue("#style")).toBe("ifc");
    expect(await page.locator("#style").isVisible()).toBe(false);
  }, 240_000);

  it("never makes a composer for plan or ifc, in either mode", async () => {
    for (const q of ["style=ifc", "snapshot=1"]) {
      await open(`view=sw&labels=0&${q}`);
      const info = await renderInfo();
      expect(info.postProcessing, q).toBe(false);
      expect(info.composer, q).toBeNull();
      expect(info.composersCreated, q).toBe(0);
    }
  }, 180_000);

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
      { timeout: 60_000 },
    );
    expect(await page.inputValue("#style")).toBe("ifc"); // the key stepped the storeys, not the selector
  }, 240_000);
});

describe("choosing a style", () => {
  it(
    "changes the picture and ?style= without reloading, builds and frees an effect's composer, and plan comes back exactly",
    small(async () => {
      const plan = await open("view=sw&labels=0");
      expect(styleParam()).toBeNull();
      await page.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1)); // dies with a reload
      expect(await page.isEnabled("#ground")).toBe(true);

      await choose("blueprint");
      expect(styleParam()).toBe("blueprint");
      expect(await page.inputValue("#style")).toBe("blueprint");
      const blueprint = await canvasPixels();
      expect(differingPixels(blueprint, plan)).toBeGreaterThan(plan.width * plan.height * 0.3);
      const info = await renderInfo();
      expect(info.style).toBe("blueprint");
      expect(info.postProcessing).toBe(true);
      expect(info.composer).toEqual({ width: blueprint.width, height: blueprint.height });
      // Blueprint draws its own grid instead of the ground, so the Ground switch is off while it is on.
      expect(await page.isDisabled("#ground")).toBe(true);
      expect(await page.textContent("#ground-note")).toContain("grid");

      await choose("plan");
      expect(styleParam()).toBeNull(); // the default is not kept in the URL
      expect(samePixels(await canvasPixels(), plan)).toBe(true);
      const back = await renderInfo();
      expect(back.postProcessing).toBe(false);
      expect(back.composer).toBeNull(); // the composer and its targets are gone
      expect(back.composersDisposed).toBe(back.composersCreated);
      expect(await page.isEnabled("#ground")).toBe(true);
      expect(await page.isChecked("#ground"), "the switch is as it was before blueprint").toBe(true);
      expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);
    }),
    300_000,
  );

  it("changes nothing when the style in use is chosen again, and draws only the last of several quick choices", async () => {
    const plan = await open("view=sw&labels=0");
    const before = await viewChanges();
    await page.selectOption("#style", "plan");
    await nextFrames();
    expect(await viewChanges()).toBe(before);
    expect(samePixels(await canvasPixels(), plan)).toBe(true);

    const created = (await renderInfo()).composersCreated;
    // What a held arrow key does to a closed select: a change per press, before the viewer has drawn any.
    const shown = await page.evaluate(() => {
      const select = document.querySelector<HTMLSelectElement>("#style")!;
      const seen: string[] = [];
      for (const id of ["ifc", "sketch", "blueprint"]) {
        select.value = id;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        seen.push(select.value);
      }
      return seen;
    });
    expect(shown).toEqual(["ifc", "sketch", "blueprint"]);
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await page.inputValue("#style")).toBe("blueprint");
    const info = await renderInfo();
    expect(info.style).toBe("blueprint");
    expect(info.composersCreated - created, "the choices in between were not drawn").toBe(1);
    expect((await viewChanges()) - before).toBe(1);
  }, 240_000);

  it(
    "keeps the camera, storeys, revision and Diff, and a model change keeps the style",
    small(async () => {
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

      await choose("blueprint");
      expect(new URL(page.url()).searchParams.toString()).toBe(`${shown}&style=blueprint`);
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
      expect(await page.inputValue("#style")).toBe("blueprint");
      const info = await renderInfo();
      expect(info.style).toBe("blueprint");
      expect(info.postProcessing).toBe(true);
    }),
    300_000,
  );

  it(
    "fades the elements of a style chosen before Transparency was turned on",
    small(async () => {
      await open("view=sw&labels=0");
      await choose("ifc");
      const before = await viewChanges();
      await page.click("label:has(#xray)");
      await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
      const switched = await canvasPixels();
      expect(samePixels(switched, await picture("view=sw&labels=0&style=ifc&xray=1"))).toBe(true);
      expect(differingPixels(switched, await picture("view=sw&labels=0&style=ifc&xray=0"))).toBeGreaterThan(1000);
    }),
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
      const resized = await canvasPixels();
      // No stale margin: the corners are painted (the picture is opaque) and the picture is the new size.
      for (const [x, y] of [
        [0, 0],
        [resized.width - 1, 0],
        [0, resized.height - 1],
        [resized.width - 1, resized.height - 1],
      ] as const)
        expect(resized.data[(y * resized.width + x) * 4 + 3]).toBe(255);
      expect(resized.width).toBeLessThan(size.width);
    } finally {
      await page.setViewportSize(size);
    }
  }, 120_000);

  it("draws at the display's pixel ratio", async () => {
    await publishModels();
    await park();
    const dense = await newViewerPage(browser!, { width: 400, height: 300 }, 2);
    try {
      await loadViewer(COTTAGE, "view=sw&labels=0&style=blueprint", dense);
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

/** Where the viewer reports the current style's grid, in scene metres, or null when the style has none. */
const gridY = () => page.evaluate(() => window.__elmsteadGridY!());
/** The ground slab's level in metres, or null while it is hidden. */
const groundM = async () => {
  const g = await page.evaluate(() => window.__elmsteadGround!());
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

describe("the grids lie at the ground level", () => {
  // The IFC style's grid and the blueprint's both lie at the model's ground level, the level of the
  // IFC's ground slab, and not at the lowest point of what is shown (which moves with the storeys).
  it(
    "is the ground slab's level in the ifc and blueprint styles, whatever storeys are shown",
    small(async () => {
      await open("view=top&labels=0&style=ifc", LOW);
      expect(await gridY()).toBeCloseTo(-0.6, 9);
      expect(await groundM()).toBeCloseTo(-0.6, 9);
      await choose("blueprint");
      await page.waitForFunction(() => window.__elmsteadGridY?.() === -0.6, null, { timeout: 60_000 });
      await choose("plan");
      expect(await gridY(), "the plan has no grid").toBeNull();
      // Only the attic shown: its floor is far above the ground, and the ground stays where it was.
      await open("view=top&labels=0&style=ifc&ground=0&storeys=storey-attic", LOW);
      expect(await gridY()).toBeCloseTo(-0.6, 9);
      // A model with no ground level: the datum.
      await open("view=top&labels=0&style=ifc");
      expect(await gridY()).toBe(0);
    }),
    300_000,
  );

  it(
    "reads as lines on the ground, and is not drawn over the floors or from below",
    small(async () => {
      // The ground storey alone, from above: the ground is at the floor's level, so grid, ground and floor
      // slab are coplanar. The floor shows no grid line, the ground beside the house shows them.
      const r = await open("view=top&labels=0&snapshot=1&style=ifc&storeys=storey-ground");
      expect(spread(r, 0.16, 0.45, 0.17, 0.42), "floor: flat, no line over it").toBe(0);
      expect(spread(r, 0.0, 0.1, 0.0, 1.0), "beside the house: grid lines on the ground").toBeGreaterThan(3);
      // From below the ground, with no ground drawn, the grid is not seen: it is a surface seen from above.
      const below = await open("labels=0&snapshot=1&style=ifc&ground=0&camera=12,-1.5,3,4,0,-3");
      expect(spread(below, 0, 0.15, 0, 0.55), "from below the ground").toBe(0);
    }),
    300_000,
  );
});

describe("overlays over an effect", () => {
  // Labels are sprites drawn after the effect, so each lands on the canvas as it does in ifc style,
  // whatever the effect did to the building under it: not tinted, hatched or blurred. Compare the
  // strongly drawn label pixels (those that differ between the same picture with labels on and off) in
  // ifc style with the same pixels under blueprint. Edge pixels blend with a different background, so a
  // few differ; a tinted or blurred label would differ nearly everywhere.
  it("draws room and furnishing labels in blueprint as they are in ifc style", async () => {
    const base = "view=top&snapshot=1&ground=0&storeys=storey-ground";
    const on = `${base}&labels=1&furniture=1`;
    const ifcOn = await picture(`${on}&style=ifc`);
    const ifcOff = await picture(`${base}&labels=0&furniture=0&style=ifc`);
    const styled = await picture(`${on}&style=blueprint`);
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
  }, 300_000);
});

describe("the paper", () => {
  it(
    "is blue in blueprint, darker at the edges, with a drafting grid and none of the viewer's own",
    small(async () => {
      const r = await picture(`${SW}&furniture=0&style=blueprint`);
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
      expect(near(r, hex(BACKGROUND), 2), "the flat background is replaced by the paper").toBeLessThan(total * 0.02);
      expect(near(r, hex(PAPER.edge), 40), "the paper's edge colour is drawn").toBeGreaterThan(0);
      // The drafting grid: paper-only corner region has lines lighter than the paper between them.
      const grid = block(r, Math.floor(r.width * 0.75), Math.floor(r.height * 0.8), 60, 40).map(luma);
      expect(Math.max(...grid) - Math.min(...grid)).toBeGreaterThan(8);
    }),
    120_000,
  );

  it(
    "is warm grained paper in sketch, with ink outlines and no grid",
    small(async () => {
      const r = await picture(`${SW}&style=sketch`);
      const paper = block(r, r.width - 90, 12, 70, 70);
      const [reds, blues] = [0, 2].map((k) => paper.map((c) => c[k]!));
      expect(mean(reds!), "cream: light").toBeGreaterThan(215);
      expect(mean(reds!) - mean(blues!), "cream: warmer than grey").toBeGreaterThan(12);
      expect(new Set(paper.map((c) => c.join(","))).size, "grain, not a flat colour").toBeGreaterThan(20);
      const ink = inkFraction(r);
      expect(ink).toBeGreaterThan(0.005);
      expect(ink).toBeLessThan(0.25);
      // a drawing, not a tint of the ifc picture
      const ifc = await picture(`${SW}&style=ifc`);
      expect(differingPixels(r, ifc)).toBeGreaterThan(r.width * r.height * 0.5);
      expect(inkFraction(ifc)).toBeLessThan(ink);
    }),
    120_000,
  );
});
