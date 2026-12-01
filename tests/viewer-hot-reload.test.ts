/**
 * Rebuilt IFCs in the viewer: a save replaces only the changed model, keeps the camera and the
 * page, and refreshes the revision tree, JSON, Diff and ghosts. Uses the Diff-mode harness for the
 * cottage and its revisions.
 */
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Route } from "playwright";
import { describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { IFC_EVENT } from "../src/frontend/lib/ifc-event.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { addTo, mm, pt, revise, wall } from "../src/backend/model/index.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import {
  COTTAGE,
  REV,
  TWO,
  VIEWPORT,
  NESTED,
  drawn,
  model,
  baseUrl,
  open,
  outDir,
  page,
  picturesDuring,
  pixels,
  same,
  server,
  useDiffMode,
  viewChange,
} from "./support/diff-mode-page.js";

declare global {
  interface Window {
    __elmsteadReloads?: number;
    __reloadSentinel?: number;
    __elmsteadRoomLabels?: string[][];
    __elmsteadMeasurements?: {
      id: number;
      from: { x: number; y: number; z: number };
      to: { x: number; y: number; z: number };
      values: { straightMm: number; horizontalMm: number; verticalMm: number };
    }[];
  }
}

useDiffMode();

/** Write an IFC and its JSON as `build` does: both renamed into place, so a watcher sees a whole file. */
async function publishAtomic(name: string, building: BuildingModel, { ifc = true } = {}): Promise<void> {
  const json = join(outDir, `${name}.building.json`);
  writeFileSync(`${json}.tmp`, formatJson(building));
  renameSync(`${json}.tmp`, json);
  if (ifc) {
    const target = join(outDir, `${name}.ifc`);
    writeFileSync(`${target}.tmp`, await writeIfc(building, { fileName: `${name}.ifc` }));
    renameSync(`${target}.tmp`, target);
  }
}

const cottage = (): Promise<BuildingModel> => model("models/examples/example-cottage");
const reloads = (): Promise<number> => page.evaluate(() => window.__elmsteadReloads ?? 0);

async function settled(before: number): Promise<void> {
  await page.waitForFunction((n: number) => (window.__elmsteadReloads ?? 0) > n, before, { timeout: 60_000 });
  await drawn();
}

/** The original cottage, so each test starts from the model the harness published. */
async function resetCottage(): Promise<void> {
  await publishAtomic(COTTAGE, await cottage());
}

/** A visible ground-floor wall that changes the picture but is not in the revision. */
function extraWall(id: string): ReturnType<typeof wall> {
  return wall(id, pt(mm(0), mm(0)), pt(mm(0), mm(3000)), { thickness: mm(200), height: mm(3000) });
}

describe("rebuilt IFCs", () => {
  it("reloads the shown model in place, keeping the camera and the page", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan&camera=16,11,6,5.2,1.5,-4.2`);
    await page.click('[data-view="n"]');
    await drawn();
    const before = await pixels();
    await page.evaluate(() => (window.__reloadSentinel = 1));

    const beforeReloads = await reloads();
    await publishAtomic(COTTAGE, await cottage());
    await settled(beforeReloads);

    expect(await page.evaluate(() => window.__reloadSentinel)).toBe(1);
    expect(same(await pixels(), before)).toBe(true);
  }, 120_000);

  it("shows a changed rebuild without a blank frame", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=se&style=plan`);
    const before = await pixels();
    const base = await cottage();
    const changed = revise(base, [addTo(base.storeys[0]!.id, { walls: [extraWall("wall-hot-reload")] })]);

    const beforeReloads = await reloads();
    const pictures = await picturesDuring(async () => {
      await publishAtomic(COTTAGE, changed);
      await settled(beforeReloads);
    });

    expect(same(await pixels(), before)).toBe(false);
    expect(pictures).toBe(2);
  }, 120_000);

  it("re-reads the building JSON on a rebuild", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan`);
    const before = await page.evaluate(() => window.__elmsteadRoomLabels ?? []);
    const renamed = await cottage();
    renamed.storeys[0]!.rooms[0]!.name = "Reloaded room";

    const beforeReloads = await reloads();
    await publishAtomic(COTTAGE, renamed);
    await settled(beforeReloads);
    await page.waitForFunction(
      () => (window.__elmsteadRoomLabels ?? []).flat().join(" ").includes("Reloaded room"),
      null,
      { timeout: 60_000 },
    );

    const after = await page.evaluate(() => window.__elmsteadRoomLabels ?? []);
    expect(after).not.toEqual(before);
    expect(after.flat().join(" ")).toContain("Reloaded room");
  }, 120_000);

  it("clears measurements when the shown model is rebuilt", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan&measure=1`);
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.click(VIEWPORT.width / 2 + 100, VIEWPORT.height / 2);
    await page.waitForFunction(() => (window.__elmsteadMeasurements?.length ?? 0) === 1, null, { timeout: 10_000 });

    const beforeReloads = await reloads();
    await publishAtomic(COTTAGE, await cottage());
    await settled(beforeReloads);

    expect(await page.evaluate(() => window.__elmsteadMeasurements ?? [])).toHaveLength(0);
  }, 120_000);

  it("leaves the scene alone when another model is rebuilt", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan`);
    const before = await pixels();
    const beforeReloads = await reloads();
    const refreshed = page.waitForResponse((response) => new URL(response.url()).pathname === "/models.json");
    await publishAtomic(TWO, await model("tests/fixtures/two-storey"));
    await refreshed;
    await page.waitForTimeout(200);

    expect(await reloads()).toBe(beforeReloads);
    expect(same(await pixels(), before)).toBe(true);
  }, 120_000);

  it("adds a newly built revision to the tree without navigating", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan`);
    await page.evaluate(() => (window.__reloadSentinel = 1));
    await publishAtomic(
      `${COTTAGE}@hot-revision`,
      await model("models/examples/example-cottage/revisions/rear-extension.ts"),
    );

    await page.waitForFunction(
      (name: string) =>
        [...document.querySelectorAll<HTMLButtonElement>("button[data-revision]")].some(
          (button) => button.dataset.revision === name,
        ),
      "hot-revision",
      { timeout: 60_000 },
    );
    expect(
      await page
        .locator('button[data-state="existing"]')
        .evaluate((button) => button.closest("li.bp6-tree-node")?.classList.contains("bp6-tree-node-selected")),
    ).toBe(true);
    expect(await page.evaluate(() => window.__reloadSentinel)).toBe(1);
  }, 120_000);

  it("ends walk mode when the shown model is rebuilt", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan&walk=1`);
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#walk")?.checked === true, null, {
      timeout: 60_000,
    });

    const beforeReloads = await reloads();
    await publishAtomic(COTTAGE, await cottage());
    await settled(beforeReloads);

    expect(await page.isChecked("#walk")).toBe(false);
  }, 120_000);

  it("carries the shown storeys over a rebuild", async () => {
    const two = await model("tests/fixtures/two-storey");
    await publishAtomic(TWO, two);
    await open(`model=${TWO}&view=top&style=plan&storeys=storey-ground`);

    const beforeReloads = await reloads();
    await publishAtomic(TWO, two);
    await settled(beforeReloads);

    expect(new URL(page.url()).searchParams.get("storeys")).toBe("storey-ground");
    expect(await page.getAttribute("#storeys", "data-storey")).toBe("storey-ground");
  }, 120_000);

  it("redraws the Diff when its base is rebuilt", async () => {
    await resetCottage();
    await open(`${REV}&view=se&diff=1`);
    const before = await page.evaluate(() => window.__elmsteadGhosts ?? []);
    const base = await cottage();
    const changed = revise(base, [addTo(base.storeys[0]!.id, { walls: [extraWall("wall-hot-base")] })]);

    const beforeReloads = await reloads();
    await publishAtomic(COTTAGE, changed);
    await settled(beforeReloads);

    const after = await page.evaluate(() => window.__elmsteadGhosts ?? []);
    expect(after).not.toEqual(before);
    expect(after).toContain("wall-hot-base");
  }, 120_000);

  it("redraws a nested revision's Diff when its parent is rebuilt", async () => {
    const parentName = `${NESTED}@extension`;
    const parent = await model("models/examples/example-cottage/revisions/rear-extension.ts");
    await publishAtomic(parentName, parent);
    await open(`model=${encodeURIComponent(`${parentName}@no-slab`)}&view=se&diff=1`);
    expect(await page.evaluate(() => window.__elmsteadGhosts ?? [])).toEqual(["slab-lean-to"]);

    const changed = revise(parent, [addTo(parent.storeys[0]!.id, { walls: [extraWall("wall-hot-parent")] })]);
    const beforeReloads = await reloads();
    await publishAtomic(parentName, changed);
    await settled(beforeReloads);
    expect(await page.evaluate(() => window.__elmsteadGhosts ?? [])).toContain("wall-hot-parent");
    await publishAtomic(parentName, parent);
  }, 120_000);

  it("uses a rebuilt base when Diff is turned on later", async () => {
    await resetCottage();
    await open(`${REV}&view=se&diff=1`);
    await viewChange(() => page.click("label:has(#diff)"));
    expect(await page.evaluate(() => window.__elmsteadDiff ?? null)).toBeNull();

    const base = await cottage();
    const changed = revise(base, [addTo(base.storeys[0]!.id, { walls: [extraWall("wall-hot-late")] })]);
    const refreshed = page.waitForResponse((response) => new URL(response.url()).pathname === "/models.json");
    await publishAtomic(COTTAGE, changed);
    await refreshed;
    await page.waitForTimeout(300);

    await viewChange(() => page.click("label:has(#diff)"));
    expect(await page.evaluate(() => window.__elmsteadGhosts ?? [])).toContain("wall-hot-late");
  }, 120_000);

  it("reports an unreadable rebuild and recovers", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan`);
    const before = await pixels();
    const beforeReloads = await reloads();
    const target = join(outDir, `${COTTAGE}.ifc`);
    writeFileSync(`${target}.bad`, "not an ifc");
    renameSync(`${target}.bad`, target);

    await page.waitForFunction(
      () => document.querySelector("#status")?.textContent?.includes("could not reload") ?? false,
      null,
      { timeout: 60_000 },
    );
    expect(await reloads()).toBe(beforeReloads);
    expect(same(await pixels(), before)).toBe(false);

    await publishAtomic(COTTAGE, await cottage());
    await settled(beforeReloads);
    expect(await page.textContent("#status")).toContain(`${COTTAGE}.ifc`);
  }, 120_000);
});

describe("a rebuild announced during startup", () => {
  /**
   * Open the cottage, announcing its rebuild while the page is fetching its IFC, so the notice
   * reaches a viewer whose first load is still running. Every IFC request after the first is the
   * reload the notice causes: `later` answers it, by default after a second, so the reload is
   * certainly still running when a viewer that does not wait for it reports ready.
   */
  async function openAnnouncing(
    later: (route: Route) => Promise<void> = async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue();
    },
    query = "",
  ) {
    await resetCottage();
    const requests = { ifc: 0 };
    await page.route(`**/out/${COTTAGE}.ifc`, async (route) => {
      if (requests.ifc++ > 0) return later(route);
      server!.hot.send(IFC_EVENT, { name: COTTAGE });
      await route.continue();
    });
    try {
      await page.goto(`${baseUrl}?model=${COTTAGE}&view=top&style=plan${query}`);
      await page.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
      return requests;
    } finally {
      await page.unroute(`**/out/${COTTAGE}.ifc`);
    }
  }

  it("is carried out before the viewer reports ready", async () => {
    const requests = await openAnnouncing();
    // The IFC was fetched again, and that load has finished: the labels are drawn and the status
    // is the model's name, not `loading …`.
    expect(requests.ifc).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => window.__elmsteadRoomLabels?.length ?? 0)).toBeGreaterThan(0);
    expect(await page.textContent("#status")).toBe(`${COTTAGE}.ifc`);
  }, 120_000);

  it("applies ?walk=1 after that reload, so the reload does not end it", async () => {
    const requests = await openAnnouncing(undefined, "&walk=1");
    expect(requests.ifc).toBeGreaterThanOrEqual(2);
    // The reload that the notice caused has been drawn by now, and walk mode is still on.
    await page.waitForFunction(() => (window.__elmsteadReloads ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.isChecked("#walk")).toBe(true);
  }, 120_000);

  it("applies ?measure=1 after that reload too", async () => {
    await openAnnouncing(undefined, "&measure=1");
    await page.waitForFunction(() => (window.__elmsteadReloads ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.evaluate(() => document.body.classList.contains("measuring"))).toBe(true);
  }, 120_000);

  it("still reports ready when that reload fails", async () => {
    const requests = await openAnnouncing((route) => route.fulfill({ status: 200, body: "not an ifc" }));
    expect(requests.ifc).toBeGreaterThanOrEqual(2);
    expect(await page.evaluate(() => window.__elmsteadError)).toBeUndefined();
    expect(await page.textContent("#status")).toContain("could not reload");
  }, 120_000);

  it("leaves a rebuild after ready as a live reload that keeps the flag", async () => {
    await resetCottage();
    await open(`model=${COTTAGE}&view=top&style=plan`);
    const before = await reloads();
    await publishAtomic(COTTAGE, await cottage());
    // Ready is never taken back while the model is swapped in.
    await page.evaluate(() => {
      (window as unknown as { __readyDropped: boolean }).__readyDropped = false;
      const check = () => {
        if (!window.__elmsteadReady) (window as unknown as { __readyDropped: boolean }).__readyDropped = true;
        requestAnimationFrame(check);
      };
      check();
    });
    await settled(before);
    expect(await page.evaluate(() => (window as unknown as { __readyDropped: boolean }).__readyDropped)).toBe(false);
    expect(await page.evaluate(() => window.__elmsteadReady)).toBe(true);
  }, 120_000);

  it("reloads a model built after a start that found none", async () => {
    const late = "test-dm-late";
    await page.goto(`${baseUrl}?model=${late}&view=top&style=plan`);
    await page.waitForFunction(() => window.__elmsteadError, null, { timeout: 60_000 });
    const before = await reloads();
    await publishAtomic(late, await cottage());
    await settled(before);
    expect(await page.textContent("#status")).toContain(`${late}.ifc`);
  }, 120_000);
});
