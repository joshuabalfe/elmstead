/**
 * Roofs in the viewer: the Show Roof switch and its presentation-dependent default, a roof hiding
 * with its storey, an overhang in the framing, and Diff colouring that reaches a roof's planes.
 */
import { describe, expect, it } from "vitest";
import { mm, pt, roof, roofPlane } from "../src/backend/model/index.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { canvasPixels, model, near, page, publish, samePixels, useViewer, viewOf } from "./support/viewer-page.js";

useViewer();

const tile: [number, number, number] = [158, 77, 56]; // STYLES.roof, sRGB
// A fixed camera keeps every picture at the same scale and pose, from above the front.
const CAMERA = "camera=-14,22,10,4.5,8,-4";
const ROOFED = "test-roof";
const BARE = "test-roof-none";

async function elmsteadPair() {
  const m = await model("models/elmstead");
  const bare = structuredClone(m);
  for (const s of bare.storeys) delete s.roofs;
  await publish(ROOFED, m);
  await publish(BARE, bare);
  return m;
}

const roofChanges = () => page.evaluate(() => window.__elmsteadRoofChanges ?? 0);
async function toggleRoof() {
  const before = await roofChanges();
  await page.click("label:has(#roof)");
  await page.waitForFunction((n: number) => (window.__elmsteadRoofChanges ?? 0) > n, before, { timeout: 60_000 });
}
const roofParam = () => new URL(page.url()).searchParams.get("roof");

describe("Show Roof", () => {
  it("is off by default in plan style, and turns on and off without moving the camera", async () => {
    await elmsteadPair();
    const q = `view=sw&labels=0&${CAMERA}`;
    const bare = await viewOf(BARE, q);
    const off = await viewOf(ROOFED, q);
    expect(samePixels(off, bare)).toBe(true);
    expect(await page.isChecked("#roof")).toBe(false);
    expect(await page.isDisabled("#roof")).toBe(false);

    await toggleRoof();
    const on = await canvasPixels();
    expect(roofParam()).toBe("1");
    expect(near(on, tile, 60)).toBeGreaterThan(near(off, tile, 60) + 2000);

    await toggleRoof();
    expect(roofParam()).toBeNull();
    // Back to exactly the first picture: the camera never moved.
    expect(samePixels(await canvasPixels(), off)).toBe(true);
  }, 180_000);

  it("is on by default in IFC style, which snapshots use, and ?roof= overrides either default", async () => {
    await elmsteadPair();
    const q = `view=sw&labels=0&${CAMERA}`;
    for (const shown of [`${q}&snapshot=1`, `${q}&style=ifc`]) {
      const withRoof = await viewOf(ROOFED, shown);
      expect(near(withRoof, tile, 60), shown).toBeGreaterThan(near(await viewOf(BARE, shown), tile, 60) + 2000);
    }
    for (const hidden of [`${q}&snapshot=1&roof=0`, `${q}&snapshot=1&style=plan`, `view=top&snapshot=1&style=plan`]) {
      expect(samePixels(await viewOf(ROOFED, hidden), await viewOf(BARE, hidden)), hidden).toBe(true);
    }
    expect(near(await viewOf(ROOFED, `${q}&roof=1`), tile, 60)).toBeGreaterThan(2000);
  }, 180_000);

  it("hides a roof with its storey, even with the switch on", async () => {
    await elmsteadPair();
    const below = "storeys=storey-basement,storey-street,storey-ground,storey-main-half-landing,storey-first-floor";
    const q = `view=sw&labels=0&${CAMERA}&style=ifc&${below}`;
    expect(samePixels(await viewOf(ROOFED, q), await viewOf(BARE, q))).toBe(true);
  }, 120_000);

  it("is disabled for a model with no roofs", async () => {
    await elmsteadPair();
    await viewOf(BARE, "view=sw&labels=0");
    expect(await page.isDisabled("#roof")).toBe(true);
  }, 120_000);

  it("frames an overhanging roof, shown or not", async () => {
    const m = await elmsteadPair();
    const wide = structuredClone(m);
    const attic = wide.storeys.find((s) => s.id === "storey-attic")!;
    attic.roofs = [
      roof("roof-wide", [
        roofPlane(
          "roof-wide-plane",
          [pt(mm(-20000), mm(-20000)), pt(mm(30000), mm(-20000)), pt(mm(30000), mm(30000)), pt(mm(-20000), mm(30000))],
          {
            eaves: { start: pt(mm(-20000), mm(30000)), end: pt(mm(-20000), mm(-20000)) },
            eavesHeight: mm(0),
            pitch: m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes[0]!.pitch,
            thickness: mm(200),
          },
        ),
      ]),
    ];
    await publish("test-roof-wide", wide);
    // The roof is hidden in plan style, yet the top view frames its 50 m overhang: a smaller house.
    const q = "view=top&snapshot=1&style=plan&labels=0";
    expect(samePixels(await viewOf("test-roof-wide", q), await viewOf(ROOFED, q))).toBe(false);
  }, 120_000);
});

describe("roofs in Diff mode", () => {
  const revise = async (name: string, change: (m: BuildingModel) => void) => {
    const m = structuredClone(await model("models/elmstead"));
    change(m);
    await publish(`${ROOFED}@${name}`, m);
  };

  it("colours a changed roof's planes and draws a removed roof's planes as ghosts", async () => {
    await elmsteadPair();
    await revise("thicker", (m) => {
      const plane = m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes[1]!;
      (plane as { thickness: number }).thickness = 300;
    });
    await revise("gone", (m) => {
      delete m.storeys.find((s) => s.id === "storey-attic")!.roofs;
    });
    const q = `view=sw&labels=0&${CAMERA}&style=ifc&diff=1`;

    await viewOf(`${ROOFED}@thicker`, q);
    await page.waitForFunction(() => (window.__elmsteadOutlines?.changed ?? 0) > 0, null, { timeout: 60_000 });
    expect(await page.evaluate(() => window.__elmsteadDiff?.changed)).toEqual(["roof-attic"]);
    // One outline per plane: the IfcRoof that carries the roof's id has no geometry of its own.
    expect(await page.evaluate(() => window.__elmsteadOutlines!.changed)).toBe(2);

    await viewOf(`${ROOFED}@gone`, q);
    await page.waitForFunction(() => (window.__elmsteadGhosts?.length ?? 0) > 0, null, { timeout: 60_000 });
    expect([...(await page.evaluate(() => window.__elmsteadGhosts!))].sort()).toEqual([
      "roof-attic-front",
      "roof-attic-rear",
    ]);
  }, 180_000);
});
