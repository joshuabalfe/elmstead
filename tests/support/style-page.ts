/**
 * What the viewer style tests share beyond tests/support/viewer-page.ts: the Style selector's
 * helpers, and a way to open the viewer on a file's own models. Used by viewer-styles.test.ts.
 */
import type { Page } from "playwright";
import type { Raster } from "./plan-vs-3d.js";
import type { StyleId } from "../../src/frontend/lib/view-style.js";
import { page, viewOf } from "./viewer-page.js";

/**
 * `open` loads the viewer on the shared page and reads it, for a test that goes on to use the page.
 * It first calls `publishModels` and defaults to the model `name`.
 */
export function openers(publishModels: () => Promise<void>, name: string) {
  return {
    open: async (query: string, model = name): Promise<Raster> => {
      await publishModels();
      return viewOf(model, query);
    },
  };
}

/** These read the shared page unless another is given. */
export const renderInfo = (target: Page = page) => target.evaluate(() => window.__elmsteadRenderInfo!());
export const viewChanges = (target: Page = page) => target.evaluate(() => window.__elmsteadViewChanges ?? 0);

/** How many times the viewer has kept the last frame over a change to dissolve it: counted as the change starts. */
export const viewFades = (target: Page = page) => target.evaluate(() => window.__elmsteadViewFades ?? 0);

/**
 * Choose a style in the toolbar's selector and wait until the viewer has applied and drawn it. A style
 * already in use is left alone (the viewer does nothing for it, so there would be no change to wait
 * for), which lets a step that needs a style say so without knowing which style the page was left in.
 */
export async function choose(id: StyleId, target: Page = page) {
  if ((await renderInfo(target)).style === id) return;
  const before = await viewChanges(target);
  await target.selectOption("#style", id);
  await target.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
  // An effect draws at a lower pixel ratio while the camera moves, and the sharp frame follows once it has
  // rested: wait for it, so the caller reads the picture the style draws at rest.
  await target.waitForFunction(
    () => window.__elmsteadRenderInfo!().pixelRatio === Math.min(window.devicePixelRatio, 2),
    null,
    { timeout: 60_000 },
  );
}
