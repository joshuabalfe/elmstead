/**
 * Roofs in Diff mode, and roof windows: Diff colouring and ghosts that reach a roof's planes, and a
 * roof window going with its roof. The Roof notch itself is in viewer-roof.test.ts.
 */
import { describe, expect, it } from "vitest";
import { mm, roofWindow } from "../src/backend/model/index.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { elmsteadPair, elmsteadWithoutDormers, Q, ROOF_NOTCH, ROOFED, selected } from "./support/roof-page.js";
import { canvasPixels, page, publish, samePixels, useViewer, viewOf } from "./support/viewer-page.js";

useViewer();

describe("roofs in Diff mode", () => {
  const revise = async (name: string, change: (m: BuildingModel) => void) => {
    const m = await elmsteadWithoutDormers();
    change(m);
    await publish(`${ROOFED}@${name}`, m);
  };

  it("draws no outline or ghost for a roof the selection hides", async () => {
    await elmsteadPair();
    await revise("same", () => {});
    await revise("thicker", (m) => {
      const plane = m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes[1]!;
      (plane as { thickness: number }).thickness = 300;
    });
    await revise("gone", (m) => {
      delete m.storeys.find((s) => s.id === "storey-attic")!.roofs;
    });
    // On the attic's notch the main roof is hidden: its outline and ghost are too, so the picture is
    // the same as a revision that changes nothing.
    const attic = `${Q}&style=ifc&diff=1`;
    const unchanged = await viewOf(`${ROOFED}@same`, attic);
    for (const rev of ["thicker", "gone"])
      expect(samePixels(await viewOf(`${ROOFED}@${rev}`, attic), unchanged), rev).toBe(true);
    // On the Roof notch they are drawn.
    const roofed = `${attic}&roof=1`;
    const plain = await viewOf(`${ROOFED}@same`, roofed);
    for (const rev of ["thicker", "gone"])
      expect(samePixels(await viewOf(`${ROOFED}@${rev}`, roofed), plain), rev).toBe(false);
  }, 180_000);

  it("flies to a changed roof's planes, choosing the Roof notch to show them", async () => {
    await elmsteadPair();
    // Both planes change, so the changed colour fills the view whichever plane the camera favours.
    await revise("thicker-both", (m) => {
      for (const plane of m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes)
        (plane as { thickness: number }).thickness = 300;
    });
    await viewOf(`${ROOFED}@thicker-both`, `${Q}&style=ifc&diff=1`);
    // Wait for the Diff dressing to finish (its outlines are built, though hidden on this notch), so
    // the click does not race it.
    await page.waitForFunction(() => (window.__elmsteadOutlines?.changed ?? 0) > 0, null, { timeout: 60_000 });
    expect(await selected()).toBe("storey-attic");
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click('#changes button[data-id="roof-attic"]');
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await selected()).toBe(ROOF_NOTCH);
    // Framed on the planes, the changed colour fills much of the view (not an empty box at the origin).
    // The changed colour is (250, 225, 125) at full light; a lit face is a darker shade of it, by how
    // far its pitch turns it from the light, so match the colour's proportions, not its brightness.
    const shown = await canvasPixels();
    let changed = 0;
    for (let i = 0; i < shown.data.length; i += 4) {
      const [r, g, b] = [shown.data[i]!, shown.data[i + 1]!, shown.data[i + 2]!];
      if (g > 80 && Math.abs(r / g - 250 / 225) < 0.06 && Math.abs(b / g - 125 / 225) < 0.06) changed++;
    }
    expect(changed).toBeGreaterThan(shown.width * shown.height * 0.01);
  }, 180_000);

  it("draws a plane a changed roof lost as a ghost", async () => {
    await elmsteadPair();
    // The revision keeps the rear plane and drops the front one.
    await revise("rear-only", (m) => {
      const roof = m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!;
      roof.planes = [roof.planes[1]!];
    });
    await viewOf(`${ROOFED}@rear-only`, `${Q}&style=ifc&roof=1&diff=1`);
    await page.waitForFunction(() => (window.__elmsteadGhosts?.length ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__elmsteadDiff?.changed)).toEqual(["roof-attic"]);
    expect(await page.evaluate(() => window.__elmsteadGhosts)).toEqual(["roof-attic-front"]);
  }, 180_000);

  it("colours a changed roof's planes and draws a removed roof's planes as ghosts", async () => {
    await elmsteadPair();
    await revise("thicker", (m) => {
      const plane = m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes[1]!;
      (plane as { thickness: number }).thickness = 300;
    });
    await revise("gone", (m) => {
      delete m.storeys.find((s) => s.id === "storey-attic")!.roofs;
    });
    const q = `${Q}&style=ifc&roof=1&diff=1`;

    await viewOf(`${ROOFED}@thicker`, q);
    await page.waitForFunction(() => (window.__elmsteadOutlines?.changed ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__elmsteadDiff?.changed)).toEqual(["roof-attic"]);
    // One outline per changed plane: the IfcRoof that carries the roof's id has no geometry of its own,
    // and the front plane, which the revision leaves alone, is not outlined.
    expect(await page.evaluate(() => window.__elmsteadOutlines!.changed)).toBe(1);

    await viewOf(`${ROOFED}@gone`, q);
    await page.waitForFunction(() => (window.__elmsteadGhosts?.length ?? 0) > 0, null, { timeout: 60_000 });
    expect([...(await page.evaluate(() => window.__elmsteadGhosts!))].sort()).toEqual([
      "roof-attic-front",
      "roof-attic-rear",
    ]);
  }, 180_000);
});

describe("roof windows", () => {
  const WINDOWED = "test-roof-window";
  /** Elmstead with a 780 × 980 roof window in the attic's rear plane, 2 m along the eaves and 800 mm up. */
  const withRoofWindow = (m: BuildingModel): BuildingModel => {
    const out = structuredClone(m);
    const attic = out.storeys.find((s) => s.id === "storey-attic")!;
    const rear = attic.roofs![0]!.planes.find((p) => p.id === "roof-attic-rear")!;
    attic.openings.push(
      roofWindow("roof-window-attic", rear, { alongEaves: mm(2000), upSlope: mm(800) }, undefined, {
        width: mm(780),
        height: mm(980),
      }),
    );
    return out;
  };
  // From behind and above, so the rear slope faces the camera.
  const REAR = "view=ne&labels=0&style=ifc";

  it("hides a roof window with its roof, and draws it on the Roof notch", async () => {
    const m = await elmsteadPair();
    await publish(WINDOWED, withRoofWindow(m));
    // On the attic's notch neither the roof nor its window is drawn.
    expect(samePixels(await viewOf(WINDOWED, REAR), await viewOf(ROOFED, REAR))).toBe(true);
    // On the Roof notch the window shows in the rear slope.
    const roofed = `${REAR}&roof=1`;
    expect(samePixels(await viewOf(WINDOWED, roofed), await viewOf(ROOFED, roofed))).toBe(false);
  }, 180_000);

  it("colours an added roof window in Diff, and flies to it on the Roof notch", async () => {
    const m = await elmsteadPair();
    await publish(`${ROOFED}@roof-window`, withRoofWindow(m));
    await viewOf(`${ROOFED}@roof-window`, `${REAR}&diff=1`);
    await page.waitForFunction(() => (window.__elmsteadOutlines?.added ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__elmsteadDiff?.added)).toEqual(["roof-window-attic"]);
    expect(await selected()).toBe("storey-attic");
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click('#changes button[data-id="roof-window-attic"]');
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await selected()).toBe(ROOF_NOTCH);
  }, 180_000);
});
