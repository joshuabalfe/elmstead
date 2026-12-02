/**
 * How the viewer labels rooms and furnishings: each furnishing's text and height, the labels' own
 * switch, the storeys whose labels draw, and the camera-facing billboards. The rest of the
 * presentation is in viewer-presentation.test.ts. See plan-vs-3d.test.ts.
 */
import { describe, expect, it } from "vitest";
import { model, page, publish, useViewer, viewOf } from "./support/viewer-page.js";
import { furnishing, mm, pt } from "../src/backend/model/index.js";
import { furnishingLabel } from "../src/shared/geometry/furnishing.js";
import { roofedCottage } from "./support/roof.js";

useViewer();

/** What the viewer reports for one label: its text, its height in metres, whether it is drawn and what it is. */
interface LabelRow {
  id: string;
  lines: string[];
  y: number;
  drawn: boolean;
  /** A camera-facing sprite, not a plane lying in the ceiling. */
  sprite: boolean;
  /** Whether a wall or furniture in front can hide it. */
  depthTest: boolean;
}

/**
 * The rows a label hook reports. Every test here opens a model with labels, so an empty list is not
 * "no labels": it is a viewer that said ready with its labels not built, usually because the model
 * was being loaded again. Say that, with the viewer's state, instead of letting the caller's
 * `toHaveLength` or `every` fail on `[]`.
 */
async function labelRows(hook: string): Promise<LabelRow[]> {
  const { rows, ready, status } = await page.evaluate((name) => {
    const read = (window as unknown as Record<string, (() => unknown) | undefined>)[name];
    return {
      rows: (read ? read() : null) as LabelRow[] | null,
      ready: window.__elmsteadReady ?? false,
      status: document.querySelector("#status")?.textContent ?? null,
    };
  }, hook);
  if (!rows?.length)
    throw new Error(
      `${hook} returned no labels (ready: ${ready}, status: ${JSON.stringify(status)}): ` +
        "the viewer reported ready before its labels were built, or this model has none",
    );
  return rows;
}

describe("label hooks", () => {
  it("name the viewer's state when they report no labels", async () => {
    await page.evaluate(() => {
      (window as unknown as Record<string, () => unknown[]>).__elmsteadFurnishingLabels = () => [];
    });
    await expect(labelRows("__elmsteadFurnishingLabels")).rejects.toThrow(
      /__elmsteadFurnishingLabels returned no labels \(ready: .*, status: .*\)/,
    );
    await expect(labelRows("__elmsteadNoSuchHook")).rejects.toThrow(/returned no labels/);
  });
});

describe("furnishing labels", () => {
  /** What the viewer reports for each furnishing label: its text, its height in metres and whether it is drawn. */
  const labelsOf = () => labelRows("__elmsteadFurnishingLabels");
  const open = async (name: string, query: string) => {
    await viewOf(name, query);
    return labelsOf();
  };
  const sofa = furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)));
  const shelf = furnishing("shelf-a", "shelf", pt(mm(4000), mm(1000)), {
    name: "Wall shelf",
    elevationOffset: mm(900),
  });

  it("labels each furnishing above its top with the plan's text, and a raised one above its raised top", async () => {
    const cottage = structuredClone(await model("models/examples/example-cottage"));
    cottage.storeys[0]!.furnishings = [sofa, shelf];
    await publish("test-furnished-labels", cottage);
    const rows = await open("test-furnished-labels", "view=top&style=plan&labels=1");
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect([...byId.keys()].sort()).toEqual(["shelf-a", "sofa-a"]);
    for (const f of [sofa, shelf]) {
      const { title, size } = furnishingLabel(f);
      expect(byId.get(f.id)!.lines).toEqual([title, size]);
      expect(byId.get(f.id)!.drawn, f.id).toBe(true);
    }
    const elevation = cottage.storeys[0]!.elevation;
    // Just above the top, 10 mm: the sofa is 850 mm tall; the shelf is 1800 mm tall and raised 900 mm.
    expect(byId.get("sofa-a")!.y).toBeCloseTo((elevation + 850 + 10) / 1000, 3);
    expect(byId.get("shelf-a")!.y).toBeCloseTo((elevation + 900 + 1800 + 10) / 1000, 3);
  }, 120_000);

  it("draws none with ?furniture=0 or in a snapshot, unless a snapshot asks with ?furniture=1", async () => {
    for (const query of ["view=top&style=plan&furniture=0", "view=top&style=plan&snapshot=1"]) {
      const rows = await open("test-furnished-labels", query);
      expect(rows, query).toHaveLength(2);
      expect(
        rows.some((r) => r.drawn),
        query,
      ).toBe(false);
    }
    const asked = await open("test-furnished-labels", "view=top&style=plan&snapshot=1&furniture=1");
    expect(asked.every((r) => r.drawn)).toBe(true);
  }, 120_000);

  it("is not turned off by ?labels=0, which is for room labels", async () => {
    const rows = await open("test-furnished-labels", "view=top&style=plan&labels=0");
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.drawn)).toBe(true);
  }, 120_000);

  it("has its own switch, on by default, that changes only furniture labels", async () => {
    await open("test-furnished-labels", "view=top&style=plan");
    const on = (id: string) => page.locator(`#${id}`).isChecked();
    const drawn = async () => (await labelsOf()).every((r) => r.drawn);
    expect([await on("furniture-labels"), await on("labels"), await drawn()]).toEqual([true, true, true]);
    await page.click("label:has(#furniture-labels)");
    expect([await on("furniture-labels"), await on("labels")]).toEqual([false, true]);
    expect((await labelsOf()).some((r) => r.drawn)).toBe(false);
    await page.click("label:has(#furniture-labels)");
    expect(await drawn()).toBe(true);
    // Room labels off leaves furniture labels, and its own state, alone.
    await page.click("label:has(#labels)");
    expect([await on("furniture-labels"), await on("labels")]).toEqual([true, false]);
    expect(await drawn()).toBe(true);
  }, 120_000);

  it("hides furnishing labels with the furniture, without changing the label switch", async () => {
    const rows = await open("test-furnished-labels", "view=top&style=plan&furnishings=0");
    expect(rows).toHaveLength(2);
    expect(rows.some((r) => r.drawn)).toBe(false);
    expect(await page.isChecked("#furniture")).toBe(false);
    expect(await page.isChecked("#furniture-labels")).toBe(true);
    // The label switch is a child of the furniture switch, and has no effect while furniture is off.
    expect(await page.getAttribute("label:has(#furniture-labels)", "class")).toContain("nav-switch-child");
    expect(await page.isDisabled("#furniture-labels")).toBe(true);
    // Showing furniture again restores the labels the label switch asks for.
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click("label:has(#furniture)");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect((await labelsOf()).every((r) => r.drawn)).toBe(true);
    expect(await page.isChecked("#furniture-labels")).toBe(true);
    expect(await page.isDisabled("#furniture-labels")).toBe(false);
  }, 120_000);

  it("draws a lower storey's furnishing labels only while no shown storey lies above it", async () => {
    const two = structuredClone(await model("tests/fixtures/two-storey"));
    two.storeys.find((s) => s.id === "storey-ground")!.furnishings = [
      furnishing("table-ground", "table", pt(mm(2000), mm(2000))),
    ];
    two.storeys.find((s) => s.id === "storey-first")!.furnishings = [
      furnishing("chair-first", "chair", pt(mm(2000), mm(2000))),
    ];
    await publish("test-furnished-labels-two", two);
    const both = await open("test-furnished-labels-two", "view=top&style=plan&labels=1");
    const drawn = (rows: typeof both) => rows.filter((r) => r.drawn).map((r) => r.id);
    expect(drawn(both)).toEqual(["chair-first"]);
    const groundOnly = await open("test-furnished-labels-two", "view=top&style=plan&labels=1&storeys=storey-ground");
    expect(drawn(groundOnly)).toEqual(["table-ground"]);
  }, 120_000);
});

describe("label billboards", () => {
  const room = () => labelRows("__elmsteadRoomLabelObjects");
  const furniture = () => labelRows("__elmsteadFurnishingLabels");
  /** Whether each storey's flat dimension lines are drawn. */
  const dimensions = () =>
    page.evaluate(() =>
      (window as unknown as Record<string, () => { storey: string; drawn: boolean }[]>).__elmsteadDimensionOverlays!(),
    );
  const open = (name: string, query: string) => viewOf(name, query);

  const furnishedCottage = async (name: string) => {
    const cottage = structuredClone(await model("models/examples/example-cottage"));
    cottage.storeys[0]!.furnishings = [
      furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000))),
      furnishing("table-a", "table", pt(mm(2000), mm(4000))),
    ];
    await publish(name, cottage);
    return cottage;
  };

  it("draws room and furnishing labels as camera-facing sprites that nothing in front can hide", async () => {
    const cottage = await furnishedCottage("test-billboards");
    await open("test-billboards", "view=sw&style=plan&labels=1");
    const rooms = await room();
    const furnishings = await furniture();
    expect(rooms).toHaveLength(cottage.storeys[0]!.rooms.length);
    expect(furnishings).toHaveLength(2);
    for (const r of [...rooms, ...furnishings]) {
      expect(r.sprite, r.id).toBe(true);
      expect(r.depthTest, r.id).toBe(false);
      expect(r.drawn, r.id).toBe(true);
    }
    // The plan's dimension lines are not labels: they stay flat and drawn.
    expect((await dimensions()).every((d) => d.drawn)).toBe(true);
  }, 120_000);

  it("hides them on the Roof notch of a roofed model and shows them on the floor below it", async () => {
    const roofed = roofedCottage();
    roofed.storeys[0]!.furnishings = [furnishing("sofa-a", "sofa", pt(mm(2000), mm(2000)))];
    await publish("test-billboards-roof", roofed);
    await open("test-billboards-roof", "view=sw&style=plan&labels=1&roof=1");
    expect((await room()).length).toBeGreaterThan(0);
    expect((await room()).some((r) => r.drawn)).toBe(false);
    expect((await furniture()).some((r) => r.drawn)).toBe(false);
    // Only the text hides: the dimension lines are still the plan's, under the roof.
    expect((await dimensions()).every((d) => d.drawn)).toBe(true);
    await open("test-billboards-roof", "view=sw&style=plan&labels=1&roof=0");
    expect((await room()).every((r) => r.drawn)).toBe(true);
    expect((await furniture()).every((r) => r.drawn)).toBe(true);
  }, 120_000);

  it("leaves the labels of a model with no roof alone, whatever ?roof= says", async () => {
    await furnishedCottage("test-billboards-bare");
    await open("test-billboards-bare", "view=sw&style=plan&labels=1&roof=1");
    expect((await room()).every((r) => r.drawn)).toBe(true);
    expect((await furniture()).every((r) => r.drawn)).toBe(true);
  }, 120_000);

  it("hides them in first-person mode and draws them again when it ends", async () => {
    await furnishedCottage("test-billboards-walk");
    await open("test-billboards-walk", "view=top&style=plan&labels=1&walk=1");
    expect(await page.isChecked("#walk")).toBe(true);
    expect((await room()).some((r) => r.drawn)).toBe(false);
    expect((await furniture()).some((r) => r.drawn)).toBe(false);
    expect((await dimensions()).every((d) => d.drawn)).toBe(true);
    await page.click("label:has(#walk)");
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#walk")?.checked === false);
    // The switch clears first; the labels come back once the camera has been handed back, a moment later.
    await page.waitForFunction(
      () =>
        (window as unknown as Record<string, () => { drawn: boolean }[]>).__elmsteadRoomLabelObjects!().every(
          (r) => r.drawn,
        ),
      null,
      {
        timeout: 10_000,
      },
    );
    expect((await room()).every((r) => r.drawn)).toBe(true);
    expect((await furniture()).every((r) => r.drawn)).toBe(true);
  }, 120_000);
});
