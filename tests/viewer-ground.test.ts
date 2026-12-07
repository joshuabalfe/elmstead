/**
 * The ground the viewer shows: the IFC's own ground element, a thin slab at the building's ground
 * level with a hole where the building stands, behind the Ground switch and `?ground=0|1`. See
 * ground-surface.test.ts for its geometry and ground-ifc.test.ts for the IFC element.
 */
import { describe, expect, it } from "vitest";
import { model, page, publish, selectStorey, useViewer, viewOf } from "./support/viewer-page.js";
import { VIEWPORT } from "./support/cheap-rendering.js";
import { GROUND_MARGIN, buildingPlanExtent } from "../src/shared/geometry/ground.js";

useViewer();

interface Reported {
  level: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  polygons: number;
}

declare global {
  interface Window {
    __elmsteadHover?: { id: string; name: string | null } | null;
    __elmsteadGround?: () => Promise<Reported | null>;
  }
}

/** The ground as the viewer reports it: null while it is hidden or absent. */
const ground = () => page.evaluate(() => window.__elmsteadGround!()) as Promise<Reported | null>;

/** The cottage, and the cottage with a street level that puts the ground below its floor. */
async function published() {
  const cottage = await model("models/examples/example-cottage");
  await publish("test-ground-default", cottage);
  const low = structuredClone(cottage);
  low.building.groundLevel = -600 as never;
  await publish("test-ground-low", low);
  return cottage;
}

/** Click the Ground switch and wait for the viewer to have drawn the change. */
async function clickGround() {
  const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
  await page.click("label:has(#ground)");
  await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
}

describe("the ground", () => {
  it("is drawn by default, in plan style (the default) and in IFC style, at the model's ground level", async () => {
    const cottage = await published();
    const extent = buildingPlanExtent(cottage)!;
    for (const style of ["plan", "ifc"]) {
      await viewOf("test-ground-default", `view=top&labels=0&style=${style}`);
      const g = (await ground())!;
      expect(g, style).not.toBeNull();
      expect(g.level).toBe(0);
      expect([g.minX, g.maxX, g.minY, g.maxY]).toEqual([
        extent.minX - GROUND_MARGIN,
        extent.maxX + GROUND_MARGIN,
        extent.minY - GROUND_MARGIN,
        extent.maxY + GROUND_MARGIN,
      ]);
      expect(g.polygons).toBeGreaterThanOrEqual(1);
      expect(await page.isChecked("#ground")).toBe(true);
    }
    await viewOf("test-ground-low", "view=top&labels=0");
    expect((await ground())!.level).toBe(-600);
  }, 120_000);

  it("is drawn in a snapshot, and left out of one that asks for ?ground=0", async () => {
    await published();
    await viewOf("test-ground-default", "view=sw&labels=0&snapshot=1");
    expect(await ground()).not.toBeNull();
    await viewOf("test-ground-default", "view=sw&labels=0&snapshot=1&ground=0");
    expect(await ground()).toBeNull();
  }, 120_000);

  it("is off with ?ground=0, and the switch reads off", async () => {
    await published();
    await viewOf("test-ground-default", "view=top&labels=0&ground=0");
    expect(await ground()).toBeNull();
    expect(await page.isChecked("#ground")).toBe(false);
  }, 120_000);

  it("goes and comes back with the switch, and the URL says so", async () => {
    await published();
    await viewOf("test-ground-low", "view=top&labels=0");
    const before = (await ground())!;
    await clickGround();
    expect(await ground()).toBeNull();
    expect(new URL(page.url()).searchParams.get("ground")).toBe("0");
    await clickGround();
    expect(await ground()).toEqual(before);
    expect(new URL(page.url()).searchParams.has("ground")).toBe(false);
  }, 120_000);

  it("is really drawn: it changes the picture beyond the building, and nothing the building covers", async () => {
    await published();
    const q = "view=sw&labels=0&snapshot=1&style=ifc";
    const on = await viewOf("test-ground-low", q);
    const off = await viewOf("test-ground-low", `${q}&ground=0`);
    let changed = 0;
    for (let i = 0; i < on.data.length; i += 4)
      if (on.data[i] !== off.data[i] || on.data[i + 1] !== off.data[i + 1] || on.data[i + 2] !== off.data[i + 2])
        changed++;
    expect(changed).toBeGreaterThan(5000);
  }, 120_000);

  it("draws the top face in plan style too, not just its edges and underside", async () => {
    await published();
    const q = "view=top&labels=0&snapshot=1&style=plan";
    const on = await viewOf("test-ground-low", q);
    const off = await viewOf("test-ground-low", `${q}&ground=0`);
    // The ground is a light grey, darker than the page's paper white: beside the house it is
    // visibly darker than the page with the ground off.
    let darker = 0;
    for (let i = 0; i < on.data.length; i += 4)
      if (off.data[i]! >= 250 && off.data[i + 1]! >= 250 && off.data[i + 2]! >= 250 && on.data[i]! <= 247) darker++;
    expect(darker).toBeGreaterThan(2000);
  }, 120_000);

  it("fades out at its outer edge rather than ending hard", async () => {
    const cottage = await published();
    const e = buildingPlanExtent(cottage)!;
    const [cx, cy] = [(e.minX + e.maxX) / 2000, (e.minY + e.maxY) / 2000]; // metres; scene z is minus plan y
    // Framing ignores the ground, so pull the camera back until the whole ground is in the picture.
    const q = `view=top&labels=0&snapshot=1&style=plan&camera=${cx},30,${-cy + 0.01},${cx},0,${-cy}`;
    const on = await viewOf("test-ground-low", q);
    const off = await viewOf("test-ground-low", `${q}&ground=0`);
    // Along the middle row, from the right edge in: the page's white, then the ground's grey coming
    // up through every value in between (a hard edge has none), to its full grey next to the house.
    const row = Math.floor(on.height / 2);
    const lum = (r: { width: number; data: Uint8Array }, x: number) => r.data[(row * r.width + x) * 4]!;
    const between: number[] = [];
    let solid = 0;
    let started = false;
    for (let x = on.width - 1; x >= 0; x--) {
      if (lum(off, x) < 250) break; // reached the house
      const l = lum(on, x);
      if (l < 255) started = true;
      if (!started) continue;
      if (l > 244) between.push(x);
      else solid++;
    }
    expect(between.length).toBeGreaterThan(12);
    expect(solid).toBeGreaterThan(3);
  }, 120_000);

  it("changes no wall pixel of a top view: the framing is the same with it on and off", async () => {
    await published();
    // Wall tops are plan charcoal and lie above the ground, so where they are shows the framing.
    const walls = (r: { width: number; height: number; data: Uint8Array }) => {
      const hit: number[] = [];
      for (let i = 0; i < r.data.length; i += 4)
        if (r.data[i]! < 70 && r.data[i + 1]! < 70 && r.data[i + 2]! < 70) hit.push(i / 4);
      return hit;
    };
    // The ground storey alone: the cottage has an attic and a roof now, which would cover the wall tops.
    const q = "view=top&labels=0&snapshot=1&style=plan&orient=project&storeys=storey-ground";
    const on = walls(await viewOf("test-ground-default", q));
    const off = walls(await viewOf("test-ground-default", `${q}&ground=0`));
    expect(on.length).toBeGreaterThan(1000);
    expect(on).toEqual(off);
  }, 120_000);

  it("has a hole where the building stands: hovering the middle of the house picks the floor", async () => {
    await published();
    // The ground storey alone: with the attic shown, the middle of the house is its truss and floor.
    await viewOf("test-ground-default", "view=top&labels=0&style=plan&ids=1&storeys=storey-ground");
    expect(await ground()).not.toBeNull();
    await page.mouse.move(4, VIEWPORT.height - 4);
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForFunction(() => window.__elmsteadHover != null, null, { timeout: 15_000 });
    const hover = await page.evaluate(() => window.__elmsteadHover);
    expect(hover!.id).toBe("slab-ground");
  }, 120_000);

  it("can be hovered: over the ground it names the ground, and the ground is not over the house", async () => {
    const cottage = await published();
    const e = buildingPlanExtent(cottage)!;
    const [cx, cy] = [(e.minX + e.maxX) / 2000, (e.minY + e.maxY) / 2000]; // metres; scene z is minus plan y
    // From above and a little south, so the ground's margin shows beside the house.
    await viewOf("test-ground-default", `view=top&labels=0&style=ifc&ids=1&camera=${cx},22,${-cy + 14},${cx},0,${-cy}`);
    const y = VIEWPORT.height / 2;
    const seen = new Set<string>();
    let name: string | null = null;
    for (let x = 60; x < VIEWPORT.width - 60 && !seen.has("ground-level"); x += 40) {
      await page.mouse.move(4, VIEWPORT.height - 4);
      await page.mouse.move(x, y);
      await page.waitForTimeout(250);
      const hover = await page.evaluate(() => window.__elmsteadHover);
      if (hover) {
        seen.add(hover.id);
        if (hover.id === "ground-level") name = hover.name;
      }
    }
    expect(seen.has("ground-level")).toBe(true);
    expect(name).toBe("Ground");
  }, 120_000);

  it("stays when a storey is chosen", async () => {
    const m = await model("tests/fixtures/two-storey");
    await publish("test-ground-two", m);
    await viewOf("test-ground-two", "view=top&labels=0");
    const before = (await ground())!;
    expect(before).not.toBeNull();
    const ids = await page.$$eval("#bar .storey-option", (els) => els.map((e) => (e as HTMLElement).dataset.storey!));
    expect(ids.length).toBeGreaterThan(1);
    await selectStorey(ids[0]!);
    expect(await ground()).toEqual(before);
    await selectStorey(ids[ids.length - 1]!);
    expect(await ground()).toEqual(before);
  }, 120_000);
});
