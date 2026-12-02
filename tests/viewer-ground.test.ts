/**
 * The ground mesh: a thin translucent slab at the building's ground level, behind the Ground switch
 * and `?ground=0|1`. It is a viewer-only object, so these tests also pin down that it stays out of
 * picking, framing and the storey choice. See ground-mesh.test.ts for its size.
 */
import { describe, expect, it } from "vitest";
import { model, page, publish, selectStorey, useViewer, viewOf } from "./support/viewer-page.js";
import { VIEWPORT } from "./support/cheap-rendering.js";
import { GROUND_GAP, GROUND_INNER_OPACITY, GROUND_MARGIN, GROUND_OPACITY } from "../src/frontend/lib/ground-mesh.js";
import { shownPlanExtent } from "../src/frontend/lib/framing.js";

useViewer();

interface Reported {
  level: number;
  top: number;
  innerOpacity: number;
  footprints: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  opacity: number;
}
const ground = () =>
  page.evaluate(() => (window.__elmsteadGround ? window.__elmsteadGround() : undefined)) as Promise<
    Reported | null | undefined
  >;

declare global {
  interface Window {
    __elmsteadHover?: { id: string; name: string | null } | null;
    __elmsteadGround?: () => Reported | null;
  }
}

/** The cottage, with a street level that sets the ground below the ground floor. */
async function published() {
  const cottage = await model("models/examples/example-cottage");
  await publish("test-ground-default", cottage);
  const low = structuredClone(cottage);
  low.building.groundLevel = -600 as never;
  await publish("test-ground-low", low);
  return { cottage, low };
}

describe("the ground mesh", () => {
  it("is drawn by default, in plan style (the default) and in IFC style, at the model's ground level", async () => {
    const { cottage } = await published();
    const extent = shownPlanExtent(cottage, () => true, true)!;
    for (const style of ["plan", "ifc"]) {
      await viewOf("test-ground-default", `view=top&labels=0&style=${style}`);
      const g = (await ground())!;
      expect(g, style).not.toBeNull();
      expect(g.level).toBe(0);
      expect(g.top).toBe(-GROUND_GAP);
      expect(g.opacity).toBe(GROUND_OPACITY);
      expect(g.opacity).toBeLessThan(1);
      expect(g.innerOpacity).toBe(GROUND_INNER_OPACITY);
      expect(g.innerOpacity).toBeLessThan(g.opacity);
      expect(g.footprints).toBe(1);
      expect([g.minX, g.maxX, g.minY, g.maxY]).toEqual([
        extent.minX - GROUND_MARGIN,
        extent.maxX + GROUND_MARGIN,
        extent.minY - GROUND_MARGIN,
        extent.maxY + GROUND_MARGIN,
      ]);
      expect(await page.isChecked("#ground")).toBe(true);
    }
    await viewOf("test-ground-low", "view=top&labels=0");
    expect((await ground())!.level).toBe(-600);
    expect((await ground())!.top).toBe(-600 - GROUND_GAP);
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
    await page.click("label:has(#ground)");
    expect(await ground()).toBeNull();
    expect(new URL(page.url()).searchParams.get("ground")).toBe("0");
    await page.click("label:has(#ground)");
    expect(await ground()).toEqual(before);
    expect(new URL(page.url()).searchParams.has("ground")).toBe(false);
  }, 120_000);

  it("changes no other pixel of a view's walls: the framing is the same with it on and off", async () => {
    await published();
    // Wall tops are plan charcoal and lie above the mesh, so where they are shows the framing.
    const walls = (r: { width: number; height: number; data: Uint8Array }) => {
      const hit: number[] = [];
      for (let i = 0; i < r.data.length; i += 4)
        if (r.data[i]! < 70 && r.data[i + 1]! < 70 && r.data[i + 2]! < 70) hit.push(i / 4);
      return hit;
    };
    const q = "view=top&labels=0&snapshot=1&style=plan&orient=project";
    const on = walls(await viewOf("test-ground-default", q));
    const off = walls(await viewOf("test-ground-default", `${q}&ground=0`));
    expect(on.length).toBeGreaterThan(1000);
    expect(on).toEqual(off);
  }, 120_000);

  it("is not picked: hovering the middle of the house picks the floor, not the mesh", async () => {
    await published();
    await viewOf("test-ground-default", "view=top&labels=0&style=plan&ids=1");
    expect(await ground()).not.toBeNull();
    await page.mouse.move(4, VIEWPORT.height - 4);
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.waitForFunction(() => window.__elmsteadHover != null, null, { timeout: 15_000 });
    const hover = await page.evaluate(() => window.__elmsteadHover);
    expect(hover!.id).not.toMatch(/ground-level/);
    expect(hover!.id).toBe("slab-ground");
  }, 120_000);

  it("stays where it is when a storey is chosen", async () => {
    const m = await model("tests/fixtures/two-storey");
    await publish("test-ground-two", m);
    await viewOf("test-ground-two", "view=top&labels=0");
    const before = (await ground())!;
    const ids = await page.$$eval("#bar .storey-option", (els) => els.map((e) => (e as HTMLElement).dataset.storey!));
    expect(ids.length).toBeGreaterThan(1);
    await selectStorey(ids[0]!);
    expect(await ground()).toEqual(before);
    await selectStorey(ids[ids.length - 1]!);
    expect(await ground()).toEqual(before);
  }, 120_000);
});
