import type { BrowserContext, Page } from "playwright";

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
