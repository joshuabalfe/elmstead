/**
 * Revisions in the viewer: the model picker and the revision tree of the shown model, in-place
 * switching that keeps the view, and the Arrow Left / Right shortcut. Publishes the cottage with two
 * revisions, the two-storey fixture with one, and a model that has only a revision built.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser, Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { loadModel } from "../src/backend/cli/load.js";
import { GROUND_ELEMENT_ID } from "../src/shared/geometry/ground.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { mm, remove, replace, revise, update } from "../src/backend/model/index.js";
import type { BuildingModel, Wall, Window } from "../src/shared/schema/schema.js";
import { newViewerPage, VIEWPORT } from "./support/cheap-rendering.js";
import { launchChromium } from "./support/chromium.js";

const COTTAGE = "test-rev-cottage";
const TWO = "test-rev-two";
const ORPHAN = "test-rev-orphan";
const NOBASE = "test-rev-nobase";
const PLAIN = "test-rev-plain";
const NESTED = "test-rev-nested";
const UNBUILT = "test-rev-unbuilt";
const CLASH = "test-rev-clash";
const MERGE = "test-rev-merge";
const STACK = "test-rev-stack";
const EXISTING = 'button[data-state="existing"]';
const revisionRow = (rev: string) => `button[data-revision="${rev}"]`;

let outDir: string;
let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let page: Page;
let baseUrl = "";

async function model(path: string): Promise<BuildingModel> {
  const r = await loadModel(path);
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join("\n"));
  return r.value.model;
}

async function publish(name: string, m: BuildingModel) {
  writeFileSync(join(outDir, `${name}.building.json`), formatJson(m));
  writeFileSync(join(outDir, `${name}.ifc`), await writeIfc(m, { fileName: `${name}.ifc` }));
}

async function open(query: string) {
  await page.goto(`${baseUrl}?${query}`);
  await page.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
  const failed = await page.evaluate(() => window.__elmsteadError);
  if (failed) throw new Error(`viewer failed: ${failed}`);
}

/** Two frames, so whatever the last action changed has been drawn. */
const drawn = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

interface Raster {
  width: number;
  height: number;
  data: Buffer;
}

async function canvasPixels(): Promise<Raster> {
  await drawn();
  const { width, height, b64 } = await page.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>("#container canvas")!;
    const c = document.createElement("canvas");
    [c.width, c.height] = [gl.width, gl.height];
    const ctx = c.getContext("2d")!;
    ctx.drawImage(gl, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    // A FileReader's data URL is base64 made natively: about twice as fast as building the string
    // by hand from 7.7 MB of pixels.
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([d]));
    });
    return { width: c.width, height: c.height, b64: url.slice(url.indexOf(",") + 1) };
  });
  return { width, height, data: Buffer.from(b64, "base64") };
}

const samePixels = (a: Raster, b: Raster) => a.width === b.width && a.height === b.height && a.data.equals(b.data);
const changes = () => page.evaluate(() => window.__elmsteadRevisionChanges ?? 0);
/** The name of the IFC drawn whole: the model, with the last applied revision of `?revisions=` and `?step=`. */
const modelParam = () => {
  const params = new URL(page.url()).searchParams;
  const revisions = (params.get("revisions") ?? "").split(",").filter(Boolean);
  const step = params.get("step");
  const last = revisions.slice(0, step === null ? revisions.length : Number(step)).at(-1);
  return last ? `${params.get("model")}@${last}` : params.get("model");
};

/** Wait until the viewer has loaded and drawn the next revision choice after `before`. */
const switched = (before: number) =>
  page.waitForFunction((n: number) => (window.__elmsteadRevisionChanges ?? 0) > n, before, { timeout: 60_000 });

const waitForModel = (name: string) =>
  page.waitForFunction((m: string) => document.querySelector("#status")?.textContent?.startsWith(`${m}.ifc`), name, {
    timeout: 60_000,
  });

/** Choose a model in the top-level picker and wait until its base is drawn. */
async function switchModel(name: string) {
  await page.selectOption("#model", name);
  await waitForModel(name);
}

/** Choose a row of the revision tree ("" for Existing) and wait until it is drawn. */
async function choose(rev: string) {
  const before = await changes();
  await page.click(rev === "" ? EXISTING : revisionRow(rev));
  await switched(before);
}

/** Press a key and wait until the viewer has drawn the revision it chose. */
async function step(key: string) {
  const before = await changes();
  await page.keyboard.press(key);
  await switched(before);
}

/** Press a key and check that the revision did not change. */
async function ignored(key: string) {
  const [n, m] = [await changes(), modelParam()];
  await page.keyboard.press(key);
  await page.waitForTimeout(500);
  expect(await changes()).toBe(n);
  expect(modelParam()).toBe(m);
}

/** Choose a camera view in the bar and wait until it is drawn. */
async function view(name: string) {
  await page.click(`[data-view="${name}"]`);
  await drawn();
}

const revisionNames = () =>
  page.$$eval("button[data-revision]", (buttons) => buttons.map((button) => button.textContent));
const rowSelected = (selector: string) =>
  page
    .locator(selector)
    .evaluate((button) => button.closest("li.bp6-tree-node")?.classList.contains("bp6-tree-node-selected"));

beforeAll(async () => {
  browser = await launchChromium();
  outDir = mkdtempSync(join(tmpdir(), "elmstead-revisions-"));
  process.env.ELMSTEAD_OUT_DIR = outDir;
  const cottage = await model("models/examples/example-cottage");
  await publish(COTTAGE, cottage);
  await publish(
    `${COTTAGE}@rear-extension`,
    await model("models/examples/example-cottage/revisions/rear-extension.ts"),
  );
  await publish(`${COTTAGE}@no-kitchen-window`, revise(cottage, [remove("window-kitchen")]));
  const two = await model("tests/fixtures/two-storey");
  await publish(TWO, two);
  // An upper-floor wall moved 1 m east: the revision's storeys are the base's.
  const upper = two.storeys[1]!;
  const moved = upper.walls[0]!;
  const shift = (p: Wall["start"]) => ({ x: mm(p.x + 1000), y: p.y });
  await publish(`${TWO}@moved`, revise(two, [replace({ ...moved, start: shift(moved.start), end: shift(moved.end) })]));
  await publish(`${ORPHAN}@only`, cottage);
  // Two revisions and no base: they cannot be stacked, so they behave as radio rows.
  await publish(`${NOBASE}@a`, revise(cottage, [remove("window-kitchen")]));
  await publish(`${NOBASE}@b`, revise(cottage, [remove("window-living")]));
  await publish(PLAIN, cottage);
  // Nested revisions: extension, with terrace nested in it, and porch; and one under an unbuilt parent.
  const extension = revise(cottage, [remove("window-kitchen")]);
  await publish(NESTED, cottage);
  await publish(`${NESTED}@extension`, extension);
  await publish(`${NESTED}@extension@terrace`, revise(extension, [remove("window-living")]));
  await publish(`${NESTED}@porch`, cottage);
  await publish(UNBUILT, cottage);
  await publish(`${UNBUILT}@missing@child`, extension);
  // Two revisions that change different windows, so they stack without a clash.
  await publish(STACK, cottage);
  await publish(`${STACK}@kitchen`, revise(cottage, [remove("window-kitchen")]));
  await publish(`${STACK}@living`, revise(cottage, [remove("window-living")]));
  const widenWindow = (id: string) => revise(cottage, [update(id, (w: Window) => ({ ...w, width: mm(1300) }))]);
  await publish(`${STACK}@bedroom`, widenWindow("window-bedroom"));
  await publish(`${STACK}@bath`, widenWindow("window-bathroom"));
  // Only `bedroom` has constraints; they are drawn when it is the last applied revision, and not otherwise.
  const span = { from: { x: 1000, y: 1000 }, to: { x: 3000, y: 1000 } };
  writeFileSync(
    join(outDir, `${STACK}@bedroom.constraints.json`),
    formatJson([{ id: "c", scope: "storey-ground", storey: "storey-ground", ...span, span, distance: 2000 }]),
  );
  // Two revisions that change the same window differently.
  const widened = (width: number) =>
    revise(cottage, [update("window-living", (w: Window) => ({ ...w, width: mm(width) }))]);
  await publish(CLASH, cottage);
  await publish(`${CLASH}@a`, widened(1400));
  await publish(`${CLASH}@b`, widened(1700));
  // Two revisions that change different fields of the same window, so they merge.
  const resized = (change: Partial<Window>) =>
    revise(cottage, [update("window-living", (w: Window) => ({ ...w, ...change }))]);
  await publish(MERGE, cottage);
  await publish(`${MERGE}@wide`, resized({ width: mm(1700) }));
  await publish(`${MERGE}@tall`, resized({ height: mm(1500) }));
  // A second upper-floor wall moved, so two revisions of the two-storey model change different walls.
  const other = upper.walls[1]!;
  await publish(`${TWO}@other`, revise(two, [replace({ ...other, start: shift(other.start), end: shift(other.end) })]));
  server = await createServer({
    configFile: "src/frontend/vite/vite.config.ts",
    server: { port: 0 },
    logLevel: "error",
  });
  await server.listen();
  baseUrl = server.resolvedUrls!.local[0]!;
  page = await newViewerPage(browser, VIEWPORT);
}, 120_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  delete process.env.ELMSTEAD_OUT_DIR;
  if (outDir) rmSync(outDir, { recursive: true, force: true });
}, 60_000);

describe("revision tree", () => {
  it("keeps the model picker and lists the shown model's states as a tree", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0`);
    const models = await page.$$eval("#model option", (os) => os.map((o) => o.textContent));
    expect(models).toEqual([CLASH, COTTAGE, MERGE, NESTED, NOBASE, ORPHAN, PLAIN, STACK, TWO, UNBUILT]);
    expect(await page.inputValue("#model")).toBe(COTTAGE);
    expect(await page.locator("#revision").count()).toBe(0);
    expect(await page.textContent(EXISTING)).toBe("Existing");
    expect(await revisionNames()).toEqual(["no-kitchen-window", "rear-extension"]);
    expect(await rowSelected(EXISTING)).toBe(true);
    expect(await page.isEnabled(EXISTING)).toBe(true);
    expect(await page.getAttribute(EXISTING, "title")).toContain("Left / Right");
    expect(await page.getAttribute(revisionRow("rear-extension"), "title")).toContain("Left / Right");
  }, 120_000);

  it("writes the choice to ?model= and back", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0`);
    await choose("rear-extension");
    expect(modelParam()).toBe(`${COTTAGE}@rear-extension`);
    expect(await page.textContent("#status")).toContain(`${COTTAGE}@rear-extension.ifc`);
    expect(await page.inputValue("#model")).toBe(COTTAGE);
    expect(await rowSelected(revisionRow("rear-extension"))).toBe(true);
    expect(await rowSelected(EXISTING)).toBe(false);
    await choose("");
    expect(modelParam()).toBe(COTTAGE);
    expect(await rowSelected(EXISTING)).toBe(true);
  }, 120_000);

  it("opens a shared revision link with the revision row selected", async () => {
    await open(`model=${encodeURIComponent(`${COTTAGE}@rear-extension`)}&view=top&labels=0`);
    expect(await page.inputValue("#model")).toBe(COTTAGE);
    expect(await rowSelected(EXISTING)).toBe(false);
    expect(await rowSelected(revisionRow("rear-extension"))).toBe(true);
    expect(await page.textContent("#status")).toContain(`${COTTAGE}@rear-extension.ifc`);
  }, 120_000);

  it("shows the states of the model chosen in the top-level picker", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0`);
    await choose("rear-extension");
    await switchModel(TWO);
    expect(modelParam()).toBe(TWO);
    expect(await page.inputValue("#model")).toBe(TWO);
    expect(await revisionNames()).toEqual(["moved", "other"]);
    expect(await rowSelected(EXISTING)).toBe(true);
    await choose("moved");
    expect(modelParam()).toBe(`${TWO}@moved`);
    expect(await rowSelected(revisionRow("moved"))).toBe(true);

    await switchModel(PLAIN);
    expect(modelParam()).toBe(PLAIN);
    expect(await revisionNames()).toEqual([]);
    expect(await rowSelected(EXISTING)).toBe(true);
    expect(await page.locator(".revision-tree .bp6-tree-node-caret").count()).toBe(0);
    await ignored("ArrowRight");

    await switchModel(COTTAGE);
    expect(await revisionNames()).toEqual(["no-kitchen-window", "rear-extension"]);
    expect(await rowSelected(EXISTING)).toBe(true);
  }, 120_000);

  it("opens a model with only revisions built on its first revision, with Existing disabled", async () => {
    await open(`model=${ORPHAN}&view=top&labels=0`);
    expect(modelParam()).toBe(`${ORPHAN}@only`);
    expect(await page.inputValue("#model")).toBe(ORPHAN);
    expect(await revisionNames()).toEqual(["only"]);
    expect(await page.isDisabled(EXISTING)).toBe(true);
    expect(await page.getAttribute(EXISTING, "title")).toContain("Existing is not built");
    expect(await rowSelected(EXISTING)).toBe(false);
    expect(await rowSelected(revisionRow("only"))).toBe(true);
  }, 120_000);

  it("expands the tree when stepping applies a revision", async () => {
    await open(`model=${COTTAGE}&revisions=no-kitchen-window&step=0&view=top&labels=0`);
    await page
      .locator(EXISTING)
      .evaluate((button) =>
        (button.closest(".bp6-tree-node-content")!.querySelector(".bp6-tree-node-caret") as HTMLElement).click(),
      );
    await page.waitForFunction(
      () => {
        const revision = document.querySelector<HTMLElement>('button[data-revision="no-kitchen-window"]');
        return !revision || revision.offsetParent === null;
      },
      null,
      { timeout: 10_000 },
    );
    await page.focus(EXISTING);
    await step("ArrowRight");
    expect(await page.locator(revisionRow("no-kitchen-window")).isVisible()).toBe(true);
    expect(await rowSelected(revisionRow("no-kitchen-window"))).toBe(true);
  }, 120_000);
});

describe("switching revisions keeps the view", () => {
  it("keeps a view chosen after opening, not the URL's ?view=", async () => {
    await open(`model=${COTTAGE}&view=sw&labels=0`);
    await view("top");
    const top = await canvasPixels();
    await choose("rear-extension");
    expect(samePixels(await canvasPixels(), top)).toBe(false); // the revision is drawn
    await choose("");
    // Back on the base: a re-frame to the URL's south-west view would not give the same picture.
    expect(samePixels(await canvasPixels(), top)).toBe(true);
  }, 180_000);

  it("draws only the old revision and then the new one, with nothing in between", async () => {
    await open(`model=${COTTAGE}&revisions=no-kitchen-window&step=0&view=nw&labels=0`);
    await drawn();
    // Fingerprint every animation frame of the switch on a small copy of the canvas. A string, so
    // the bundler's helpers stay out of the page.
    await page.evaluate(`(() => {
      const gl = document.querySelector("#container canvas");
      const c = document.createElement("canvas");
      c.width = 120;
      c.height = 80;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      window.__frames = [];
      window.__sampling = true;
      const tick = () => {
        ctx.clearRect(0, 0, 120, 80);
        ctx.drawImage(gl, 0, 0, 120, 80);
        const d = ctx.getImageData(0, 0, 120, 80).data;
        let h = 0;
        for (let i = 0; i < d.length; i++) h = (Math.imul(h, 31) + d[i]) | 0;
        window.__frames.push(h);
        if (window.__sampling) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })()`);
    await drawn();
    await step("ArrowRight");
    await page.waitForTimeout(300);
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __sampling: boolean; __frames: number[] };
      w.__sampling = false;
      return w.__frames;
    });
    const distinct = frames.filter((f, i) => i === 0 || f !== frames[i - 1]);
    // A blank frame while the revision converts, or a half-styled one while its plan style and
    // overlays are applied, would show up as a third picture.
    expect(distinct).toHaveLength(2);
    expect(frames[0]).toBe(distinct[0]);
  }, 120_000);

  it("does not re-apply ?camera= after the camera has moved", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0&camera=16,11,6,5.2,1.5,-4.2`);
    const fromUrl = await canvasPixels();
    await view("w");
    const moved = await canvasPixels();
    expect(samePixels(moved, fromUrl)).toBe(false);
    await choose("rear-extension");
    await choose("");
    expect(samePixels(await canvasPixels(), moved)).toBe(true);
  }, 180_000);

  it("frames the revision's own extent when a view button is chosen after switching", async () => {
    await open(`model=${encodeURIComponent(`${COTTAGE}@rear-extension`)}&view=top&labels=0`);
    const direct = await canvasPixels();
    await open(`model=${COTTAGE}&view=top&labels=0`);
    await choose("rear-extension");
    await view("top");
    expect(samePixels(await canvasPixels(), direct)).toBe(true);
  }, 180_000);

  it("carries the shown storeys and the Ids toggle over", async () => {
    await open(`model=${TWO}&view=top&labels=0&storeys=storey-ground`);
    await page.click("label:has(#ids)");
    await choose("moved");
    expect(new URL(page.url()).searchParams.get("storeys")).toBe("storey-ground");
    expect(await page.getAttribute("#storeys", "data-storey")).toBe("storey-ground");
    expect(await page.isChecked("#ids")).toBe(true);
  }, 120_000);

  it("clears measurements, which belong to the old geometry", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0&style=plan&measure=1`);
    await page.mouse.click(VIEWPORT.width / 2, VIEWPORT.height / 2);
    await page.mouse.click(VIEWPORT.width / 2 + 100, VIEWPORT.height / 2);
    await page.waitForFunction(
      () => (window as { __elmsteadMeasurements?: unknown[] }).__elmsteadMeasurements?.length === 1,
      null,
      { timeout: 10_000 },
    );
    await choose("rear-extension");
    expect(
      await page.evaluate(() => (window as { __elmsteadMeasurements?: unknown[] }).__elmsteadMeasurements?.length ?? 0),
    ).toBe(0);
  }, 120_000);

  it("leaves walk mode", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0&walk=1`);
    expect(await page.isChecked("#walk")).toBe(true);
    await choose("rear-extension");
    expect(await page.isChecked("#walk")).toBe(false);
    expect(modelParam()).toBe(`${COTTAGE}@rear-extension`);
  }, 120_000);
});

describe("revisions stay loaded", () => {
  /** The IFC files the page fetches from now on, by name. */
  function ifcFetches(): string[] {
    const names: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith(".ifc")) names.push(decodeURIComponent(r.url().split("/out/")[1]!).replace(/\.ifc$/, ""));
    });
    return names;
  }

  it("shows a revision seen before without fetching or converting it again", async () => {
    await open(`model=${COTTAGE}&revisions=no-kitchen-window,rear-extension&step=0&view=nw&labels=0`);
    const fetched = ifcFetches();
    await step("ArrowRight");
    await step("ArrowRight");
    await step("ArrowLeft");
    await step("ArrowLeft");
    expect(fetched).toEqual([`${COTTAGE}@no-kitchen-window`, `${COTTAGE}@rear-extension`]);
  }, 180_000);

  it("draws a kept revision exactly as a fresh load, stairs included", async () => {
    await open(`model=${TWO}&view=nw&labels=0`);
    const existing = await canvasPixels();
    await choose("moved");
    const moved = await canvasPixels();
    await choose("");
    expect(samePixels(await canvasPixels(), existing)).toBe(true);
    await choose("moved");
    expect(samePixels(await canvasPixels(), moved)).toBe(true);
  }, 180_000);

  it("lets another model's revisions go when the model changes", async () => {
    await open(`model=${COTTAGE}&view=nw&labels=0`);
    await choose("rear-extension");
    const fetched = ifcFetches();
    await switchModel(PLAIN);
    await switchModel(COTTAGE);
    await choose("rear-extension");
    expect(fetched).toEqual([PLAIN, COTTAGE, `${COTTAGE}@rear-extension`]);
  }, 180_000);
});

describe("revision keyboard shortcut", () => {
  it("steps through the checked revisions without wrapping, keeping the view", async () => {
    await open(`model=${COTTAGE}&revisions=no-kitchen-window,rear-extension&step=0&view=top&labels=0`);
    const existing = await canvasPixels();
    await ignored("ArrowLeft");
    // The shortcut works while a revision tree row has focus.
    await page.focus(EXISTING);
    await step("ArrowRight");
    expect(modelParam()).toBe(`${COTTAGE}@no-kitchen-window`);
    expect(await rowSelected(revisionRow("no-kitchen-window"))).toBe(true);
    await step("ArrowRight");
    expect(modelParam()).toBe(`${COTTAGE}@rear-extension`);
    await ignored("ArrowRight");
    await step("ArrowLeft");
    await step("ArrowLeft");
    expect(modelParam()).toBe(COTTAGE);
    expect(samePixels(await canvasPixels(), existing)).toBe(true);
  }, 180_000);

  it("does nothing while no revision is checked", async () => {
    await open(`model=${COTTAGE}&view=top&labels=0`);
    await ignored("ArrowRight");
    await ignored("ArrowLeft");
  }, 120_000);

  it("steps the revision, not the storey, when the storey selector has focus", async () => {
    await open(`model=${TWO}&revisions=moved&step=0&view=top&labels=0&storeys=storey-ground`);
    await page.focus("#storeys");
    await step("ArrowRight");
    expect(modelParam()).toBe(`${TWO}@moved`);
    expect(await page.getAttribute("#storeys", "data-storey")).toBe("storey-ground");
    expect(new URL(page.url()).searchParams.get("storeys")).toBe("storey-ground");
  }, 120_000);
});

describe("nested revisions", () => {
  /** The revision row's tree node, and the node of the row it is nested in. */
  const parentRow = (rev: string) =>
    page
      .locator(revisionRow(rev))
      .evaluate(
        (button) =>
          button.closest("li.bp6-tree-node")?.parentElement?.closest("li.bp6-tree-node")?.querySelector("button")
            ?.dataset.revision ?? null,
      );

  it("nests a revision's nested revisions beneath it, each row showing its own name", async () => {
    await open(`model=${NESTED}&view=top&labels=0`);
    expect(await revisionNames()).toEqual(["extension", "terrace", "porch"]);
    expect(await parentRow("extension@terrace")).toBe("extension");
    expect(await parentRow("porch")).toBeNull(); // under Existing, which has no data-revision
    expect(await page.getAttribute(revisionRow("extension@terrace"), "title")).toContain("Left / Right");
  }, 120_000);

  it("opens a shared link to a nested revision with every row above it expanded", async () => {
    await open(`model=${encodeURIComponent(`${NESTED}@extension@terrace`)}&view=top&labels=0`);
    expect(await page.locator(revisionRow("extension@terrace")).isVisible()).toBe(true);
    expect(await rowSelected(revisionRow("extension@terrace"))).toBe(true);
    expect(await page.textContent("#status")).toContain(`${NESTED}@extension@terrace.ifc`);
  }, 120_000);

  it("chooses a nested row in place, writing its full name and keeping the camera", async () => {
    await open(`model=${encodeURIComponent(`${NESTED}@extension`)}&view=top&labels=0&storeys=storey-ground`);
    const extension = await canvasPixels();
    await choose("extension@terrace");
    expect(modelParam()).toBe(`${NESTED}@extension@terrace`);
    expect(samePixels(await canvasPixels(), extension)).toBe(false); // the living room window is gone
    await choose("extension");
    expect(samePixels(await canvasPixels(), extension)).toBe(true);
  }, 180_000);

  it("shows an unbuilt parent as a disabled row, and its built child disabled too", async () => {
    await open(`model=${UNBUILT}&view=top&labels=0`);
    expect(await revisionNames()).toEqual(["missing", "child"]);
    expect(await page.isDisabled(revisionRow("missing"))).toBe(true);
    expect(await page.getAttribute(revisionRow("missing"), "title")).toContain("missing is not built");
    expect(await parentRow("missing@child")).toBe("missing");
    expect(await page.isDisabled(revisionRow("missing@child"))).toBe(true);
    expect(await page.isDisabled(`input[data-revision-check="missing@child"]`)).toBe(true);
    await ignored("ArrowRight");
  }, 120_000);
});

describe("stacked revisions", () => {
  const checkbox = (rev: string) => `input[data-revision-check="${rev}"]`;
  const param = (key: string) => new URL(page.url()).searchParams.get(key);
  const isChecked = (rev: string) => page.locator(checkbox(rev)).isChecked();
  const layerKeys = () => page.evaluate(() => window.__elmsteadLayerKeys?.() ?? null);
  const status = () => page.textContent("#status");

  /** Click a revision's checkbox and wait until the stack it makes is drawn. */
  async function toggle(rev: string) {
    const before = await changes();
    await page.click(checkbox(rev));
    await switched(before);
  }

  /** Every element id any model of the stack draws, and the models each id is drawn from. */
  async function drawnFrom() {
    const keys = await layerKeys();
    expect(keys).not.toBeNull();
    const from = new Map<string, string[]>();
    for (const [name, ids] of Object.entries(keys!.drawn))
      for (const id of ids) from.set(id, [...(from.get(id) ?? []), name]);
    return { order: keys!.order, from };
  }

  const pictureOf = (query: string) => async () => {
    await open(query);
    return canvasPixels();
  };

  it("checks revisions in order, keeping the order in the URL and drawing each element once", async () => {
    await open(`model=${STACK}&view=top&labels=0&storeys=storey-ground`);
    await toggle("kitchen");
    await toggle("living");
    expect(param("model")).toBe(STACK);
    expect(param("revisions")).toBe("kitchen,living");
    expect(param("step")).toBeNull();
    expect(await isChecked("kitchen")).toBe(true);
    expect(await isChecked("living")).toBe(true);
    expect(await rowSelected(EXISTING)).toBe(false);
    expect(await status()).toContain(`${STACK}@living.ifc`);
    expect(await status()).toContain(`stacked on ${STACK}: kitchen, living`);

    const { order, from } = await drawnFrom();
    expect(order).toEqual([`${STACK}@living`, `${STACK}@kitchen`, STACK]);
    for (const [id, models] of from) expect(models, `${id} is drawn once`).toHaveLength(1);
    // Each window is removed by one revision and the wall it cuts is drawn from that revision, without it.
    expect(from.has("window-kitchen")).toBe(false);
    expect(from.has("window-living")).toBe(false);
    const cottage = await model("models/examples/example-cottage");
    const hostOf = (id: string) => (cottage.storeys[0]!.openings.find((o) => o.id === id) as { wallId: string }).wallId;
    expect(from.get(hostOf("window-kitchen"))).toEqual([`${STACK}@kitchen`]);
    expect(from.get(hostOf("window-living"))).toEqual([`${STACK}@living`]);
    // The ground is the last applied revision's, which cuts it round its footprint.
    if (from.has(GROUND_ELEMENT_ID)) expect(from.get(GROUND_ELEMENT_ID)).toEqual([`${STACK}@living`]);
    const rest = [...from].filter(
      ([id]) => ![hostOf("window-kitchen"), hostOf("window-living"), GROUND_ELEMENT_ID].includes(id),
    );
    expect(rest.length).toBeGreaterThan(0);
    for (const [, models] of rest) expect(models).toEqual([STACK]);
  }, 180_000);

  it("draws a stack differently from either revision alone, and returns to the picture of one when the other is unchecked", async () => {
    await open(`model=${STACK}&revisions=kitchen&view=top&labels=0&storeys=storey-ground`);
    const alone = await canvasPixels();
    await toggle("living");
    expect(samePixels(await canvasPixels(), alone)).toBe(false);
    await toggle("living");
    expect(param("revisions")).toBe("kitchen");
    expect(samePixels(await canvasPixels(), alone)).toBe(true);
    expect(await layerKeys()).toBeNull();
  }, 180_000);

  it("steps through the checked revisions in the order they were checked, and keeps the step in the URL", async () => {
    const query = "view=top&labels=0&storeys=storey-ground";
    const kitchen = await pictureOf(`model=${STACK}&revisions=kitchen&${query}`)();
    // Existing as stepping reaches it, in the framing of the revisions: a camera that is kept does not re-frame.
    await choose("");
    const existing = await canvasPixels();
    await open(`model=${STACK}&revisions=kitchen,living&${query}`);
    const both = await canvasPixels();
    await step("ArrowLeft");
    expect(param("step")).toBe("1");
    expect(samePixels(await canvasPixels(), kitchen)).toBe(true);
    expect(await isChecked("living")).toBe(true);
    expect(await page.locator(`[data-revision="living"]`).evaluate((b) => b.parentElement?.textContent)).toContain(
      "not applied",
    );
    await step("ArrowLeft");
    expect(param("step")).toBe("0");
    expect(samePixels(await canvasPixels(), existing)).toBe(true);
    await ignored("ArrowLeft");
    await step("ArrowRight");
    await step("ArrowRight");
    expect(param("step")).toBeNull();
    expect(samePixels(await canvasPixels(), both)).toBe(true);
    await ignored("ArrowRight");
  }, 240_000);

  it("restores the step a link asks for", async () => {
    const query = "view=top&labels=0&storeys=storey-ground";
    const rear = await pictureOf(`model=${COTTAGE}&revisions=rear-extension&${query}`)();
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&step=1&${query}`);
    expect(samePixels(await canvasPixels(), rear)).toBe(true);
    expect(param("step")).toBe("1");
  }, 180_000);

  it("opens an old ?model=<model>@<revision> link as that revision checked, and writes the new form", async () => {
    await open(`model=${encodeURIComponent(`${COTTAGE}@rear-extension`)}&view=top&labels=0`);
    expect(param("model")).toBe(COTTAGE);
    expect(param("revisions")).toBe("rear-extension");
    expect(await isChecked("rear-extension")).toBe(true);
    expect(await rowSelected(EXISTING)).toBe(false);
  }, 120_000);

  it("checks the revisions above a nested one, and unchecks those beneath one", async () => {
    await open(`model=${NESTED}&view=top&labels=0`);
    await toggle("extension@terrace");
    expect(param("revisions")).toBe("extension,extension@terrace");
    expect(await isChecked("extension")).toBe(true);
    expect(await layerKeys()).toBeNull(); // the nested IFC already holds its parent's changes
    await toggle("extension");
    expect(param("revisions")).toBeNull();
    expect(await isChecked("extension@terrace")).toBe(false);
    expect(await rowSelected(EXISTING)).toBe(true);
  }, 180_000);

  it("shows Existing again from the Existing row, clearing the stack", async () => {
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&view=top&labels=0`);
    await choose("");
    expect(param("revisions")).toBeNull();
    expect(await isChecked("rear-extension")).toBe(false);
    expect(await rowSelected(EXISTING)).toBe(true);
    expect(await layerKeys()).toBeNull();
  }, 120_000);

  it("shows a revision alone when its name is clicked", async () => {
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&view=top&labels=0`);
    await choose("rear-extension");
    expect(param("revisions")).toBe("rear-extension");
    expect(await isChecked("no-kitchen-window")).toBe(false);
  }, 120_000);

  it("marks the rows and the status line when two revisions change one element, the later winning", async () => {
    await open(`model=${CLASH}&view=top&labels=0`);
    await toggle("a");
    await toggle("b");
    expect(await status()).toContain("clash: window-living.width (a, b: b wins)");
    for (const rev of ["a", "b"])
      expect(await page.locator(`[data-revision="${rev}"]`).evaluate((b) => b.closest("[data-clash]") !== null)).toBe(
        true,
      );
    const { from } = await drawnFrom();
    expect(from.get("window-living")).toEqual([`${CLASH}@b`]);
    await toggle("a");
    expect(await status()).not.toContain("clash:");
    expect(await page.locator(`[data-revision="b"]`).evaluate((b) => b.closest("[data-clash]") !== null)).toBe(false);
  }, 180_000);

  it("draws an element two revisions change in different fields from a composed model, with no clash", async () => {
    await open(`model=${MERGE}&view=top&labels=0`);
    await toggle("wide");
    await toggle("tall");
    const note = await status();
    expect(note).toContain("merged: window-living");
    expect(note).not.toContain("clash:");
    const { from } = await drawnFrom();
    expect(from.get("window-living")).toEqual([`${MERGE}@~merged`]);
  }, 180_000);

  it("reads the plan's labels from the composed stack, not the last revision alone", async () => {
    const labels = () => page.evaluate(() => (window.__elmsteadRoomLabels ?? []).flat().join(" | "));
    // The last applied revision (no-kitchen-window) does not have the lean-to; the one beneath it does.
    await open(`model=${COTTAGE}&revisions=rear-extension,no-kitchen-window&view=top&labels=1`);
    expect(await layerKeys()).not.toBeNull();
    expect(await labels()).toContain("Lean-to");
    await open(`model=${COTTAGE}&view=top&labels=1`);
    expect(await labels()).not.toContain("Lean-to");
  }, 180_000);

  it("names the element under the pointer from whichever layer draws it", async () => {
    await open(`model=${STACK}&revisions=bedroom,bath&view=top&labels=0&storeys=storey-ground&style=plan&ids=1`);
    // The ground slab is drawn by Existing alone: neither revision changes it.
    const { from } = await drawnFrom();
    expect(from.get("slab-ground")).toEqual([STACK]);
    const centre = { x: VIEWPORT.width / 2, y: VIEWPORT.height / 2 };
    await page.mouse.move(4, VIEWPORT.height - 4);
    await page.mouse.move(centre.x, centre.y);
    await page.waitForFunction(() => window.__elmsteadHover !== null, null, { timeout: 15_000 });
    expect(await page.evaluate(() => window.__elmsteadHover)).toMatchObject({ id: "slab-ground" });
  }, 120_000);

  it("draws the constraints of the last applied revision", async () => {
    const withConstraints = async (revisions: string, on: 0 | 1) => {
      await open(`model=${STACK}&revisions=${revisions}&view=top&labels=0&storeys=storey-ground&constraints=${on}`);
      return canvasPixels();
    };
    const [one, none] = [await withConstraints("bedroom", 1), await withConstraints("bedroom", 0)];
    expect(samePixels(one, none)).toBe(false);
    // `bath` is applied last and has no constraints of its own, so none are drawn.
    const stacked = [await withConstraints("bedroom,bath", 1), await withConstraints("bedroom,bath", 0)];
    expect(samePixels(stacked[0]!, stacked[1]!)).toBe(true);
  }, 240_000);

  it("colours the changes of every applied revision in Diff, not only the last", async () => {
    const outlinedChanges = () => page.evaluate(() => window.__elmsteadOutlines?.changed ?? 0);
    const query = "diff=1&view=top&labels=0&storeys=storey-ground";
    await open(`model=${STACK}&revisions=bath&${query}`);
    const alone = await outlinedChanges();
    expect(alone).toBeGreaterThan(0);
    await open(`model=${STACK}&revisions=bedroom,bath&${query}`);
    const diff = await page.evaluate(() => window.__elmsteadDiff);
    expect(diff?.changed).toEqual(expect.arrayContaining(["window-bedroom", "window-bathroom"]));
    // The earlier revision's window is outlined too, though the later revision is the one drawn whole.
    expect(await outlinedChanges()).toBeGreaterThan(alone);
    expect(await layerKeys()).not.toBeNull();
    // Unchecking the later revision leaves only the earlier one's change.
    await toggle("bath");
    expect((await page.evaluate(() => window.__elmsteadDiff))?.changed).toEqual(["window-bedroom"]);
  }, 240_000);

  it("shows one revision at a time while Existing is not built, and says to build it", async () => {
    await open(`model=${NOBASE}&view=top&labels=0`);
    expect(param("revisions")).toBe("a");
    await toggle("b");
    expect(param("revisions")).toBe("b");
    expect(await isChecked("a")).toBe(false);
    expect(await isChecked("b")).toBe(true);
    expect(await status()).toContain(`build ${NOBASE} to stack revisions`);
    // A link that asks for both is cut to the last.
    await open(`model=${NOBASE}&revisions=a,b&view=top&labels=0`);
    expect(param("revisions")).toBe("b");
    expect(await isChecked("a")).toBe(false);
  }, 120_000);

  it("leaves out the revisions a link names that are not built, and says so", async () => {
    await open(`model=${COTTAGE}&revisions=rear-extension,ghost&view=top&labels=0`);
    expect(param("revisions")).toBe("rear-extension");
    expect(await status()).toContain("not built: ghost");
  }, 120_000);

  it("keeps every element drawn once through floor changes", async () => {
    await open(`model=${TWO}&revisions=moved,other&view=top&labels=0`);
    const twoModel = await model("tests/fixtures/two-storey");
    const upper = new Set(twoModel.storeys[1]!.walls.map((w) => w.id));
    const once = async (expectUpper: boolean) => {
      const { from } = await drawnFrom();
      for (const [id, models] of from) expect(models, `${id} is drawn once`).toHaveLength(1);
      expect([...upper].some((id) => from.has(id))).toBe(expectUpper);
      return from;
    };
    const all = await once(true);
    expect(all.get(twoModel.storeys[1]!.walls[0]!.id)).toEqual([`${TWO}@moved`]);
    expect(all.get(twoModel.storeys[1]!.walls[1]!.id)).toEqual([`${TWO}@other`]);
    const storeyChanges = () => page.evaluate(() => window.__elmsteadStoreyChanges ?? 0);
    let n = await storeyChanges();
    await page.focus("#storeys");
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction((b: number) => (window.__elmsteadStoreyChanges ?? 0) > b, n, { timeout: 60_000 });
    await once(false);
    n = await storeyChanges();
    await page.keyboard.press("ArrowUp");
    await page.waitForFunction((b: number) => (window.__elmsteadStoreyChanges ?? 0) > b, n, { timeout: 60_000 });
    await once(true);
  }, 240_000);
});
