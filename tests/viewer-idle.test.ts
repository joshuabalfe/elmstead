/**
 * The renderer draws only when the picture can have changed (src/frontend/scene/post.ts): it skips the
 * ticks in between, so a viewer at rest costs the GPU nothing. The risk of that is a picture that is
 * stale, a change nothing told the renderer about. These tests turn the renderer's once-a-second safety
 * redraw off (as every test page does), so a miss stays missing, and check each kind of change against
 * an oracle: draw a frame afresh from the scene and compare it with what the canvas was showing.
 * `staleness` in tests/support/viewer-page.ts is that oracle. The fingerprint itself is in
 * tests/frame-signature.test.ts.
 */
import { describe, expect, it } from "vitest";
import {
  canvasPixels,
  differingPixels,
  loadViewer,
  model,
  page,
  publish,
  staleness,
  useViewer,
} from "./support/viewer-page.js";
import { renderInfo } from "./support/style-page.js";
import { SMALL_VIEWPORT } from "./support/cheap-rendering.js";

useViewer(SMALL_VIEWPORT);

const COTTAGE = "test-idle-cottage";
/** A second model to switch to: the switch holds the renderer while the old picture dissolves. */
const OTHER = "test-idle-furnished";

/** Frames drawn so far. */
const drawn = async () => (await renderInfo()).framesDrawn;

/** Show another model, by the selector, and wait until it is loaded. */
const showModel = async (name: string) => {
  await page.selectOption("#model", name);
  await page.waitForFunction(
    (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
    name,
    { timeout: 60_000 },
  );
};

/** Put a toolbar switch on or off. */
const flip = (id: string) => page.click(`label:has(#${id})`);

/** Orbit with the left button over the canvas, away from the toolbar. */
async function drag() {
  const box = (await page.locator("#container canvas").boundingBox())!;
  const [x, y] = [box.x + box.width * 0.75, box.y + box.height * 0.5];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + i * 8, y + i * 3);
  await page.mouse.up();
}

async function zoom() {
  const box = (await page.locator("#container canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5);
  await page.mouse.wheel(0, -400);
}

describe("an idle viewer", () => {
  it("draws nothing while nothing changes", async () => {
    await publish(COTTAGE, await model("models/examples/example-cottage"));
    const other = structuredClone(await model("models/examples/example-cottage"));
    other.storeys = [other.storeys[0]!]; // a different building from the cottage: one storey
    await publish(OTHER, other);
    await loadViewer(COTTAGE, "view=sw&labels=1&roof=1&perf=1");
    expect(await staleness(), "the first picture is what the scene draws").toBe(0);
    const [before, info] = [await drawn(), await renderInfo()];
    await new Promise((resolve) => setTimeout(resolve, 2300)); // and one whole second of the ?perf=1 panel after the redraw above
    expect(await drawn(), "no frame drawn in 2.3 s").toBe(before);
    expect((await renderInfo()).framesSkipped, "ticks went by, and were skipped").toBeGreaterThan(
      info.framesSkipped + 20,
    );
    // ?perf=1 says the same: nothing drew in the last second, so the panel names no reason.
    const panel = (await page.textContent("#perf-panel"))!;
    expect(panel).toMatch(/drawn\s+0\.0 \/s/);
    expect(panel).toContain("(nothing drew)");
    expect((await renderInfo()).reasons.heartbeat, "the heartbeat is off in the tests").toBe(0);
  }, 120_000);

  // Each is a change the user can make. After it, with the safety redraw off, the canvas must already show
  // what the scene draws; `moves` says whether the change is one the picture shows, so a test that did
  // nothing cannot pass for one that kept the picture fresh.
  const changes: { name: string; make: () => Promise<unknown>; moves: boolean }[] = [
    { name: "orbiting the camera", make: drag, moves: true },
    { name: "zooming the camera", make: zoom, moves: true },
    { name: "hiding the room labels", make: () => flip("labels"), moves: true },
    { name: "showing the room labels again", make: () => flip("labels"), moves: true },
    { name: "hiding the ground", make: () => flip("ground"), moves: true },
    { name: "showing the ground again", make: () => flip("ground"), moves: true },
    { name: "turning on Transparency", make: () => flip("xray"), moves: true },
    { name: "turning off Transparency", make: () => flip("xray"), moves: true },
    { name: "choosing the ifc style", make: () => page.selectOption("#style", "ifc"), moves: true },
    { name: "choosing the blueprint style", make: () => page.selectOption("#style", "blueprint"), moves: true },
    { name: "resizing the window", make: () => page.setViewportSize({ width: 560, height: 420 }), moves: true },
    { name: "resizing it back", make: () => page.setViewportSize(SMALL_VIEWPORT), moves: true },
    { name: "showing another model", make: () => showModel(OTHER), moves: true },
    { name: "showing the first model again", make: () => showModel(COTTAGE), moves: true },
    { name: "choosing the plan style", make: () => page.selectOption("#style", "plan"), moves: true },
  ];

  it("has what each change did on the canvas when it goes quiet, whichever style draws it", async () => {
    let shown = await canvasPixels();
    for (const { name, make, moves } of changes) {
      await make();
      const stale = await staleness(); // waits for the renderer to go quiet, then draws a frame afresh
      expect(stale, `${name}: pixels that differ from a fresh frame`).toBe(0);
      const now = await canvasPixels();
      if (moves && now.width === shown.width)
        expect(differingPixels(now, shown), `${name}: the picture changed`).toBeGreaterThan(20);
      shown = now;
    }
  }, 300_000);

  it("draws a frame as the camera moves and the sharp one after it stops, with nothing else to prompt it", async () => {
    // `moving=0.5`: this page's ratio is 1, below the viewer's own limit while moving, so nothing would drop.
    await loadViewer(COTTAGE, "view=sw&labels=1&roof=1&style=blueprint&moving=0.5");
    await staleness();
    const before = await drawn();
    await zoom();
    await page.waitForFunction((n: number) => window.__elmsteadRenderInfo!().framesDrawn > n, before, {
      timeout: 30_000,
    });
    expect(await staleness(), "and when it has gone quiet, the picture is what the scene draws").toBe(0);
    const info = await renderInfo();
    const canvas = await page.evaluate(() => document.querySelector<HTMLCanvasElement>("#container canvas")!.width);
    // The effect drew a lower-resolution frame while the camera moved; with no heartbeat and no input,
    // only the renderer's own debt of a sharp frame can have put it back.
    expect(info.moving).toBe(false);
    expect(info.pixelRatio).toBe(1);
    expect(info.composer!.width).toBe(canvas);
  }, 120_000);

  it("shows the panel from the Show FPS switch, holds the rate it saw, and hides it again", async () => {
    const flag = () => new URL(page.url()).searchParams.get("perf");
    const panel = () => page.evaluate(() => document.querySelector("#perf-panel")?.textContent ?? "");
    await loadViewer(COTTAGE, "view=sw&labels=1");
    expect(await page.isVisible("#perf-panel"), "no panel unless asked").toBe(false);
    expect(await page.isChecked("#perf")).toBe(false);
    await flip("perf");
    expect(await page.isVisible("#perf-panel"), "the switch shows it").toBe(true);
    expect(await page.isChecked("#perf")).toBe(true);
    expect(flag(), "the switch keeps ?perf=1").toBe("1");
    // A viewer at rest draws nothing, so the first reading is idle.
    await page.waitForFunction(
      () => /fps\s+idle/.test(document.querySelector("#perf-panel")?.textContent ?? ""),
      null,
      {
        timeout: 5_000,
      },
    );
    await drag();
    await page.waitForFunction(
      () => !/fps\s+idle/.test(document.querySelector("#perf-panel")?.textContent ?? ""),
      null,
      {
        timeout: 4_000,
      },
    );
    expect(await panel(), "the rate just drawn").toMatch(/fps\s+\d+/);
    // The rate stays for two seconds after the last frame drawn, then reads idle again.
    await page.waitForFunction(
      () => /fps\s+idle/.test(document.querySelector("#perf-panel")?.textContent ?? ""),
      null,
      {
        timeout: 8_000,
      },
    );
    await flip("perf");
    expect(await page.isVisible("#perf-panel"), "the switch hides it").toBe(false);
    expect(flag(), "and drops the flag").toBeNull();
    // ?perf=1 opens with the panel, and the switch on.
    await loadViewer(COTTAGE, "view=sw&labels=1&perf=1");
    expect(await page.isVisible("#perf-panel")).toBe(true);
    expect(await page.isChecked("#perf")).toBe(true);
    await flip("perf");
    expect(await page.isVisible("#perf-panel"), "and off again").toBe(false);
  }, 120_000);

  // Last: it undoes the test pages' own settings, for this page, from here on. Every other test here runs
  // with the renderer's safety nets off, to catch a change it fails to see; this one runs with its
  // defaults, to catch a net that draws for nothing.
  it("draws nothing at rest with the renderer's defaults: not once a second, and not while the pointer moves", async () => {
    // Init scripts run in the order they were added: this one runs after the test page's own.
    await page.addInitScript(() => {
      delete window.__elmsteadHeartbeatMs;
      delete window.__elmsteadDrawWindows;
    });
    await loadViewer(COTTAGE, "view=sw&labels=1&roof=1&perf=1");
    expect(await page.evaluate(() => [window.__elmsteadHeartbeatMs, window.__elmsteadDrawWindows])).toEqual([
      undefined,
      undefined,
    ]);
    await staleness(); // quiet for a while
    const [box] = [(await page.locator("#container canvas").boundingBox())!];
    const [x, y] = [box.x + box.width * 0.75, box.y + box.height * 0.5];
    await page.mouse.move(x, y);
    await new Promise((resolve) => setTimeout(resolve, 800)); // past the window a press or wheel would open
    const [before, reasonsBefore] = [await drawn(), (await renderInfo()).reasons];
    await new Promise((resolve) => setTimeout(resolve, 3500)); // three would-be heartbeats
    expect(await drawn(), "no frame in 3.5 s").toBe(before);
    // A pointer drifting over the canvas changes nothing on it.
    for (let i = 0; i < 60; i++) {
      await page.mouse.move(x + 40 * Math.sin(i / 5), y + 20 * Math.cos(i / 5));
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await drawn(), "no frame while the pointer moved").toBe(before);
    const reasons = (await renderInfo()).reasons;
    expect([reasons.heartbeat - reasonsBefore.heartbeat, reasons.window - reasonsBefore.window]).toEqual([0, 0]);
  }, 120_000);
});
