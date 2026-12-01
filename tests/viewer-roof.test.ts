/**
 * Roofs in the viewer: the Roof notch above the topmost storey, which roofs each notch draws, the
 * default selection, the arrow keys and an overhang in the framing. Diff colouring of roofs and roof
 * windows are in viewer-roof-diff.test.ts.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import { mm, pt, roof, roofPlane } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { withGableOver } from "./support/roof.js";
import { BARE, elmsteadPair, Q, ROOF_NOTCH, ROOFED, selected } from "./support/roof-page.js";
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

const parsed = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const param = (key: string) => new URL(page.url()).searchParams.get(key);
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
    // Nothing above the roof: neighbourNotch's end, tested in storeys.test.ts.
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
    // The Roof notch drawing every shown storey's roof is the rule in drawnRoofs, tested in storeys.test.ts.
  }, 180_000);

  it("shows a list of storeys with the Roof notch's roofs as a custom selection", async () => {
    await elmsteadPair();
    const all =
      "storey-basement,storey-street,storey-ground,storey-main-half-landing,storey-first-floor,storey-attic-half-landing,storey-attic";
    await viewOf(ROOFED, `${Q}&roof=1&storeys=${all}`);
    expect(await selected()).toBe("");
    // Arrow Up from it chooses the Roof notch, which then describes the selection.
    await step("ArrowUp");
    expect([await selected(), param("roof"), param("storeys")]).toEqual([ROOF_NOTCH, "1", null]);
  }, 120_000);

  it("frames the roof in a front view on the Roof notch, rather than cutting off its ridge", async () => {
    await elmsteadPair();
    const front = await viewOf(ROOFED, "view=front&labels=0&style=ifc&roof=1");
    // The highest row with roof pixels sits clear of the top edge.
    let top = -1;
    for (let y = 0; y < front.height && top < 0; y++)
      for (let x = 0; x < front.width; x++) {
        const i = (y * front.width + x) * 4;
        const [r, g, b] = [front.data[i]!, front.data[i + 1]!, front.data[i + 2]!];
        if (Math.abs(r - tile[0]) <= 60 && Math.abs(g - tile[1]) <= 60 && Math.abs(b - tile[2]) <= 60) {
          top = y;
          break;
        }
      }
    expect(top).toBeGreaterThan(5);
  }, 120_000);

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
