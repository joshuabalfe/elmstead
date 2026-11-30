/**
 * Roofs in the viewer: the Roof notch above the topmost storey, which roofs each notch draws, the
 * default selection, the arrow keys, an overhang in the framing, and Diff colouring that reaches a
 * roof's planes.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import { mm, pt, roof, roofPlane } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { withGableOver } from "./support/roof.js";
import {
  canvasPixels,
  model,
  near,
  page,
  publish,
  samePixels,
  selectStorey,
  useViewer,
  viewOf,
} from "./support/viewer-page.js";

useViewer();

const tile: [number, number, number] = [158, 77, 56]; // STYLES.roof, sRGB
// A fixed camera keeps every picture at the same scale and pose, from above the front.
const CAMERA = "camera=-14,22,10,4.5,8,-4";
const Q = `view=sw&labels=0&${CAMERA}`;
const ROOFED = "test-roof";
const BARE = "test-roof-none";
const ROOF_NOTCH = "@roof";

/**
 * Elmstead, and Elmstead without its main (attic) roof. The bay's and the extension's roofs stay in
 * both: they are under the attic's notch, so they are drawn alike whenever the attic is shown.
 */
async function elmsteadPair() {
  const m = await model("models/elmstead");
  const bare = structuredClone(m);
  delete bare.storeys.find((s) => s.id === "storey-attic")!.roofs;
  await publish(ROOFED, m);
  await publish(BARE, bare);
  return m;
}

const parsed = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const param = (key: string) => new URL(page.url()).searchParams.get(key);
const selected = () => page.getAttribute("#storeys", "data-storey");
const notches = () => page.$$eval(".storey-option", (els) => els.map((e) => e.getAttribute("data-storey")));
const changes = () => page.evaluate(() => window.__elmsteadStoreyChanges ?? 0);
async function step(key: string) {
  const before = await changes();
  await page.keyboard.press(key);
  await page.waitForFunction((n: number) => (window.__elmsteadStoreyChanges ?? 0) > n, before, { timeout: 60_000 });
}

describe("the Roof notch", () => {
  it("opens on the topmost storey, shows the roof on the notch above it, and leaves the camera put", async () => {
    await elmsteadPair();
    const bare = await viewOf(BARE, Q);
    const top = await viewOf(ROOFED, Q);
    expect(samePixels(top, bare)).toBe(true);
    expect(await selected()).toBe("storey-attic");
    expect((await notches()).at(-1)).toBe(ROOF_NOTCH);

    await selectStorey(ROOF_NOTCH);
    const withRoof = await canvasPixels();
    expect([param("roof"), param("storeys"), await selected()]).toEqual(["1", null, ROOF_NOTCH]);
    expect(near(withRoof, tile, 60)).toBeGreaterThan(near(top, tile, 60) + 2000);

    await selectStorey("storey-attic");
    expect([param("roof"), param("storeys")]).toEqual([null, null]);
    // Back to exactly the first picture: the camera never moved.
    expect(samePixels(await canvasPixels(), top)).toBe(true);
  }, 180_000);

  it("is the notch above the topmost storey for the arrow keys", async () => {
    await elmsteadPair();
    await viewOf(ROOFED, Q);
    await step("ArrowUp");
    expect([await selected(), param("roof")]).toEqual([ROOF_NOTCH, "1"]);
    // Nothing above the roof.
    const at = await changes();
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(500);
    expect(await changes()).toBe(at);
    await step("ArrowDown");
    expect([await selected(), param("roof")]).toEqual(["storey-attic", null]);
  }, 180_000);

  it("opens on the Roof notch in snapshots, unless ?roof=0 or ?storeys= says otherwise", async () => {
    await elmsteadPair();
    const shown = `${Q}&snapshot=1`;
    expect(near(await viewOf(ROOFED, shown), tile, 60)).toBeGreaterThan(
      near(await viewOf(BARE, shown), tile, 60) + 2000,
    );
    for (const hidden of [`${Q}&snapshot=1&roof=0`, `view=top&snapshot=1&style=plan&storeys=storey-attic`]) {
      expect(samePixels(await viewOf(ROOFED, hidden), await viewOf(BARE, hidden)), hidden).toBe(true);
    }
    // ?roof=1 opens on the notch interactively, in either style.
    for (const style of ["plan", "ifc"])
      expect(near(await viewOf(ROOFED, `${Q}&style=${style}&roof=1`), tile, 60), style).toBeGreaterThan(2000);
  }, 180_000);

  it("draws a lower storey's roof once the storey above it is shown, and hides a roof with its storey", async () => {
    // A gable over the ground floor's walls, like an outrigger's roof: drawn under the first floor's notch.
    await publish("test-roof-outrigger", withGableOver(parsed(twoStorey), "storey-ground"));
    await publish("test-roof-outrigger-none", parsed(twoStorey));
    const q = "view=sw&labels=0&style=ifc";
    expect(near(await viewOf("test-roof-outrigger", q), tile, 60)).toBeGreaterThan(
      near(await viewOf("test-roof-outrigger-none", q), tile, 60) + 2000,
    );
    // The ground alone: no storey above it is shown, so its roof is not drawn...
    const ground = `${q}&storeys=storey-ground`;
    expect(
      samePixels(await viewOf("test-roof-outrigger", ground), await viewOf("test-roof-outrigger-none", ground)),
    ).toBe(true);
    // ...unless the selection is on the Roof notch, which draws the roof of every shown storey.
    expect(near(await viewOf("test-roof-outrigger", `${ground}&roof=1`), tile, 60)).toBeGreaterThan(
      near(await viewOf("test-roof-outrigger-none", `${ground}&roof=1`), tile, 60) + 2000,
    );
  }, 180_000);

  it("is absent for a model with no roofs, and enables the slider for a single roofed storey", async () => {
    const none = await model("models/elmstead");
    for (const s of none.storeys) delete s.roofs;
    await publish("test-roof-nothing", none);
    await viewOf("test-roof-nothing", Q);
    expect(await notches()).not.toContain(ROOF_NOTCH);
    await publish("test-roof-single", withGableOver(parsed(cottage), "storey-ground"));
    await viewOf("test-roof-single", "view=sw&labels=0");
    expect(await notches()).toEqual(["storey-ground", ROOF_NOTCH]);
    await selectStorey(ROOF_NOTCH);
    expect(param("roof")).toBe("1");
  }, 120_000);

  it("frames an overhanging roof when it is drawn, and not when it is hidden", async () => {
    const m = await elmsteadPair();
    const wide = structuredClone(m);
    const attic = wide.storeys.find((s) => s.id === "storey-attic")!;
    const outline = [
      pt(mm(-20000), mm(-20000)),
      pt(mm(30000), mm(-20000)),
      pt(mm(30000), mm(30000)),
      pt(mm(-20000), mm(30000)),
    ];
    attic.roofs = [
      roof("roof-wide", [
        roofPlane("roof-wide-plane", outline, {
          eaves: { start: pt(mm(-20000), mm(30000)), end: pt(mm(-20000), mm(-20000)) },
          eavesHeight: mm(0),
          pitch: attic.roofs![0]!.planes[0]!.pitch,
          thickness: mm(200),
        }),
      ]),
    ];
    await publish("test-roof-wide", wide);
    // On the Roof notch the top view frames the roof's 50 m overhang, so the house is drawn smaller.
    const drawn = "view=top&style=plan&labels=0&roof=1";
    expect(samePixels(await viewOf("test-roof-wide", drawn), await viewOf(ROOFED, drawn))).toBe(false);
    // On the attic's notch the roof is hidden, and so is its overhang: the framing ignores it.
    const hidden = "view=top&style=plan&labels=0&storeys=storey-attic";
    expect(samePixels(await viewOf("test-roof-wide", hidden), await viewOf(BARE, hidden))).toBe(true);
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
    const q = `${Q}&style=ifc&roof=1&diff=1`;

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
