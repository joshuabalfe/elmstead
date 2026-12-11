/**
 * The camera in the URL and the Orthographic switch: the viewer writes ?camera= and ?proj= once the
 * camera is still, a written URL reopens the same picture, and the switch converts a view between
 * the projections without changing how tall it is at the target.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { deg } from "../src/shared/schema/units.js";
import { loadViewer, model, page, publish, server, useViewer, VIEWPORT, withViewport } from "./support/viewer-page.js";

useViewer();

const COTTAGE = "test-camera-url-cottage";
const TWO = "test-camera-url-two";
const TURNED = "test-camera-url-turned";

beforeAll(async () => {
  await publish(COTTAGE, await model("models/examples/example-cottage"));
  await publish(TWO, await model("tests/fixtures/two-storey"));
  // A plan turned off the axes: its Top view is north-up, and that turn is a few millimetres of eye offset.
  const turned = await model("models/examples/example-cottage");
  turned.site = { ...turned.site, northAngle: deg(30) };
  await publish(TURNED, turned);
}, 60_000);

const BASE = "view=top&labels=0&style=plan";

type Camera = Awaited<ReturnType<typeof liveCamera>>;

const liveCamera = () => page.evaluate(() => window.__elmsteadRenderInfo!().camera);
const query = () => new URL(page.url()).searchParams;

/** Close to within `tol`, per number. */
const near = (a: number[], b: number[], tol: number) => a.every((n, i) => Math.abs(n - b[i]!) <= tol);

/** Wait until the URL's camera is the live one: written, orthographic or not as asked, and still. */
async function written(orthographic: boolean) {
  await page.waitForFunction(
    (ortho: boolean) => {
      const params = new URL(location.href).searchParams;
      const spec = params.get("camera");
      const live = window.__elmsteadRenderInfo!().camera;
      if (!spec || live.orthographic !== ortho || (params.get("proj") === "ortho") !== ortho) return false;
      const v = spec.split(",").map(Number);
      const close = (a: number[], b: number[]) => a.every((n, i) => Math.abs(n - b[i]!) <= 0.002);
      return close(v.slice(0, 3), live.position) && close(v.slice(3, 6), live.target);
    },
    orthographic,
    { timeout: 10_000 },
  );
}

/** Zoom the canvas in with the wheel, then wait for the URL to follow. */
async function wheelIn(orthographic: boolean) {
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  await page.mouse.wheel(0, -400);
  await written(orthographic);
}

/** The picture as the URL says it: the same query, opened afresh. */
async function reopen(name: string): Promise<Camera> {
  const params = query();
  params.delete("model");
  await loadViewer(name, params.toString());
  return liveCamera();
}

const sameCamera = (a: Camera, b: Camera) => {
  expect(b.orthographic).toBe(a.orthographic);
  expect(near(b.position, a.position, 0.002), `position ${b.position} vs ${a.position}`).toBe(true);
  expect(near(b.target, a.target, 0.002), `target ${b.target} vs ${a.target}`).toBe(true);
  expect(Math.abs(b.zoom / a.zoom - 1)).toBeLessThan(0.001);
  expect(Math.abs(b.viewHeight / a.viewHeight - 1)).toBeLessThan(0.002);
};

/** A unit vector from the target to the eye. */
const direction = (c: Camera) => {
  const d = c.position.map((n, i) => n - c.target[i]!);
  const length = Math.hypot(...d);
  return d.map((n) => n / length);
};

const orthographicOn = () => page.isChecked("#orthographic");
const clickOrthographic = () => page.click("label:has(#orthographic)");

describe("the camera in the URL", () => {
  it("leaves the URL as opened until the camera moves, then writes the camera and drops the view", async () => {
    await loadViewer(COTTAGE, BASE);
    await page.waitForTimeout(500);
    expect(query().has("camera")).toBe(false);
    expect(query().get("view")).toBe("top");

    await wheelIn(true);
    expect(query().has("view")).toBe(false);
    expect(query().get("proj")).toBe("ortho");
    const live = await liveCamera();
    const [px, py, pz, tx, ty, tz, zoom] = query().get("camera")!.split(",").map(Number);
    expect(near([px!, py!, pz!], live.position, 0.002)).toBe(true);
    expect(near([tx!, ty!, tz!], live.target, 0.002)).toBe(true);
    expect(Math.abs(zoom! / live.zoom - 1)).toBeLessThan(0.001);
    expect(query().get("style")).toBe("plan"); // the other parameters are not touched
    expect(page.url()).toMatch(/camera=-?[\d.]+(,-?[\d.e+]+){6}/); // commas as written, not %2C
    expect(page.url()).not.toContain("%2C");
  }, 120_000);

  it("reopens a written orthographic URL to the same camera", async () => {
    await loadViewer(COTTAGE, BASE);
    await wheelIn(true);
    const before = await liveCamera();
    sameCamera(before, await reopen(COTTAGE));
  }, 120_000);

  it("reopens a written perspective URL to the same camera, with six numbers", async () => {
    await loadViewer(COTTAGE, BASE);
    await clickOrthographic();
    await wheelIn(false);
    expect(query().has("proj")).toBe(false);
    expect(query().get("camera")!.split(",")).toHaveLength(6);
    const before = await liveCamera();
    expect(before.orthographic).toBe(false);
    sameCamera(before, await reopen(COTTAGE));
  }, 120_000);

  it("reopens a turned plan's Top view with the heading it had", async () => {
    await loadViewer(TURNED, BASE);
    await wheelIn(true);
    const before = await liveCamera();
    const heading = (c: Camera) =>
      (Math.atan2(c.position[0]! - c.target[0]!, c.position[2]! - c.target[2]!) * 180) / Math.PI;
    expect(Math.abs(heading(before))).toBeGreaterThan(20); // the turn is in the eye's offset
    const after = await reopen(TURNED);
    expect(Math.abs(heading(after) - heading(before))).toBeLessThan(0.5);
    expect(Math.abs(after.viewHeight / before.viewHeight - 1)).toBeLessThan(0.002);
  }, 120_000);

  it("reopens to the same height at the target after the window was resized", async () => {
    await loadViewer(COTTAGE, `${BASE}&view=sw`);
    // OBC rescales the orthographic frustum with the window's height, so a raw zoom would not carry over.
    await withViewport({ width: VIEWPORT.width, height: Math.round(VIEWPORT.height / 2) }, async () => {
      await page.waitForTimeout(400);
      await wheelIn(true);
      const before = await liveCamera();
      const after = await reopen(COTTAGE);
      expect(Math.abs(after.viewHeight / before.viewHeight - 1)).toBeLessThan(0.002);
      expect(near(after.target, before.target, 0.002)).toBe(true);
    });
  }, 120_000);

  it("still opens a six-number ?camera= as a perspective camera", async () => {
    await loadViewer(COTTAGE, `${BASE}&camera=16,11,6,5.2,1.5,-4.2`);
    const camera = await liveCamera();
    expect(camera.orthographic).toBe(false);
    expect(near(camera.position, [16, 11, 6], 0.002)).toBe(true);
    expect(near(camera.target, [5.2, 1.5, -4.2], 0.002)).toBe(true);
    expect(await orthographicOn()).toBe(false);
  }, 120_000);

  it("fails visibly on a truncated camera instead of reading the gap as zero", async () => {
    await expect(loadViewer(COTTAGE, `${BASE}&camera=1,2,3,,5,6`)).rejects.toThrow("six or seven numbers");
  }, 120_000);

  it("does not hand the URL's camera to another model after the one it named failed to open", async () => {
    const base = server!.resolvedUrls!.local[0]!;
    await page.goto(`${base}?model=test-camera-url-missing&${BASE}&camera=16,11,6,5.2,1.5,-4.2`);
    await page.waitForFunction(() => window.__elmsteadError, null, { timeout: 60_000 });

    await page.selectOption("#model", COTTAGE);
    await page.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      COTTAGE,
      { timeout: 60_000 },
    );
    await page.waitForTimeout(500);
    const opened = await liveCamera();
    expect(near(opened.position, [16, 11, 6], 0.01), `opened at ${opened.position}`).toBe(false);
    expect(opened.orthographic).toBe(true); // framed as a view, not as the perspective camera the URL asked for

    // The URL follows from here, and nothing of the missing model's camera is left in it.
    await wheelIn(true);
    expect(query().get("model")).toBe(COTTAGE);
    expect(query().get("camera")).not.toContain("16,11,6");
    expect(query().has("proj")).toBe(true);
  }, 120_000);

  it("drops ?proj= when there is no camera", async () => {
    await loadViewer(COTTAGE, `${BASE}&proj=ortho`);
    expect(query().has("proj")).toBe(false);
    expect(query().get("view")).toBe("top");
  }, 120_000);

  it("writes nothing in snapshot mode", async () => {
    // The snapshot's URL is a recipe: a projection with no camera is left in it too.
    await loadViewer(COTTAGE, `${BASE}&snapshot=1&proj=ortho`);
    await page.evaluate(() => window.__elmsteadChooseView!("sw"));
    await page.waitForTimeout(600);
    expect(query().has("camera")).toBe(false);
    expect(query().get("proj")).toBe("ortho");
  }, 120_000);

  it("replaces the view with the camera a snap gives", async () => {
    await loadViewer(COTTAGE, `${BASE}&view=sw`);
    await page.click('[data-view="w"]');
    await written(true);
    expect(query().has("view")).toBe(false);
  }, 120_000);

  it("frames another model afresh instead of taking the last model's camera", async () => {
    await loadViewer(TWO, BASE);
    await page.waitForTimeout(300);
    const framed = await liveCamera();

    await loadViewer(COTTAGE, BASE);
    await wheelIn(true);
    const fromCottage = query().get("camera");
    await page.selectOption("#model", TWO);
    await page.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      TWO,
      { timeout: 60_000 },
    );
    await page.waitForTimeout(500);
    const after = await liveCamera();
    expect(near(after.target, framed.target, 0.05), `target ${after.target} vs ${framed.target}`).toBe(true);
    expect(Math.abs(after.viewHeight / framed.viewHeight - 1)).toBeLessThan(0.02);
    await written(true);
    expect(query().get("model")).toBe(TWO);
    expect(query().get("camera")).not.toBe(fromCottage);
  }, 180_000);

  it("does not write while first-person mode is on, and writes again after it", async () => {
    await loadViewer(COTTAGE, `${BASE}&walk=1`);
    await page.waitForTimeout(600);
    expect(query().has("camera")).toBe(false);
    await page.click("label:has(#walk)");
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>("#walk")?.checked === false);
    await written(false);
  }, 120_000);
});

describe("the Orthographic switch", () => {
  it("reads On in an orthographic view and Off in first-person mode, where it is disabled", async () => {
    await loadViewer(COTTAGE, BASE);
    expect(await orthographicOn()).toBe(true);
    expect(await page.isDisabled("#orthographic")).toBe(false);

    await loadViewer(COTTAGE, `${BASE}&walk=1`);
    expect(await orthographicOn()).toBe(false);
    expect(await page.isDisabled("#orthographic")).toBe(true);
  }, 120_000);

  it("converts to perspective keeping direction, target and the height at the target", async () => {
    await loadViewer(COTTAGE, `${BASE}&view=sw`);
    const ortho = await liveCamera();
    expect(ortho.orthographic).toBe(true);

    await clickOrthographic();
    await page.waitForFunction(() => !window.__elmsteadRenderInfo!().camera.orthographic);
    const persp = await liveCamera();
    expect(await orthographicOn()).toBe(false);
    expect(near(persp.target, ortho.target, 0.001)).toBe(true);
    expect(near(direction(persp), direction(ortho), 0.001)).toBe(true);
    expect(Math.abs(persp.viewHeight / ortho.viewHeight - 1)).toBeLessThan(0.002);
    await written(false);
  }, 120_000);

  it("converts back to the orthographic camera it left", async () => {
    await loadViewer(COTTAGE, `${BASE}&view=sw`);
    await wheelIn(true); // a zoom the default framing does not have
    const before = await liveCamera();

    await clickOrthographic();
    await page.waitForFunction(() => !window.__elmsteadRenderInfo!().camera.orthographic);
    await clickOrthographic();
    await page.waitForFunction(() => window.__elmsteadRenderInfo!().camera.orthographic);
    const after = await liveCamera();
    expect(Math.abs(after.zoom / before.zoom - 1)).toBeLessThan(0.002);
    expect(Math.abs(after.viewHeight / before.viewHeight - 1)).toBeLessThan(0.002);
    expect(near(after.target, before.target, 0.001)).toBe(true);
    expect(near(direction(after), direction(before), 0.001)).toBe(true);
    await written(true);
    expect(query().get("proj")).toBe("ortho");
  }, 120_000);

  it("settles on the second click when it is double-clicked", async () => {
    await loadViewer(COTTAGE, `${BASE}&view=sw`);
    const before = await liveCamera();
    await page.dblclick("label:has(#orthographic)");
    await page.waitForFunction(() => window.__elmsteadRenderInfo!().camera.orthographic);
    await page.waitForTimeout(500);
    const after = await liveCamera();
    expect(await orthographicOn()).toBe(true);
    expect(Math.abs(after.zoom / before.zoom - 1)).toBeLessThan(0.002);
    expect(near(after.target, before.target, 0.001)).toBe(true);
    expect(near(direction(after), direction(before), 0.001)).toBe(true);
  }, 120_000);

  it("is followed by a camera snap, which chooses its own projection", async () => {
    await loadViewer(COTTAGE, BASE);
    await clickOrthographic();
    await page.waitForFunction(() => !window.__elmsteadRenderInfo!().camera.orthographic);
    expect(await orthographicOn()).toBe(false);

    await page.click('[data-view="w"]');
    await page.waitForFunction(() => window.__elmsteadRenderInfo!().camera.orthographic);
    expect(await orthographicOn()).toBe(true);
  }, 120_000);
});
