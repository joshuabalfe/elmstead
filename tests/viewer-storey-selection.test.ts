/**
 * The viewer's floor picker and the storeys URL parameter: an unknown storey id, hidden storeys'
 * geometry, choosing a floor, the slider's notches and
 * a change retargeted or swept while it runs. Its label and camera neighbours are in
 * viewer-storey-labels.test.ts and viewer-camera-controls.test.ts. See plan-vs-3d.test.ts.
 */
import { describe, expect, it } from "vitest";
import {
  canvasPixels,
  differingPixels,
  model,
  page,
  publish,
  samePixels,
  selectStorey,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";

useViewer();

describe("storey selection", () => {
  it("notes an unknown storey id in the status line and shows everything", async () => {
    const m = await model("models/examples/example-cottage");
    await publish("test-unknown-storey", m);
    await viewOf("test-unknown-storey", "view=top&snapshot=1&labels=0&style=plan&storeys=storey-nope");
    expect(await page.textContent("#status")).toContain('no storey "storey-nope"');
  }, 120_000);

  it("draws a dormer's walls and window on the attic storey, with its roof hidden until the Roof notch", async () => {
    const m = await model("models/examples/example-cottage");
    await publish("test-attic-dormers", m);
    const none = structuredClone(m);
    none.storeys.find((s) => s.id === "storey-attic")!.dormers = [];
    await publish("test-attic-dormers-none", none);
    const q = "view=top&labels=0&snapshot=1&style=plan&storeys=storey-attic";
    expect(samePixels(await viewOf("test-attic-dormers", q), await viewOf("test-attic-dormers-none", q))).toBe(false);
  }, 120_000);

  it("hides a storey's geometry, not just its drawings", async () => {
    // This identity is about storey geometry, so compare a stair-less copy: a stair's parts are
    // aggregated under an IfcStair and fragments does not hide them per-item with their storey, so
    // stair visibility across storeys is a separate follow-up. Hide the top storey (the attic)
    // above every other storey, and compare with a model that never had it.
    const m = structuredClone(await model("models/elmstead"));
    for (const s of m.storeys) s.stairs = [];
    await publish("test-hidden-storey", m);
    const belowTop = structuredClone(m);
    belowTop.storeys = belowTop.storeys.filter((s) => s.id !== "storey-attic");
    await publish("test-below-top", belowTop);
    // A fixed camera keeps the framing identical regardless of the hidden storey's bounds, so the
    // comparison isolates geometry hiding rather than sub-pixel drift in the auto-framing.
    const camera = "16,11,6,5.2,1.5,-4.2";
    const hidden = await viewOf(
      "test-hidden-storey",
      `view=se&snapshot=1&labels=0&style=ifc&ground=0&camera=${camera}&storeys=storey-basement,storey-garden,storey-rear-hall,storey-street,storey-ground,storey-main-half-landing,storey-first-floor,storey-attic-half-landing`,
    );
    // roof=0: without the attic, the attic half landing is the top notch and a snapshot would open on
    // the Roof notch above it, drawing the extension roof that the attic's notch leaves undrawn.
    const absent = await viewOf(
      "test-below-top",
      `view=se&snapshot=1&labels=0&style=ifc&ground=0&roof=0&camera=${camera}`,
    );
    // Hiding a storey must be the same picture as a model that never had it: the same pixels, give or
    // take a few where a thin edge falls on a rasterisation tie (3 of 480,000 at 800 × 600). The camera is pinned by the URL, so this proves geometry hiding but not hiding under
    // auto-framing (which drifts sub-pixel with the hidden storey's bounds); that is a known gap.
    expect(differingPixels(hidden, absent)).toBeLessThanOrEqual(20);
  }, 120_000);

  it("rests the section plane at the shown floor, so a downpipe above it is cut", async () => {
    const m = await model("models/elmstead");
    await publish("test-section-downpipes", m);
    const ground = m.storeys.find((s) => s.id === "storey-ground")!;
    const pipeTop = ground.elevation + Math.max(...(ground.downpipes ?? []).map((d) => Math.max(d.top, d.bottom)));
    expect(pipeTop).toBeGreaterThan(ground.elevation); // Elmstead has a downpipe that runs to the attic
    const storeys = "storey-basement,storey-rear-hall,storey-street,storey-ground";
    await viewOf("test-section-downpipes", `view=se&snapshot=1&labels=0&storeys=${storeys}`);
    const plane = await page.evaluate(() => window.__elmsteadSectionPlane?.());
    expect(plane).toBeDefined();
    // The plane clears the ground floor's drawings but not the downpipe, which runs up to the attic.
    expect(plane! * 1000).toBeLessThan(pipeTop);
    // On the Roof notch the plane clears the roof, so nothing is cut.
    await viewOf("test-section-downpipes", "view=se&snapshot=1&labels=0&roof=1");
    const roofPlane = await page.evaluate(() => window.__elmsteadSectionPlane?.());
    expect(roofPlane! * 1000).toBeGreaterThan(pipeTop);
  }, 120_000);

  it("is a vertical slider with a notch per storey, highest at the top, and the Roof notch above them", async () => {
    const m = await model("models/elmstead");
    await publish("test-storey-slider", m);
    await viewOf("test-storey-slider", "view=top&labels=0&style=plan");
    const lowestFirst = [...m.storeys].sort((a, b) => a.elevation - b.elevation);
    const notches = await page.evaluate(() =>
      [...document.querySelectorAll("#bar .storey-option")].map((el) => ({
        id: el.getAttribute("data-storey"),
        top: el.getBoundingClientRect().top,
      })),
    );
    // Elmstead has a roof, so its slider has a Roof notch above the attic.
    expect(notches.map((notch) => notch.id)).toEqual([...lowestFirst.map((storey) => storey.id), "@roof"]);
    expect(notches.every((notch, i) => i === 0 || notch.top < notches[i - 1]!.top)).toBe(true);
    expect(await page.getAttribute("#storeys", "aria-orientation")).toBe("vertical");
    expect(await page.getAttribute("#storeys", "aria-label")).toBe("Levels");
    expect(await page.locator('#storeys svg[data-icon="eye-open"]').count()).toBe(1);
  }, 120_000);

  it("shows the chosen floor and every storey below it, without moving the camera", async () => {
    const m = await model("models/elmstead");
    await publish("test-storey-selector", m);
    // A fixed camera makes a re-frame detectable: both pictures must come from the same viewpoint.
    const camera = "16,11,6,5.2,1.5,-4.2";
    const all = await viewOf("test-storey-selector", `view=top&labels=0&style=plan&camera=${camera}`);

    // The ground choice is the basement, street and ground together, from the camera it had before.
    await selectStorey("storey-ground");
    expect(new URL(page.url()).searchParams.get("storeys")).toBe(
      "storey-basement,storey-garden,storey-rear-hall,storey-street,storey-ground",
    );
    const ground = await canvasPixels();
    expect(samePixels(ground, all)).toBe(false);
    const groundOnly = await viewOf(
      "test-storey-selector",
      `view=top&labels=0&style=plan&camera=${camera}&storeys=storey-basement,storey-garden,storey-rear-hall,storey-street,storey-ground`,
    );
    expect(samePixels(ground, groundOnly)).toBe(true);

    // The topmost choice puts the attic back, still without moving the camera.
    await selectStorey("storey-attic");
    expect(new URL(page.url()).searchParams.has("storeys")).toBe(false);
    expect(samePixels(await canvasPixels(), all)).toBe(true);

    // A URL subset no single floor describes reads as custom rather than as some floor.
    await viewOf("test-storey-selector", `view=top&labels=0&style=plan&camera=${camera}&storeys=storey-first-floor`);
    expect(await page.getAttribute("#storeys", "data-storey")).toBe("");
    expect(await page.textContent(".storey-custom")).toBe("Custom");
  }, 120_000);

  it("retargets when another floor is chosen before the change finishes", async () => {
    const m = await model("models/elmstead");
    await publish("test-storey-retarget", m);
    const camera = "16,11,6,5.2,1.5,-4.2";
    const query = `view=top&labels=0&style=plan&camera=${camera}`;
    await viewOf("test-storey-retarget", query);
    const before = await page.evaluate(() => window.__elmsteadStoreyChanges ?? 0);
    // No waiting between choices: each retargets the sweep already in flight.
    const targets = ["storey-ground", "storey-first-floor", "storey-street", "storey-basement"];
    for (const id of targets) await page.click(`#bar .storey-option[data-storey="${id}"]`);
    await page.waitForFunction((n: number) => (window.__elmsteadStoreyChanges ?? 0) >= n, before + targets.length, {
      timeout: 60_000,
    });
    expect(new URL(page.url()).searchParams.get("storeys")).toBe("storey-basement");
    // The rapid run settles exactly as a fresh load of the final selection does.
    const rapid = await canvasPixels();
    const fresh = await viewOf("test-storey-retarget", `${query}&storeys=storey-basement`);
    expect(samePixels(rapid, fresh)).toBe(true);
  }, 120_000);

  it("sweeps the floor change with Transparency on, and settles see-through", async () => {
    const m = await model("models/elmstead");
    await publish("test-storey-xray", m);
    const camera = "16,11,6,5.2,1.5,-4.2";
    const query = `view=top&labels=0&style=plan&camera=${camera}&xray=1`;
    await viewOf("test-storey-xray", query);
    const sweeps = await page.evaluate(() => window.__elmsteadStoreySweeps ?? 0);
    await selectStorey("storey-ground");
    // Transparency must not fall back to hiding and showing the floors at once.
    expect(await page.evaluate(() => window.__elmsteadStoreySweeps ?? 0)).toBe(sweeps + 1);
    // The sweep hands over to the same see-through picture as a fresh load of that floor.
    const swept = await canvasPixels();
    const fresh = await viewOf(
      "test-storey-xray",
      `${query}&storeys=storey-basement,storey-garden,storey-rear-hall,storey-street,storey-ground`,
    );
    expect(samePixels(swept, fresh)).toBe(true);
  }, 120_000);
});
