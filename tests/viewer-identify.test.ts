/**
 * The viewer's hover identification: the Ids toggle, label content, drag/view/walk/storey
 * composition, the URL lifecycle, the room label hook rows and the snapshot exemption. Publishes two copies
 * of the cottage so a model change can be exercised, plus the two-storey model for hidden storeys.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { loadModel } from "../src/backend/cli/load.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { furnishing, mm, pt } from "../src/backend/model/index.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { newViewerPage, VIEWPORT } from "./support/cheap-rendering.js";

declare global {
  interface Window {
    __elmsteadHover?: { id: string; name: string | null } | null;
    __elmsteadRoomLabels?: string[][];
    __elmsteadStoreyChanges?: number;
  }
}

const MODEL_A = "test-identify-a";
const MODEL_B = "test-identify-b";
const MODEL_TWO = "test-identify-two";
const MODEL_FURNISHED = "test-identify-furnished";

let outDir: string;
let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let page: Page;
let baseUrl = "";
let cottageModel: BuildingModel;
let twoModel: BuildingModel;

async function publish(name: string, m: BuildingModel) {
  writeFileSync(join(outDir, `${name}.building.json`), formatJson(m));
  writeFileSync(join(outDir, `${name}.ifc`), await writeIfc(m, { fileName: `${name}.ifc` }));
}

async function waitReady(p: Page) {
  await p.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
  const failed = await p.evaluate(() => window.__elmsteadError);
  if (failed) throw new Error(`viewer failed: ${failed}`);
}

async function open(p: Page, name = MODEL_A, extra = "") {
  await p.goto(`${baseUrl}?model=${encodeURIComponent(name)}&view=top&labels=0&style=plan${extra}`);
  await waitReady(p);
}

const hover = (p: Page) => p.evaluate(() => window.__elmsteadHover ?? null);
// The label is a scene sprite, so the hook is the handle for shown/hidden.
const tipVisible = (p: Page) => p.evaluate(() => window.__elmsteadHover !== null);

/** Wait for the hover hook to read `null` or not, and say what the pointer and the label did if it never does. */
async function waitHover(p: Page, label: "null" | "set", timeout = 15_000) {
  try {
    await p.waitForFunction((want) => (window.__elmsteadHover === null) === (want === "null"), label, { timeout });
  } catch (e) {
    const events = await p.evaluate(
      () => (window as unknown as { __hoverLog?: string[] }).__hoverLog?.slice(-25) ?? [],
    );
    throw new Error(
      `${(e as Error).message}\nthe label never became ${label}; the last events were:\n${events.join("\n")}`,
    );
  }
}

/** Park the pointer off the model (bottom-left, clear of the bar and compass) and wait for null. */
async function hoverOff(p: Page) {
  await p.mouse.move(4, VIEWPORT.height - 4);
  await waitHover(p, "null");
}

/** Hover a point from a known-null state so the wait observes a real transition. */
async function hoverAt(p: Page, x: number, y: number) {
  await hoverOff(p);
  await p.mouse.move(x, y);
  await waitHover(p, "set");
  return hover(p);
}

const centre = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };

beforeAll(async () => {
  try {
    browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  } catch (e) {
    if (/Executable doesn't exist|playwright install/i.test(String(e)))
      throw new Error(
        "Chromium missing — it comes with npm install (@playwright/browser-chromium); if install scripts were skipped, run: npm rebuild @playwright/browser-chromium",
      );
    throw e;
  }
  outDir = mkdtempSync(join(tmpdir(), "elmstead-identify-"));
  process.env.ELMSTEAD_OUT_DIR = outDir;
  const cottage = await loadModel("models/examples/example-cottage");
  if (!cottage.ok) throw new Error(cottage.issues.map((i) => i.message).join("\n"));
  cottageModel = cottage.value.model;
  // These tests identify ground-floor elements from the top view; the attic floor would cover them.
  cottageModel.storeys = [cottageModel.storeys[0]!];
  const two = await loadModel("tests/fixtures/two-storey");
  if (!two.ok) throw new Error(two.issues.map((i) => i.message).join("\n"));
  twoModel = two.value.model;
  await publish(MODEL_A, cottageModel);
  const other = structuredClone(cottageModel);
  other.storeys[0]!.slabs.find((slab) => slab.id === "slab-ground")!.name = "Ground floor slab B";
  await publish(MODEL_B, other);
  await publish(MODEL_TWO, twoModel);
  const furnished = structuredClone(cottageModel);
  // A chair 300 mm square at the middle of the house, so the screen centre is over its seat.
  furnished.storeys[0]!.furnishings = [
    furnishing("chair-hover", "chair", pt(mm(4000), mm(3000)), { width: mm(300), depth: mm(300) }),
  ];
  await publish(MODEL_FURNISHED, furnished);
  server = await createServer({
    configFile: "src/frontend/vite/vite.config.ts",
    server: { port: 0 },
    logLevel: "error",
  });
  await server.listen();
  baseUrl = server.resolvedUrls!.local[0]!;
  page = await newViewerPage(browser, VIEWPORT);
  // A timeline of what the pointer and the label did, for the error when a wait times out.
  await page.addInitScript(`(() => {
    const log = (window.__hoverLog = []);
    const t0 = performance.now();
    const note = (m) => { log.push(Math.round(performance.now() - t0) + "ms " + m); if (log.length > 200) log.shift(); };
    let hover = null;
    Object.defineProperty(window, "__elmsteadHover", {
      configurable: true,
      get: () => hover,
      set: (v) => { hover = v; note("label " + (v ? v.id : "hidden")); },
    });
    for (const type of ["pointerdown", "pointerup"]) window.addEventListener(type, (e) => note(type + " buttons=" + e.buttons), true);
    window.addEventListener("pointermove", (e) => note("pointermove buttons=" + e.buttons + " x=" + Math.round(e.clientX) + " y=" + Math.round(e.clientY)), true);
  })();`);
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  delete process.env.ELMSTEAD_OUT_DIR;
  if (outDir) rmSync(outDir, { recursive: true, force: true });
}, 60_000);

describe("viewer hover identification", () => {
  it("starts off, toggles with the Ids switch and names the hovered element", async () => {
    await open(page);
    expect(await page.locator("#ids").isChecked()).toBe(false);
    await page.mouse.move(centre.x, centre.y);
    await page.waitForTimeout(400);
    expect(await hover(page)).toBeNull();
    await page.click("label:has(#ids)");
    expect(await page.locator("#ids").isChecked()).toBe(true);
    const h = await hoverAt(page, centre.x, centre.y);
    expect(h).toEqual({ id: "slab-ground", name: "Ground floor slab" });
    expect(await tipVisible(page)).toBe(true);
    await page.click("label:has(#ids)");
    expect(await page.locator("#ids").isChecked()).toBe(false);
    expect(await tipVisible(page)).toBe(false);
    expect(await hover(page)).toBeNull();
  }, 120_000);

  it("starts on with ?ids=1 and hides off the model", async () => {
    await open(page, MODEL_A, "&ids=1");
    expect(await page.locator("#ids").isChecked()).toBe(true);
    expect(await hoverAt(page, centre.x, centre.y)).toEqual({ id: "slab-ground", name: "Ground floor slab" });
    await hoverOff(page);
    expect(await tipVisible(page)).toBe(false);
  }, 120_000);

  it("labels a furnishing's part with the furnishing's id, not a part name", async () => {
    await open(page, MODEL_FURNISHED, "&ids=1");
    expect(await hoverAt(page, centre.x, centre.y)).toEqual({ id: "chair-hover", name: null });
  }, 120_000);

  it("updates as the pointer moves between elements", async () => {
    await open(page, MODEL_A, "&ids=1");
    // Walls are ~20 px wide on screen, so scan a fine line across the hall's north-south walls.
    const ids = new Set<string>();
    for (let x = Math.round(VIEWPORT.width * 0.2); x <= VIEWPORT.width * 0.8; x += 6) {
      await page.mouse.move(x, VIEWPORT.height / 2);
      await page.waitForTimeout(25);
      const h = await hover(page);
      if (h) ids.add(h.id);
    }
    expect(ids.has("slab-ground")).toBe(true);
    expect([...ids].some((id) => id.startsWith("wall-"))).toBe(true);
  }, 120_000);

  it("hides the label on every move with a button down, and restores it after", async () => {
    await open(page, MODEL_A, "&ids=1");
    // Read the hook right after the viewer's own pointermove handler: this listener is on window, which
    // the event reaches after the canvas. Reading it later from the test races the viewer's re-pick,
    // which names the element under a pointer that has rested for 120 ms, button down or not.
    await page.evaluate(() => {
      const moves: { buttons: number; hover: unknown }[] = [];
      (window as unknown as { __moves: typeof moves }).__moves = moves;
      window.addEventListener("pointermove", (e) => moves.push({ buttons: e.buttons, hover: window.__elmsteadHover }));
    });
    await hoverAt(page, centre.x, centre.y);
    await page.evaluate(() => ((window as unknown as { __moves: unknown[] }).__moves.length = 0));
    await page.mouse.down();
    try {
      await page.mouse.move(centre.x + 100, centre.y, { steps: 4 });
      // Rest with the button down, past the re-pick delay: the label may come back, and the test must
      // not depend on whether it has, however slowly this machine runs.
      await page.waitForTimeout(400);
    } finally {
      // A failed assertion must not leave the button down for the next test.
      await page.mouse.up();
    }
    const moves = await page.evaluate(
      () => (window as unknown as { __moves: { buttons: number; hover: unknown }[] }).__moves,
    );
    expect(moves.filter((m) => m.buttons !== 0).length).toBeGreaterThanOrEqual(4);
    expect(moves.filter((m) => m.buttons !== 0 && m.hover !== null)).toEqual([]);
    expect(await hoverAt(page, centre.x, centre.y)).toEqual({ id: "slab-ground", name: "Ground floor slab" });
  }, 120_000);

  it("hides the label while the view changes and re-identifies once it settles", async () => {
    await open(page, MODEL_A, "&ids=1");
    await hoverAt(page, centre.x, centre.y);
    await page.click('[data-view="n"]');
    await page.waitForFunction(() => window.__elmsteadHover === null, null, { timeout: 5000 });
    expect(await tipVisible(page)).toBe(false);
    await page.waitForFunction(() => window.__elmsteadHover !== null, null, { timeout: 10_000 });
  }, 120_000);

  it("still measures with Ids on", async () => {
    await open(page, MODEL_A, "&ids=1&measure=1");
    await page.mouse.click(centre.x, centre.y);
    await page.mouse.click(centre.x + 100, centre.y);
    await page.waitForFunction(() => window.__elmsteadMeasurements?.length === 1, null, { timeout: 10_000 });
  }, 120_000);

  it("never names a hidden storey's elements", async () => {
    await open(page, MODEL_TWO, "&ids=1");
    const upper = twoModel.storeys[1]!;
    const upperIds = new Set([
      ...upper.walls.map((w) => w.id),
      ...upper.openings.map((o) => o.id),
      ...upper.slabs.map((s) => s.id),
      ...upper.rooms.map((r) => r.id),
    ]);
    await page.click(`#bar .storey-option[data-storey="${twoModel.storeys[0]!.id}"]`);
    await page.waitForFunction(() => (window.__elmsteadStoreyChanges ?? 0) >= 1, null, { timeout: 10_000 });
    for (const fy of [0.4, 0.5, 0.6]) {
      for (const fx of [0.4, 0.5, 0.6]) {
        const h = await hoverAt(page, VIEWPORT.width * fx, VIEWPORT.height * fy);
        if (h) expect(upperIds.has(h.id)).toBe(false);
      }
    }
  }, 120_000);

  it("shows no label while walking, even with the mouse moving, and restores after", async () => {
    await open(page, MODEL_A, "&ids=1&walk=1");
    expect(await page.locator("#walk").isChecked()).toBe(true);
    for (const fx of [0.4, 0.5, 0.6]) {
      await page.mouse.move(VIEWPORT.width * fx, VIEWPORT.height * 0.5);
      await page.waitForTimeout(200);
      expect(await hover(page)).toBeNull();
      expect(await tipVisible(page)).toBe(false);
    }
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__elmsteadReady === true, null, { timeout: 10_000 });
    // Leaving first-person mode keeps the camera pose, so hover resumes on whatever is under it.
    expect(await hoverAt(page, centre.x, centre.y)).not.toBeNull();
  }, 120_000);

  it("keeps the toggle on and identifies the new model after a model change", async () => {
    await open(page, MODEL_A, "&ids=1");
    expect(await hoverAt(page, centre.x, centre.y)).toEqual({ id: "slab-ground", name: "Ground floor slab" });
    await page.selectOption("#model", MODEL_B);
    await page.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      MODEL_B,
      { timeout: 60_000 },
    );
    expect(await page.locator("#ids").isChecked()).toBe(true);
    // The new model can be picked up under the last canvas position as the load finishes; either
    // way the label must not still name the old model's slab.
    const after = await hover(page);
    if (after) expect(after.name).toBe("Ground floor slab B");
    await page.mouse.move(centre.x, centre.y);
    await page.waitForFunction(() => window.__elmsteadHover?.name === "Ground floor slab B", null, {
      timeout: 15_000,
    });
    expect(await hover(page)).toEqual({ id: "slab-ground", name: "Ground floor slab B" });
  }, 120_000);

  it("does not re-apply ?ids=1 after a model change", async () => {
    await open(page, MODEL_A, "&ids=1");
    await page.click("label:has(#ids)");
    await page.selectOption("#model", MODEL_B);
    await page.waitForFunction(
      (m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`),
      MODEL_B,
      { timeout: 60_000 },
    );
    expect(await page.locator("#ids").isChecked()).toBe(false);
    await page.mouse.move(centre.x, centre.y);
    await page.waitForTimeout(400);
    expect(await hover(page)).toBeNull();
  }, 120_000);

  it("draws each room label as its name and area, with the id kept in the hook row", async () => {
    await page.goto(`${baseUrl}?model=${MODEL_A}&view=top&labels=1&style=plan`);
    await waitReady(page);
    const rooms = cottageModel.storeys[0]!.rooms;
    const labels = await page.evaluate(() => window.__elmsteadRoomLabels ?? []);
    const living = rooms.find((r) => r.id === "room-living")!;
    const row = labels.find((l) => l[2] === "room-living");
    expect(row).toBeDefined();
    expect(row![0]).toBe(living.name);
    expect(labels.length).toBe(rooms.length);
    // What is drawn is two lines, not three: the id is not one of them.
    const drawn = await page.evaluate(() =>
      (window as unknown as Record<string, () => { id: string; lines: string[] }[]>).__elmsteadRoomLabelObjects!(),
    );
    expect(drawn).toHaveLength(rooms.length);
    for (const d of drawn) {
      expect(d.lines, d.id).toHaveLength(2);
      expect(d.lines, d.id).not.toContain(d.id);
    }
    expect(drawn.find((d) => d.id === "room-living")!.lines).toEqual([row![0], row![1]]);
  }, 120_000);

  it("ignores Ids in snapshots", async () => {
    await page.goto(`${baseUrl}?model=${MODEL_A}&view=top&snapshot=1&ids=1`);
    await waitReady(page);
    expect(await page.locator("#ids").isHidden()).toBe(true);
    await page.mouse.move(centre.x, centre.y);
    await page.waitForTimeout(400);
    expect(await hover(page)).toBeNull();
    expect(await tipVisible(page)).toBe(false);
  }, 120_000);
});
