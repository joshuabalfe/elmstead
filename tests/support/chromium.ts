/**
 * Headless Chromium for the browser test groups, with WebGL in software (swiftshader). Chromium
 * comes with npm install (@playwright/browser-chromium, pinned to playwright's version).
 */
import { chromium, type Browser } from "playwright";
import { UNIT_NO_BROWSER } from "../../vitest.config.js";

/** The error when a file that launches Chromium has no browser group (see UNIT_NO_BROWSER). */
export const UNGROUPED_BROWSER_FILE =
  "This file launches Chromium, so it cannot run in the unit project: add it to a browser-* group in vitest.config.ts (GROUPS) and a `- group:` line in the CI matrix";

/** Launch Chromium, or say why it is not there: a unit file, or an install that skipped scripts. */
export async function launchChromium(): Promise<Browser> {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH === UNIT_NO_BROWSER) throw new Error(UNGROUPED_BROWSER_FILE);
  try {
    return await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  } catch (e) {
    if (/Executable doesn't exist|playwright install/i.test(String(e)))
      throw new Error(
        "Chromium missing — it comes with npm install (@playwright/browser-chromium); if install scripts were skipped, run: npm rebuild @playwright/browser-chromium",
      );
    throw e;
  }
}
