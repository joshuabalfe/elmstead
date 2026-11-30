/**
 * Roofs in the viewer: the Roof notch above the topmost storey, which roofs each notch draws, the
 * default selection, the arrow keys, an overhang in the framing, Diff colouring that reaches a
 * roof's planes, and roof windows, which go with their roof.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import { mm, pt, roof, roofPlane, roofWindow } from "../src/backend/model/index.js";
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

describe("roofs in Diff mode", () => {
  const revise = async (name: string, change: (m: BuildingModel) => void) => {
    const m = structuredClone(await model("models/elmstead"));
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
    await revise("thicker", (m) => {
      const plane = m.storeys.find((s) => s.id === "storey-attic")!.roofs![0]!.planes[1]!;
      (plane as { thickness: number }).thickness = 300;
    });
    await viewOf(`${ROOFED}@thicker`, `${Q}&style=ifc&diff=1`);
    // Wait for the Diff dressing to finish (its outlines are built, though hidden on this notch), so
    // the click does not race it.
    await page.waitForFunction(() => (window.__elmsteadOutlines?.changed ?? 0) > 0, null, { timeout: 60_000 });
    expect(await selected()).toBe("storey-attic");
    const before = await page.evaluate(() => window.__elmsteadViewChanges ?? 0);
    await page.click('#changes button[data-id="roof-attic"]');
    await page.waitForFunction((n: number) => (window.__elmsteadViewChanges ?? 0) > n, before, { timeout: 60_000 });
    expect(await selected()).toBe(ROOF_NOTCH);
    // Framed on the planes, the changed colour fills much of the view (not an empty box at the origin).
    expect(near(await canvasPixels(), [250, 225, 125], 40)).toBeGreaterThan(20_000);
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
