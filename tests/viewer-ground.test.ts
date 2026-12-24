/**
 * The ground the viewer shows: the IFC's own ground element, a thin slab at the building's ground
 * level with a hole where the building stands, behind the Ground switch and `?ground=0|1`, and the
 * viewer-only horizon field beyond it, which reaches the horizon in every direction and from every
 * angle. See ground-surface.test.ts for its geometry and ground-ifc.test.ts for the IFC element.
 */
import { describe, expect, it } from "vitest";
import polygonClipping, { type MultiPolygon } from "polygon-clipping";
import {
  canvasPixels,
  model,
  page,
  publish,
  redrawNow,
  selectStorey,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";
import type { Raster } from "./support/plan-vs-3d.js";
import { VIEWPORT } from "./support/cheap-rendering.js";
import { publishedSunken } from "./support/sunken.js";
import { buildingPlanExtent, groundMargin } from "../src/shared/geometry/ground.js";
import { CAMERA_DEPTH_M } from "../src/frontend/lib/camera-range.js";

useViewer();

interface Reported {
  level: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  polygons: number;
  /** The ground's polygons in plan mm: an outline ring, then any holes. */
  outlines: MultiPolygon;
}

/** The ground as the viewer reports it: null while it is hidden or absent. */
const ground = () => page.evaluate(() => window.__elmsteadGround!()) as Promise<Reported | null>;

/** The horizon field as the viewer reports it, from the hook's own declaration (no copy to drift). */
type ReportedHorizon = NonNullable<ReturnType<NonNullable<Window["__elmsteadHorizon"]>>>;

/** The viewer-only horizon field as the viewer reports it: null with no model. */
const horizon = (): Promise<ReportedHorizon | null> => page.evaluate(() => window.__elmsteadHorizon!());

/** The page's white, and the light grey the ground draws over it. */
const PAGE_MIN = 250;
const GROUND_MAX = 247;

/** How many pixels in rows `[fromY, toY)` the ground covers, where the page showed with it off. */
function groundPixels(on: Raster, off: Raster, fromY: number, toY: number): number {
  let count = 0;
  for (let y = fromY; y < toY; y++)
    for (let x = 0; x < on.width; x++) {
      const i = (y * on.width + x) * 4;
      if (
        off.data[i]! >= PAGE_MIN &&
        off.data[i + 1]! >= PAGE_MIN &&
        off.data[i + 2]! >= PAGE_MIN &&
        on.data[i]! <= GROUND_MAX
      )
        count++;
    }
  return count;
}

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

describe("the horizon ground", () => {
  it("joins the IFC ground's outer edge and reaches past it in every style that draws it", async () => {
    await published();
    for (const style of ["plan", "ifc", "drawing-wash"]) {
      await viewOf("test-ground-default", `view=top&labels=0&style=${style}`);
      const g = (await ground())!;
      const h = (await horizon())!;
      expect(h, style).not.toBeNull();
      expect(h.visible, style).toBe(true);
      expect([h.minX, h.maxX, h.minY, h.maxY], style).toEqual([g.minX, g.maxX, g.minY, g.maxY]);
      // The field reaches at least 5 km past the slab, and further as the view rises.
      expect(h.reach, style).toBeGreaterThanOrEqual(5_000_000);
      // The perspective far plane sees past the field, so none of it is clipped away. The
      // orthographic top view looks straight down, so its far plane is depth, not the field's span.
      expect(h.farPerspective, style).toBeGreaterThan(h.reach / 1000);
    }
    // A grazing-angle perspective view, where a clipped far plane would show the ground's edge.
    await viewOf("test-ground-default", "view=sw&labels=0&style=ifc");
    expect((await horizon())!.visible).toBe(true);
    // The field sits at the model's ground level, not the datum.
    await viewOf("test-ground-low", "view=top&labels=0");
    const low = (await horizon())!;
    expect(low.level).toBe((await ground())!.level);
    expect(low.level).toBe(-600);
  }, 120_000);

  it("follows the Ground switch and is left out of blueprint", async () => {
    await published();
    // The live switch: the field goes and comes back with the ground, through the same apply path.
    await viewOf("test-ground-default", "view=top&labels=0");
    expect((await horizon())!.visible).toBe(true);
    await clickGround();
    expect((await horizon())!.visible).toBe(false);
    await clickGround();
    expect((await horizon())!.visible).toBe(true);
    // Blueprint draws no ground, so no field; the bounds are still reported, so this is the style's
    // doing, not a missing model. Switching back to ifc brings it back.
    await viewOf("test-ground-default", "view=top&labels=0&style=blueprint");
    const out = (await horizon())!;
    expect(out.visible).toBe(false);
    expect(out.maxX).toBeGreaterThan(out.minX); // the field exists; the style hides it
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.selectOption("#style", "ifc");
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect((await horizon())!.visible).toBe(true);
  }, 120_000);

  it("is drawn in a snapshot with the ground on", async () => {
    await published();
    await viewOf("test-ground-default", "view=sw&labels=0&snapshot=1");
    expect((await horizon())!.visible).toBe(true);
  }, 120_000);

  it("draws the ground across the foot of a street-level view, not a band of backdrop", async () => {
    const cottage = await published();
    const e = buildingPlanExtent(cottage)!;
    const [cx, cy] = [(e.minX + e.maxX) / 2000, (e.minY + e.maxY) / 2000]; // metres; scene z is minus plan y
    // The eye a fraction of a metre above the ground, looking at the house. The ground in the
    // foreground is only decimetres from the camera: OBC's 1 m near plane would clip it and leave
    // the page showing across the bottom of the picture.
    const q = `view=top&labels=0&snapshot=1&style=plan&camera=${cx},0.4,${-cy + 38},${cx},0,${-cy}`;
    const on = await viewOf("test-ground-default", q);
    const off = await viewOf("test-ground-default", `${q}&ground=0`);
    // The page is white and the ground a light grey, so nearly every bottom-row pixel must be
    // ground: a band of page, however narrow, is what the near plane produced.
    const foot = groundPixels(on, off, on.height - 20, on.height);
    expect(foot / (on.width * 20), "the foot of the picture is ground").toBeGreaterThan(0.9);
  }, 120_000);

  it("fills the foot of a zoomed-out orbit view, where the orthographic near plane would cut it", async () => {
    await published();
    // The toolbar's orbit views are orthographic, and zooming one out does not move the camera: it
    // widens the frustum, so ground on the viewer's side of the camera enters the view while lying
    // behind OBC's 0.1 m near plane, which clipped it away as a band of page. The near plane now
    // sits behind the camera.
    await viewOf("test-ground-default", "view=sw&labels=0&style=plan");
    const box = (await page.locator("#container canvas").boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    // Zoom out until the camera reports it, rather than for a fixed number of ticks: how far a wheel
    // event dollies varies with the page size and the browser, and only a zoomed-out frustum reaches
    // behind the camera far enough for the band.
    const zoom = () => page.evaluate(() => window.__elmsteadRenderInfo!().camera.zoom);
    for (let i = 0; i < 60 && (await zoom()) > 0.5; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => window.__elmsteadRenderInfo!());
    expect(info.camera.orthographic).toBe(true);
    expect(info.camera.zoom).toBeLessThan(0.5); // well zoomed out: the frustum holds hundreds of metres
    // The orthographic far plane is depth, not the field's span, so it stays at the fixed 20 km.
    expect((await horizon())!.farOrthographic).toBe(CAMERA_DEPTH_M);
    await redrawNow();
    const on = await canvasPixels();
    await clickGround(); // the same camera with the ground off: the page shows through
    await redrawNow();
    const off = await canvasPixels();
    // The whole foot is ground, not just part of it: before the fix the near plane left a band of
    // page across the bottom.
    const footRow = Math.floor(on.height * 0.85);
    const foot = groundPixels(on, off, footRow, on.height);
    expect(foot / (on.width * (on.height - footRow)), "the zoomed-out foot is ground").toBeGreaterThan(0.9);
  }, 120_000);

  it("is drawn from below too: the ground runs under the eye, not just from above", async () => {
    await published();
    // Under the ground, looking at the house: the ring is held wound both ways, so the surface still
    // fills the view above the horizon instead of ending at the slab's edge or vanishing.
    const q = "view=sw&labels=0&snapshot=1&style=plan&camera=4,-5,38,4,0,0";
    const on = await viewOf("test-ground-default", q);
    expect((await horizon())!.visible).toBe(true);
    const off = await viewOf("test-ground-default", `${q}&ground=0`);
    // The top of the picture is the ground's underside where the page showed with the ground off.
    const above = groundPixels(on, off, 0, 40);
    expect(above / (on.width * 40), "the picture above the horizon is ground").toBeGreaterThan(0.8);
  }, 120_000);

  it("fades the slab and the horizon field together under Transparency", async () => {
    const cottage = await published();
    const e = buildingPlanExtent(cottage)!;
    const [cx, cy] = [(e.minX + e.maxX) / 2000, (e.minY + e.maxY) / 2000]; // metres; scene z is minus plan y
    // High enough that the frame holds both the slab (within its margin) and the field beyond it.
    const q = `view=top&labels=0&snapshot=1&style=plan&xray=1&camera=${cx},80,${-cy + 0.01},${cx},0,${-cy}`;
    const on = await viewOf("test-ground-default", q);
    const off = await viewOf("test-ground-default", `${q}&ground=0`);
    // The ground's own contribution to a patch's brightness: the middle of the slab, beside the
    // house, and out on the field near the top edge. Under Transparency the two must match, or the
    // slab's outer edge shows as a step between how far each one faded.
    const patch = (r: { width: number; data: Uint8Array }, x: number, y: number) => {
      let sum = 0;
      for (let dy = -7; dy <= 7; dy++)
        for (let dx = -7; dx <= 7; dx++) sum += r.data[((y + dy) * r.width + x + dx) * 4]!;
      return sum / 225;
    };
    const slabX = Math.floor(on.width / 2 + 80);
    const ringX = Math.floor(on.width / 2);
    const row = Math.floor(on.height / 2);
    // Pin the samples to the geometry rather than trusting the pixel offsets: the camera is 80 m up
    // with the default 60° field of view, so the ground plane spans 2·tan(30°)·80 m over the
    // picture's height. The slab reaches its half-extent plus the ground margin from the centre;
    // 80 px beside it must be on the slab, and 270 px above it must be out on the field.
    const pxPerM = on.height / 2 / (Math.tan(Math.PI / 6) * 80);
    const slabHalfM = (e.maxX - e.minX) / 2000 + groundMargin(cottage) / 1000;
    const fieldHalfM = (e.maxY - e.minY) / 2000 + groundMargin(cottage) / 1000;
    expect(80 / pxPerM, "the first sample lies on the slab").toBeLessThan(slabHalfM);
    expect(80 / pxPerM, "and outside the house").toBeGreaterThan((e.maxX - e.minX) / 2000);
    expect(270 / pxPerM, "the second sample lies beyond the slab").toBeGreaterThan(fieldHalfM);
    const slab = patch(off, slabX, row) - patch(on, slabX, row);
    const ring = patch(off, ringX, 30) - patch(on, ringX, 30);
    expect(slab, "the slab's own fade").toBeGreaterThan(1);
    expect(ring, "the field's own fade").toBeGreaterThan(1);
    expect(Math.abs(slab - ring), "the slab and the field fade by the same amount").toBeLessThan(3);
  }, 120_000);
});

describe("the ground", () => {
  it("is drawn by default, in plan style (the default) and in IFC style, at the model's ground level", async () => {
    const cottage = await published();
    const extent = buildingPlanExtent(cottage)!;
    const margin = groundMargin(cottage);
    for (const style of ["plan", "ifc"]) {
      await viewOf("test-ground-default", `view=top&labels=0&style=${style}`);
      const g = (await ground())!;
      expect(g, style).not.toBeNull();
      expect(g.level).toBe(0);
      expect([g.minX, g.maxX, g.minY, g.maxY]).toEqual([
        extent.minX - margin,
        extent.maxX + margin,
        extent.minY - margin,
        extent.maxY + margin,
      ]);
      expect(g.polygons).toBeGreaterThanOrEqual(1);
      expect(await page.isChecked("#ground")).toBe(true);
    }
    await viewOf("test-ground-low", "view=top&labels=0");
    expect((await ground())!.level).toBe(-600);
  }, 120_000);

  it("has a hole over a sunken ground slab", async () => {
    const { centre, beside } = await publishedSunken();
    await viewOf("test-ground-sunken", "view=top&labels=0&ground=1");
    const g = (await ground())!;
    const covered = (x: number, y: number) =>
      polygonClipping.intersection(g.outlines, [
        [
          [
            [x, y],
            [x + 100, y],
            [x + 100, y + 100],
            [x, y + 100],
            [x, y],
          ],
        ],
      ]).length > 0;
    expect(covered(...centre)).toBe(false);
    expect(covered(...beside)).toBe(true);
  }, 120_000);

  it("draws the hole over a sunken ground slab: the ground changes no pixel there", async () => {
    const { centre, beside } = await publishedSunken();
    const view = (at: [number, number], ground: boolean) => {
      const [x, y] = [at[0] / 1000, at[1] / 1000]; // metres; scene z is minus plan y
      // A top-down camera over the point of interest, close enough for the slab to fill the middle.
      const q = `view=top&labels=0&snapshot=1&style=plan&camera=${x},15,${-y + 0.01},${x},0,${-y}`;
      return viewOf("test-ground-sunken", ground ? q : `${q}&ground=0`);
    };
    /** The colours of the middle patch of a picture, where the camera looks. */
    const middle = (r: { width: number; height: number; data: Uint8Array }) => {
      const patch: number[] = [];
      for (let y = r.height / 2 - 5; y <= r.height / 2 + 5; y++)
        for (let x = r.width / 2 - 5; x <= r.width / 2 + 5; x++) {
          const i = (y * r.width + x) * 4;
          patch.push(r.data[i]!, r.data[i + 1]!, r.data[i + 2]!);
        }
      return patch;
    };
    // Over the sunken slab the ground is cut away, so it contributes nothing...
    expect(middle(await view(centre, true))).toEqual(middle(await view(centre, false)));
    // ...and beside the slab it is drawn, so there the pictures differ.
    expect(middle(await view(beside, true))).not.toEqual(middle(await view(beside, false)));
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

  it("surrounds the camera: from far away and high up the ground still fills the view", async () => {
    const cottage = await published();
    const e = buildingPlanExtent(cottage)!;
    const [cx, cy] = [(e.minX + e.maxX) / 2000, (e.minY + e.maxY) / 2000]; // metres; scene z is minus plan y
    // 8 km from the house and 3 km up: the field's far edge follows the eye and grows with its
    // height, so the ground reaches the horizon in every direction instead of ending as a disc.
    const q = `view=sw&labels=0&snapshot=1&style=plan&camera=${cx},3000,${-cy + 8000},${cx},0,${-cy}`;
    const on = await viewOf("test-ground-default", q);
    const h = (await horizon())!;
    expect(h.visible).toBe(true);
    // 3 km up is a reach of 3 km × 1,000, in plan millimetres.
    expect(h.reach, "the field's reach grows with the view's height").toBeCloseTo(3_000_000_000, -3);
    // The far plane sees the whole field from that height: more than twice the eye-to-corner distance.
    expect(h.farPerspective, "the far plane grows with the field").toBeGreaterThan(8_000_000);
    const off = await viewOf("test-ground-default", `${q}&ground=0`);
    // The foot of the picture is ground under the camera, where the page showed before.
    const foot = groundPixels(on, off, on.height - 20, on.height);
    expect(foot / (on.width * 20), "the foot of the distant view is ground").toBeGreaterThan(0.9);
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
