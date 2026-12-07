/**
 * What the viewer style tests share beyond tests/support/viewer-page.ts: the Style selector's
 * helpers, and a way to open the viewer on a file's own models. Used by viewer-styles.test.ts and
 * viewer-style-features.test.ts, which are two files so that CI runs them as two groups.
 */
import type { Raster } from "./plan-vs-3d.js";
import type { StyleId } from "../../src/frontend/lib/view-style.js";
import { page, pictureOf, viewOf } from "./viewer-page.js";

/** The styles that draw through a post-processing effect (`src/frontend/scene/effects/`). */
export const EFFECT_STYLES = ["blueprint", "sketch"] as const;

/**
 * `open` loads the viewer on the shared page and reads it, for a test that goes on to use the page;
 * `picture` loads the same query once for the whole file, remembers it and parks the page, for a
 * picture that is only read. Both first call `publishModels` and default to the model `name`.
 */
export function openers(publishModels: () => Promise<void>, name: string) {
  return {
    open: async (query: string, model = name): Promise<Raster> => {
      await publishModels();
      return viewOf(model, query);
    },
    picture: async (query: string, model = name): Promise<Raster> => {
      await publishModels();
      return pictureOf(model, query);
    },
  };
}

export const renderInfo = () => page.evaluate(() => window.__elmsteadRenderInfo!());
export const viewChanges = () => page.evaluate(() => window.__elmsteadViewChanges ?? 0);

/** Choose a style in the toolbar's selector and wait until the viewer has applied and drawn it. */
export async function choose(id: StyleId) {
  const before = await viewChanges();
  await page.selectOption("#style", id);
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

/** A `#rrggbb` colour as [r, g, b]. */
export const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
