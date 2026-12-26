/**
 * Diff mode's parts: an element whose footprint changed is drawn plain, with only its gained part in the
 * changed colour and its lost part as a ghost. The cottage's rear extension moves the bedroom/bathroom
 * wall 400 mm south. See viewer-diff-ghosts.test.ts for the removed elements' ghosts.
 */
import { describe, expect, it } from "vitest";
import { REV, open, page, useDiffMode, viewChange } from "./support/diff-mode-page.js";

useDiffMode();

describe("Parts in Diff mode", () => {
  it("draw a moved wall's gained and lost regions, and no other element's", async () => {
    await open(`${REV}&view=se&diff=1`);
    const parts = await page.evaluate(() => window.__elmsteadParts);
    // The wall moved off its old place: all of it is gained and all of it lost.
    expect(parts?.gained).toContain("wall-bedroom-bathroom");
    expect(parts?.lost).toContain("wall-bedroom-bathroom");
    // A widened window and a re-outlined room change in other ways, or lose nothing a part could show.
    expect(parts?.gained).not.toContain("window-living");
    expect(parts?.lost).not.toContain("window-living");
  }, 120_000);

  it("draw no lost part with the removed category hidden", async () => {
    await open(`${REV}&view=se&diff=1`);
    await viewChange(() => page.uncheck('#changes input[data-status="removed"]'));
    const parts = await page.evaluate(() => window.__elmsteadParts);
    expect(parts?.lost).toEqual([]);
    expect(parts?.gained).toContain("wall-bedroom-bathroom");
  }, 120_000);

  it("draw none with Diff off", async () => {
    await open(`${REV}&view=se`);
    expect(await page.evaluate(() => window.__elmsteadParts)).toEqual({ gained: [], lost: [] });
  }, 120_000);
});
