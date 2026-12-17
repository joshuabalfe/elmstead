/**
 * Diff mode in the viewer: the toggles, the colours and outlines, the plan drawing and the changes
 * panel. Publishes the cottage with its rear extension and a second revision, the two-storey
 * fixture with a revision that changes both floors, and a revision whose base has JSON but no IFC.
 * The ghosts, transparency and hover tests are in viewer-diff-ghosts.test.ts; they share
 * tests/support/diff-mode-page.ts and run as separate CI jobs.
 */
import { describe, expect, it } from "vitest";
import {
  COTTAGE,
  NESTED,
  REV,
  TWO,
  addedFloor,
  changedFloor,
  chooseRevision,
  count,
  darkGreen,
  diffParam,
  drawn,
  greenish,
  model,
  open,
  page,
  picturesDuring,
  pixels,
  publish,
  same,
  viewChange,
  useDiffMode,
} from "./support/diff-mode-page.js";
import { addTo, furnishing, gutter, mm, pt, remove, replace, revise } from "../src/backend/model/index.js";

useDiffMode();

describe("Diff mode", () => {
  it("is shown disabled without a revision, and toggles with the switch and D", async () => {
    await open(`model=${COTTAGE}&view=se`);
    expect(await page.isVisible("#diff")).toBe(true);
    expect(await page.isDisabled("#diff")).toBe(true);
    const plain = await pixels();
    await page.keyboard.press("d");
    await page.waitForTimeout(400);
    expect(same(await pixels(), plain)).toBe(true);
    expect(diffParam()).toBeNull();

    await open(`${REV}&view=se`);
    expect(await page.isDisabled("#diff")).toBe(false);
    await viewChange(() => page.click("label:has(#diff)"));
    expect(diffParam()).toBe("1");
    expect(await page.isChecked("#diff")).toBe(true);
    expect(await page.evaluate(() => window.__elmsteadDiff?.added.length)).toBe(6);
    await viewChange(() => page.keyboard.press("d"));
    expect(diffParam()).toBeNull();
    expect(await page.evaluate(() => window.__elmsteadDiff)).toBeNull();
  }, 180_000);

  it("opens from a shared link, colours the changes and outlines them", async () => {
    await open(`${REV}&view=se&diff=1`);
    expect(count(await pixels(), greenish).n).toBeGreaterThan(2000);
    const outlines = await page.evaluate(() => window.__elmsteadOutlines!);
    expect(outlines.added).toBeGreaterThanOrEqual(4); // the lean-to's three walls and its slab
    expect(outlines.changed).toBeGreaterThanOrEqual(1); // the widened window
    expect(outlines.removed).toBeGreaterThanOrEqual(2); // the ghosts of the knocked-through wall and the kitchen window
  }, 120_000);

  it("restores the normal picture exactly when turned off", async () => {
    await open(`${REV}&view=se`);
    const plain = await pixels();
    expect(count(plain, greenish).n).toBe(0);
    await viewChange(() => page.click("label:has(#diff)"));
    await viewChange(() => page.click("label:has(#diff)"));
    expect(same(await pixels(), plain)).toBe(true);
  }, 120_000);

  it("stays on across revisions, is inactive on Existing, and keeps the camera", async () => {
    await open(`${REV}&view=sw`);
    await page.click('[data-view="top"]');
    await drawn();
    await viewChange(() => page.click("label:has(#diff)"));
    const diffTop = await pixels();
    await chooseRevision("");
    expect(await page.isVisible("#diff")).toBe(true);
    expect(await page.isDisabled("#diff")).toBe(true);
    expect(await page.isChecked("#diff")).toBe(false);
    expect(diffParam()).toBe("1");
    expect(count(await pixels(), greenish).n).toBe(0);
    await chooseRevision("rear-extension");
    expect(await page.isDisabled("#diff")).toBe(false);
    expect(await page.isChecked("#diff")).toBe(true);
    // The same top-view Diff picture: neither the camera nor the colours moved.
    expect(same(await pixels(), diffTop)).toBe(true);
  }, 180_000);

  it("leaves no colours on a kept revision once Diff is off", async () => {
    await open(`${REV}&view=se`);
    const fresh = await pixels();
    await viewChange(() => page.click("label:has(#diff)"));
    await viewChange(() => page.click("label:has(#diff)"));
    await chooseRevision("no-kitchen-window");
    await chooseRevision("rear-extension");
    expect(same(await pixels(), fresh)).toBe(true);
  }, 180_000);

  it("lands each toggle and switch in one picture", async () => {
    await open(`${REV}&view=se`);
    expect(await picturesDuring(() => viewChange(() => page.click("label:has(#diff)")))).toBe(2);
    expect(await picturesDuring(() => viewChange(() => page.click("label:has(#xray)")))).toBe(2);
    expect(await picturesDuring(() => chooseRevision("no-kitchen-window"))).toBe(2);
  }, 180_000);

  it("crossfades the Diff and Transparency toggles", async () => {
    await open(`${REV}&view=se`);
    for (const id of ["#diff", "#xray"]) {
      const { fades, changes } = await page.evaluate(() => ({
        fades: window.__elmsteadViewFades ?? 0,
        changes: window.__elmsteadViewChanges ?? 0,
      }));
      await page.click(`label:has(${id})`);
      // The previous picture is copied over the canvas, then fades as the new one is drawn.
      await page.waitForFunction((n: number) => (window.__elmsteadViewFades ?? 0) > n, fades, { timeout: 60_000 });
      await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, changes, {
        timeout: 60_000,
      });
      expect(await page.locator("[data-view-fade]").count()).toBe(0);
    }
  }, 180_000);

  it("replaces the picture in one frame with reduced motion", async () => {
    await open(`${REV}&view=se`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    try {
      const before = await page.evaluate(() => ({
        fades: window.__elmsteadViewFades ?? 0,
        changes: window.__elmsteadViewChanges ?? 0,
      }));
      await page.click("label:has(#xray)");
      await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before.changes, {
        timeout: 60_000,
      });
      expect(await page.evaluate(() => window.__elmsteadViewFades ?? 0)).toBe(before.fades);
    } finally {
      await page.emulateMedia({ reducedMotion: "no-preference" });
    }
  }, 120_000);
});

describe("Diff in the plan drawing", () => {
  it("colours the walls, new floor and symbols from above, and leaves floor that only changed room untinted", async () => {
    await open(`${REV}&view=top&storeys=storey-ground`);
    const plain = await pixels();
    await viewChange(() => page.click("label:has(#diff)"));
    const top = await pixels();
    expect(count(top, darkGreen).n).toBeGreaterThan(500); // the lean-to's wall pieces
    expect(count(top, addedFloor).n).toBeGreaterThan(3000); // its floor
    // The knocked-through room only changed which room its floor is in: no tint, just its outline.
    expect(count(top, changedFloor).n).toBeLessThan(100);
    // The demolished wall and the bricked-up window, in the removed fill, dashed red round them.
    expect(count(top, (r, g, b) => r > 235 && g > 185 && g < 220 && b > 180 && b < 215).n).toBeGreaterThan(150);
    expect(count(top, (r, g, b) => r > 170 && g < 80 && b < 90).n).toBeGreaterThan(30);
    await viewChange(() => page.click("label:has(#diff)"));
    expect(same(await pixels(), plain)).toBe(true);
  }, 120_000);
});

describe("Changes panel", () => {
  it("counts each category and hides it when unchecked", async () => {
    await open(`${REV}&view=se&diff=1`);
    const text = await page.textContent("#changes");
    expect(text).toContain("6 added");
    expect(text).toContain("7 changed");
    expect(text).toContain("3 removed");
    await viewChange(() => page.uncheck('#changes input[data-status="added"]'));
    expect(count(await pixels(), greenish).n).toBe(0);
    await viewChange(() => page.uncheck('#changes input[data-status="removed"]'));
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual([]);
    await viewChange(() => page.click("label:has(#diff)"));
    expect(await page.isHidden("#changes")).toBe(true);
  }, 180_000);

  it("lists only the shown storeys' changes, and hides the other storeys' ghosts", async () => {
    // Which storeys' changes the panel lists is changesState's, tested in changes.test.ts; this is that
    // the panel and the ghosts follow the real selection.
    await open(`model=${encodeURIComponent(`${TWO}@both-floors`)}&view=se&diff=1&storeys=storey-ground`);
    expect(await page.$$eval("#changes li button", (bs) => bs.map((b) => b.getAttribute("data-id")))).toEqual([
      "wall-shed",
    ]);
    // The removed wall is upstairs, hidden: its ghost draws nothing, so hiding the category changes nothing.
    const withGhost = await pixels();
    await viewChange(() => page.uncheck('#changes input[data-status="removed"]'));
    expect(same(await pixels(), withGhost)).toBe(true);
  }, 180_000);

  it("frames a clicked change", async () => {
    await open(`${REV}&view=se&diff=1`);
    const before = count(await pixels(), greenish).n;
    await viewChange(() => page.click('#changes li button[data-id="wall-lean-to-north"]'));
    expect(count(await pixels(), greenish).n).toBeGreaterThan(before * 2);
  }, 120_000);
});

describe("Diff of a nested revision", () => {
  it("compares it with Existing, so everything it and its parent change is coloured", async () => {
    await open(`model=${encodeURIComponent(`${NESTED}@extension@no-slab`)}&view=se&diff=1`);
    const diff = await page.evaluate(() => window.__elmsteadDiff);
    // The parent's lean-to is added against Existing; its slab, removed again by this revision, is not there.
    expect(diff?.added).toContain("wall-lean-to-north");
    expect(diff?.added).not.toContain("slab-lean-to");
    expect(count(await pixels(), greenish).n).toBeGreaterThan(0);
    expect(await page.getAttribute("label:has(#diff) .nav-switch-label", "title")).toContain("against Existing");
  }, 180_000);
});

describe("Diff of a stack of revisions", () => {
  it("fills what a lower layer adds, not only outlines it", async () => {
    // The lean-to is drawn from rear-extension, beneath the last revision, which only removes a window.
    const alone = `model=${COTTAGE}&revisions=no-kitchen-window&view=se&diff=1`;
    await open(alone);
    expect(count(await pixels(), greenish).n).toBe(0);
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&view=se&diff=1`);
    expect(await page.evaluate(() => window.__elmsteadDiff?.added)).toContain("wall-lean-to-north");
    // An outline alone is a few hundred pixels; the lean-to's walls and slab are filled green.
    expect(count(await pixels(), greenish).n).toBeGreaterThan(2000);
  }, 180_000);

  it("draws what the stack removed as whole ghosts, from a second copy of Existing", async () => {
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&view=se&diff=1`);
    const ghosts = await page.evaluate(() => window.__elmsteadGhosts);
    expect(ghosts).toEqual(expect.arrayContaining(["window-kitchen", "wall-living-kitchen"]));
  }, 120_000);
});

describe("Furniture and Diff", () => {
  it("leaves a hidden furnishing out of the outlines and ghosts", async () => {
    const cottage = await model("models/examples/example-cottage");
    const storey = cottage.storeys[0]!.id;
    await publish(
      "test-dm-furniture",
      revise(cottage, [addTo(storey, { furnishings: [furnishing("chair-gone", "chair", pt(mm(1500), mm(1500)))] })]),
    );
    await publish(
      "test-dm-furniture@rev",
      revise(cottage, [addTo(storey, { furnishings: [furnishing("chair-added", "chair", pt(mm(3000), mm(1500)))] })]),
    );
    await open(`model=${encodeURIComponent("test-dm-furniture@rev")}&view=se&diff=1`);
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual(["chair-gone"]);
    expect((await page.evaluate(() => window.__elmsteadOutlines!)).added).toBeGreaterThan(0);
    // Hidden furniture shows neither the added chair's outline nor the removed chair's ghost.
    await viewChange(() => page.click("label:has(#furniture)"));
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual([]);
    expect((await page.evaluate(() => window.__elmsteadOutlines!)).added).toBe(0);
    // Shown again, the Diff dressing comes back with it.
    await viewChange(() => page.click("label:has(#furniture)"));
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual(["chair-gone"]);
    expect((await page.evaluate(() => window.__elmsteadOutlines!)).added).toBeGreaterThan(0);
  }, 180_000);
});

describe("Rainwater goods and Diff", () => {
  it("shows an added, a changed and a removed element as changes, with the removed pipe as a ghost", async () => {
    const cottage = await model("models/examples/example-cottage");
    const atticStorey = cottage.storeys.find((s) => s.id === "storey-attic")!;
    const attic = atticStorey.id;
    const rear = atticStorey.gutters!.find((g) => g.id === "gutter-rear")!;
    await publish("test-dm-rain", cottage);
    await publish(
      "test-dm-rain@rev",
      revise(cottage, [
        addTo(attic, {
          gutters: [
            gutter("gutter-gable", pt(mm(0), mm(1000)), pt(mm(0), mm(5000)), {
              startBase: mm(-100),
              endBase: mm(-150),
              width: mm(120),
              depth: mm(100),
              thickness: mm(3),
            }),
          ],
        }),
        replace({ ...rear, depth: mm(120) }),
        remove("downpipe-front"),
      ]),
    );
    await open(`model=${encodeURIComponent("test-dm-rain@rev")}&view=se&diff=1`);
    expect(await page.evaluate(() => window.__elmsteadDiff)).toEqual({
      added: ["gutter-gable"],
      changed: ["gutter-rear"],
      removed: ["downpipe-front"],
    });
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual(["downpipe-front"]);
    const outlines = await page.evaluate(() => window.__elmsteadOutlines!);
    // The viewer exposes outline counts, not ids, and a count depends on how each shape meshes:
    // assert that each status has an outline, and leave the ids to the panel's list above.
    expect(outlines.added).toBeGreaterThan(0);
    expect(outlines.changed).toBeGreaterThan(0);
    expect(outlines.removed).toBeGreaterThan(0);
  }, 180_000);
});

describe("Window sills and Diff", () => {
  const yellowish = (r: number, g: number, b: number) => r > 190 && g > 170 && r - b > 60 && r - g < 60;

  it("draws a changed window's sill in the changed colour with the window", async () => {
    const bare = (m: Awaited<ReturnType<typeof model>>) => {
      for (const o of m.storeys.flatMap((s) => s.openings)) if (o.kind === "window") o.externalSill = false;
      for (const d of m.storeys.flatMap((s) => s.dormers ?? [])) d.window.externalSill = false;
      return m;
    };
    const extension = "models/examples/example-cottage/revisions/rear-extension.ts";
    // The same revision twice: once with every sill, once with none on either side of the diff.
    await publish("test-dm-sill", await model("models/examples/example-cottage"));
    await publish("test-dm-sill@rev", await model(extension));
    await publish("test-dm-nosill", bare(await model("models/examples/example-cottage")));
    await publish("test-dm-nosill@rev", bare(await model(extension)));
    await open(`model=${encodeURIComponent("test-dm-sill@rev")}&orient=project&camera=3.2,1.5,2.4,2,0.9,0&diff=1`);
    const withSill = count(await pixels(), yellowish).n;
    await open(`model=${encodeURIComponent("test-dm-nosill@rev")}&orient=project&camera=3.2,1.5,2.4,2,0.9,0&diff=1`);
    const without = count(await pixels(), yellowish).n;
    // The widened window's board is part of the changed window, so it is painted yellow too.
    expect(withSill).toBeGreaterThan(without + 100);
  }, 180_000);
});
