import type { Browser, BrowserContext, Page } from "playwright";

export interface Viewport {
  width: number;
  height: number;
}

/**
 * The page size viewer tests use unless they ask for another: software WebGL cost scales with the
 * pixels drawn per frame. A file that needs more passes its own size to `useViewer`, `useDiffMode`
 * or `newViewerPage`.
 */
export const VIEWPORT: Viewport = { width: 800, height: 600 };

/**
 * For a test that compares two pictures from the same renderer and only needs them equal or
 * different: a quarter of the pixels of the default, and an effect style's cost follows the pixels.
 * The style tests draw their snapshot at it (through `withViewport`); their page that follows the
 * pixel ratio uses its own, smaller size (DENSE in tests/viewer-styles.test.ts).
 */
export const SMALL_VIEWPORT: Viewport = { width: 400, height: 300 };

/**
 * For the files that compare the plan with the 3D picture. They look for defects as thin as a door
 * gap, so how small a thing the picture can show is what they test; at 800 × 600 one of their
 * negative controls stops seeing the defect.
 */
export const DETAILED_VIEWPORT: Viewport = { width: 1200, height: 900 };

/**
 * Turn antialiasing off in a page's viewer, and the renderer's idle heartbeat (see below). Software WebGL (SwiftShader) pays for every multisampled
 * pixel on the CPU, and these tests read state or compare two renders from the same renderer, so
 * edge smoothing buys nothing. The CLI's 3D PNGs are real output and never go through this.
 */
export async function withoutAntialiasing(target: Page | BrowserContext): Promise<void> {
  await target.addInitScript(() => {
    window.__elmsteadAntialias = false;
    // The renderer's optional heartbeat redraw (off by default) would hide a change it failed to notice
    // until the test happened to look after one. Stated here so it stays off: a change it misses stays missing.
    window.__elmsteadHeartbeatMs = Infinity;
    // Nor do the windows the engine opens after input and calls: they only add frames, so they can only
    // hide a change the renderer's fingerprint of the frame failed to see.
    window.__elmsteadDrawWindows = false;
  });
}

/**
 * A page for the viewer at `viewport` (800 × 600 unless a test asks for another size), 1:1 pixels
 * unless it asks for a denser display, no antialiasing.
 */
export async function newViewerPage(
  browser: Browser,
  viewport: Viewport = VIEWPORT,
  deviceScaleFactor = 1,
): Promise<Page> {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  await withoutAntialiasing(page);
  return page;
}
