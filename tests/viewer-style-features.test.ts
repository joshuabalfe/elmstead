/**
 * An effect style together with the rest of the viewer, in headless Chromium: a runtime switch with
 * Transparency on draws what a fresh load draws, and room and furnishing labels, constraint labels
 * and spans and a measurement stay crisp over an effect, as they are in ifc style (labels and
 * measurements are drawn after the effect, not into it). The selector, the switch itself and the
 * composer are in tests/viewer-styles.test.ts, the looks in viewer-style-{blueprint,sketch}.test.ts.
 * See src/frontend/scene/style.ts and post.ts.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import {
  canvasPixels,
  differingPixels,
  model,
  near,
  outDir,
  page,
  publish,
  samePixels,
  useViewer,
  withViewport,
} from "./support/viewer-page.js";
import { SMALL_VIEWPORT } from "./support/cheap-rendering.js";
import { choose, EFFECT_STYLES, openers, rgb, viewChanges } from "./support/style-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { C } from "../src/shared/render/style.js";
import type { StyleId } from "../src/frontend/lib/view-style.js";

useViewer();

const COTTAGE = "test-style-features-cottage";

let published: Promise<void> | undefined;
/** The cottage, published once for this file, with two measured constraints that the overlay test draws as red labels. */
const publishModels = () =>
  (published ??= (async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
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

const { open, picture } = openers(publishModels, COTTAGE);
const at = (r: Raster, i: number) => [r.data[i]!, r.data[i + 1]!, r.data[i + 2]!] as const;

describe("materials that Fragments makes later", () => {
  /** The page with a fresh load of `?style=`, as the start of a runtime switch. */
  const fresh = (style: string, extra: string) => open(`view=sw&labels=0&${style}&${extra}`);
  /** What a fresh load of `?style=` draws, to compare a runtime switch against. */
  const freshPicture = (style: string, extra: string) => picture(`view=sw&labels=0&${style}&${extra}`);
  const click = async (selector: string) => {
    const before = await viewChanges();
    await page.click(selector);
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
  };

  // Both tests compare pictures from one renderer, so they need only a quarter of the pixels.
  it(
    "draws a switch made with Transparency on as a fresh load of that style does",
    () =>
      withViewport(SMALL_VIEWPORT, async () => {
        // Each fresh load is read, then used as the start of the next switch, so four loads check
        // four switches: a switch to a style must draw what a fresh load of that style draws.
        const startOn = async (style: string) => {
          await fresh(`style=${style}`, "xray=1");
          return canvasPixels();
        };
        const switchTo = async (style: StyleId) => {
          await choose(style);
          return canvasPixels();
        };
        const plan = await startOn("plan");
        const planToIfc = await switchTo("ifc");
        const ifc = await startOn("ifc");
        expect(samePixels(planToIfc, ifc), "plan to ifc").toBe(true);
        expect(samePixels(await switchTo("plan"), plan), "ifc to plan").toBe(true);
        await startOn("plan");
        const planToBlueprint = await switchTo("blueprint");
        const blueprint = await startOn("blueprint");
        expect(samePixels(planToBlueprint, blueprint), "plan to blueprint").toBe(true);
        expect(samePixels(await switchTo("plan"), plan), "blueprint to plan").toBe(true);
      }),
    300_000,
  );

  it(
    "fades the elements of a style chosen before Transparency was turned on",
    () =>
      withViewport(SMALL_VIEWPORT, async () => {
        await open("view=sw&labels=0");
        await choose("ifc");
        await click("label:has(#xray)");
        const switched = await canvasPixels();
        expect(samePixels(switched, await freshPicture("style=ifc", "xray=1"))).toBe(true);
        expect(differingPixels(switched, await freshPicture("style=ifc", "xray=0"))).toBeGreaterThan(1000);
      }),
    300_000,
  );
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
    const ifcOn = await picture(`${on}&style=ifc`);
    const strong = labelPixels(ifcOn, await picture(`${off}&style=ifc`));
    const styled = await picture(`${on}&style=${id}`);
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

  // The ifc picture is the same for both effects, so it is measured once.
  const measuredPictures = new Map<string, Promise<Raster>>();
  const measured = (style: string) => {
    const done =
      measuredPictures.get(style) ??
      (async () => {
        await open(`view=sw&labels=0&measure=1&style=${style}`);
        await page.mouse.click(450, 300);
        await page.mouse.click(550, 300);
        await page.waitForFunction(() => window.__elmsteadMeasurements?.length === 1, null, { timeout: 30_000 });
        await page.mouse.move(5, 5); // off the picture, so no snap marker follows the pointer
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        return canvasPixels();
      })();
    measuredPictures.set(style, done);
    return done;
  };

  it.each(EFFECT_STYLES)(
    "draws a measurement in %s plainly over the picture",
    async (id) => {
      const teal = rgb(C.measure);
      const ifc = await measured("ifc");
      const styled = await measured(id);
      expect(near(ifc, teal, 12)).toBeGreaterThan(50);
      expect(near(styled, teal, 12)).toBeGreaterThanOrEqual(near(ifc, teal, 12) * 0.8);
    },
    300_000,
  );
});
