/**
 * Embed mode (`?embed=1`): the viewer in a frame of another page, which chooses the model with a
 * message and hears which models are built. Also the extra allowed host names,
 * `ELMSTEAD_VIEWER_HOSTS`. See src/frontend/lib/embed.ts.
 */
import { request } from "node:http";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Frame, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { loadModel } from "../src/backend/cli/load.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { remove, revise } from "../src/backend/model/index.js";
import type { ModelsMessage } from "../src/frontend/lib/embed.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { withoutAntialiasing } from "./support/cheap-rendering.js";

declare global {
  interface Window {
    __messages?: ModelsMessage[];
    __sentinel?: number;
  }
}

const HOUSE = "test-embed-house";
const IDEA = `${HOUSE}@idea`;

// Each test loads the viewer in a frame; under the full suite's other WebGL tests that can take
// well over vitest's 5 s default.
vi.setConfig({ testTimeout: 120_000 });

let outDir: string;
let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let page: Page;
let baseUrl = "";
let cottage: BuildingModel;

async function publish(name: string, m: BuildingModel) {
  writeFileSync(join(outDir, `${name}.building.json`), formatJson(m));
  writeFileSync(join(outDir, `${name}.ifc`), await writeIfc(m, { fileName: `${name}.ifc` }));
}

async function ready(target: Page | Frame) {
  await target.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
  const failed = await target.evaluate(() => window.__elmsteadError);
  if (failed) throw new Error(`viewer failed: ${failed}`);
}

/** A parent page holding the viewer in a frame, recording the messages the viewer posts. */
async function embed(query: string): Promise<Frame> {
  await page.setContent(
    `<script>window.__messages = []; addEventListener("message", (e) => window.__messages.push(e.data));</script>
     <iframe id="viewer" src="${baseUrl}?embed=1&${query}" style="width:1000px;height:700px;border:0"></iframe>`,
  );
  const handle = await page.waitForSelector("#viewer");
  const frame = (await handle.contentFrame())!;
  await ready(frame);
  return frame;
}

/** The latest model list the viewer posted to the parent. */
const lastList = () => page.evaluate(() => window.__messages!.filter((m) => m.type === "elmstead:models").at(-1));

const waitForList = (check: string) =>
  page.waitForFunction(
    (fn) => new Function("m", `return ${fn}`)(window.__messages!.filter((m) => m.type === "elmstead:models").at(-1)),
    check,
    { timeout: 30_000 },
  );

const show = (model: string, diff?: boolean) =>
  page.evaluate(
    ([model, diff]) =>
      document
        .querySelector<HTMLIFrameElement>("#viewer")!
        .contentWindow!.postMessage({ type: "elmstead:show", model, ...(diff === undefined ? {} : { diff }) }, "*"),
    [model, diff] as const,
  );

const shownIn = (frame: Frame) => frame.evaluate(() => new URLSearchParams(location.search).get("model"));

beforeAll(async () => {
  browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  outDir = mkdtempSync(join(tmpdir(), "elmstead-embed-"));
  process.env.ELMSTEAD_OUT_DIR = outDir;
  process.env.ELMSTEAD_VIEWER_HOSTS = "chat.example.test";
  const r = await loadModel("models/examples/example-cottage");
  if (!r.ok) throw new Error("cottage did not load");
  cottage = r.value.model;
  await publish(HOUSE, cottage);
  await publish(IDEA, revise(cottage, [remove("window-kitchen")]));
  server = await createServer({
    configFile: "src/frontend/vite/vite.config.ts",
    server: { port: 0 },
    logLevel: "error",
  });
  await server.listen();
  baseUrl = server.resolvedUrls!.local[0]!;
  page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
  await withoutAntialiasing(page);
}, 120_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  delete process.env.ELMSTEAD_OUT_DIR;
  delete process.env.ELMSTEAD_VIEWER_HOSTS;
  if (outDir) rmSync(outDir, { recursive: true, force: true });
}, 60_000);

describe("embed mode", () => {
  it("keeps the model picker in a viewer opened on its own, even with ?embed=1", async () => {
    await page.goto(`${baseUrl}?embed=1&model=${HOUSE}`);
    await ready(page);
    expect(await page.isVisible("#model")).toBe(true);
    expect(await page.isVisible('button[data-state="existing"]')).toBe(true);
  });

  it("hides the model picker but keeps the revision tree when embedded, starting from the URL's model and Diff", async () => {
    const frame = await embed(`model=${IDEA}&diff=1`);
    expect(await frame.isVisible("#model")).toBe(false);
    expect(await frame.isVisible('button[data-state="existing"]')).toBe(true);
    expect(await shownIn(frame)).toBe(IDEA);
    expect(await frame.isChecked("#diff")).toBe(true);
  });

  it("tells the embedding page which models are built and which is shown", async () => {
    await embed(`model=${HOUSE}`);
    await waitForList("m !== undefined");
    expect(await lastList()).toMatchObject({
      models: expect.arrayContaining([HOUSE, IDEA]),
      shown: HOUSE,
      diff: false,
    });
  });

  it("switches base → revision → Diff → base on the embedding page's messages, without a reload", async () => {
    const frame = await embed(`model=${HOUSE}`);
    await frame.evaluate(() => (window.__sentinel = 1));
    await show(IDEA);
    await frame.waitForFunction((n) => new URLSearchParams(location.search).get("model") === n, IDEA);
    await show(IDEA, true);
    await frame.waitForFunction(() => new URLSearchParams(location.search).get("diff") === "1");
    await waitForList(`m.shown === "${IDEA}" && m.diff === true`);
    await show(HOUSE, false);
    await waitForList(`m.shown === "${HOUSE}" && m.diff === false`);
    expect(await shownIn(frame)).toBe(HOUSE);
    expect(await frame.isChecked("#diff")).toBe(false);
    expect(await frame.evaluate(() => window.__sentinel)).toBe(1);
  });

  it("tells the embedding page when a revision is chosen in the viewer's own revision tree", async () => {
    const frame = await embed(`model=${HOUSE}`);
    await waitForList(`m.shown === "${HOUSE}"`);
    await frame.click('button[data-revision="idea"]');
    await waitForList(`m.shown === "${IDEA}"`);
    await frame.click('button[data-state="existing"]');
    await waitForList(`m.shown === "${HOUSE}"`);
  });

  it("ignores a message from another window, and a model that is not built", async () => {
    const frame = await embed(`model=${HOUSE}`);
    await frame.evaluate((m) => window.postMessage({ type: "elmstead:show", model: m }, "*"), IDEA);
    await show(`${HOUSE}@nowhere`);
    await frame.waitForTimeout(1500);
    expect(await shownIn(frame)).toBe(HOUSE);
  });

  it("sends the list again when a new revision is built", async () => {
    await embed(`model=${HOUSE}`);
    await waitForList("m !== undefined");
    await publish(`${HOUSE}@later`, revise(cottage, [remove("window-living")]));
    await waitForList(`m.models.includes("${HOUSE}@later")`);
  });
});

describe("ELMSTEAD_VIEWER_HOSTS", () => {
  const status = (host: string) =>
    new Promise<number>((resolve, reject) => {
      const url = new URL(baseUrl);
      const req = request({ host: url.hostname, port: url.port, path: "/", headers: { host } }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on("error", reject);
      req.end();
    });

  it("serves a listed host name and refuses an unlisted one", async () => {
    expect(await status("chat.example.test")).toBe(200);
    expect(await status("elsewhere.example.test")).toBe(403);
  });
});
