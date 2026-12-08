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
/** The cottage with a street level 600 mm below its floor, so the ground and the lowest point of anything differ. */
const LOW = "test-style-features-low";

let published: Promise<void> | undefined;
/** The cottage, published once for this file, with two measured constraints that the overlay test draws as red labels. */
const publishModels = () =>
  (published ??= (async () => {
    const cottage = await model("models/examples/example-cottage");
    await publish(COTTAGE, cottage);
    const low = structuredClone(cottage);
    low.building.groundLevel = -600 as never;
    await publish(LOW, low);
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

/** Where the viewer reports the current style's grid, in scene metres, or null when the style has none. */
const gridY = () => page.evaluate(() => window.__elmsteadGridY!());
/** The ground slab's level in metres, or null while it is hidden. */
const groundM = async () => {
  const g = await page.evaluate(() => window.__elmsteadGround!());
  return g ? g.level / 1000 : null;
};
const lumaOf = (r: Raster, x: number, y: number) => r.data[(y * r.width + x) * 4]!;
/** How much the red channel varies over a box given as fractions of the picture. */
const spread = (r: Raster, x0: number, x1: number, y0: number, y1: number) => {
  let lo = 255;
  let hi = 0;
  for (let y = Math.floor(y0 * r.height); y < y1 * r.height; y++)
    for (let x = Math.floor(x0 * r.width); x < x1 * r.width; x++) {
      lo = Math.min(lo, lumaOf(r, x, y));
      hi = Math.max(hi, lumaOf(r, x, y));
    }
  return hi - lo;
};

describe("the grids lie at the ground level", () => {
  // The IFC style's grid and the blueprint's both lie at the model's ground level, the level of the
  // IFC's ground slab, and not at the lowest point of what is shown (which moves with the storeys).
  it(
    "is the ground slab's level in the ifc and blueprint styles, with the ground on or off and whatever storeys are shown",
    () =>
      withViewport(SMALL_VIEWPORT, async () => {
        await open("view=top&labels=0&style=ifc", LOW);
        expect(await gridY()).toBeCloseTo(-0.6, 9);
        expect(await groundM()).toBeCloseTo(-0.6, 9);
        await choose("blueprint");
        await page.waitForFunction(() => window.__elmsteadGridY?.() === -0.6, null, { timeout: 60_000 });
        await choose("sketch");
        expect(await gridY(), "the sketch has no grid").toBeNull();
        await choose("plan");
        expect(await gridY(), "the plan has no grid").toBeNull();
        // Only the attic shown: its floor is far above the ground, and the ground stays where it was.
        await open("view=top&labels=0&style=ifc&ground=0&storeys=storey-attic", LOW);
        expect(await gridY()).toBeCloseTo(-0.6, 9);
        await choose("blueprint");
        await page.waitForFunction(() => window.__elmsteadGridY?.() === -0.6, null, { timeout: 60_000 });
        // A model with no ground level: the datum.
        await open("view=top&labels=0&style=ifc");
        expect(await gridY()).toBe(0);
        expect(await groundM()).toBe(0);
      }),
    300_000,
  );

  it(
    "reads as lines on the ground, and is not drawn over the floors inside or fighting the floor's top face",
    () =>
      withViewport(SMALL_VIEWPORT, async () => {
        // The ground storey alone, from above: the ground is at the floor's level, so grid, ground and floor
        // slab are coplanar. The floor shows no grid line, the ground beside the house shows them.
        const q = "view=top&labels=0&snapshot=1&style=ifc&storeys=storey-ground";
        for (const ground of ["", "&ground=0"]) {
          const r = await open(q + ground);
          expect(spread(r, 0.16, 0.45, 0.17, 0.42), `floor${ground}: flat, no line over it`).toBe(0);
          expect(spread(r, 0.0, 0.1, 0.0, 1.0), `beside the house${ground}: grid lines on the ground`).toBeGreaterThan(
            3,
          );
        }
        // From below the ground, with no ground drawn, the grid is not seen: it is a surface seen from above.
        const below = await open("labels=0&snapshot=1&style=ifc&ground=0&camera=12,-1.5,3,4,0,-3");
        expect(spread(below, 0, 0.15, 0, 0.55), "from below the ground").toBe(0);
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
