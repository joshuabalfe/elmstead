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
 * For the files that compare the plan with the 3D picture. They look for defects as thin as a door
 * gap, so how small a thing the picture can show is what they test; at 800 × 600 one of their
 * negative controls stops seeing the defect.
 */
export const DETAILED_VIEWPORT: Viewport = { width: 1200, height: 900 };

/**
 * Turn antialiasing off in a page's viewer. Software WebGL (SwiftShader) pays for every multisampled
 * pixel on the CPU, and these tests read state or compare two renders from the same renderer, so
 * edge smoothing buys nothing. The CLI's 3D PNGs are real output and never go through this.
 */
export async function withoutAntialiasing(target: Page | BrowserContext): Promise<void> {
  await target.addInitScript(() => {
    (window as unknown as { __elmsteadAntialias: boolean }).__elmsteadAntialias = false;
  });
}

/** A page for the viewer: `viewport` wide (the default size unless a test asks otherwise), 1:1 pixels, no antialiasing. */
export async function newViewerPage(browser: Browser, viewport: Viewport = VIEWPORT): Promise<Page> {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await withoutAntialiasing(page);
  return page;
}
