/**
 * The viewer MCP bridge end to end: a real Vite dev server and viewer page, driven through the
 * `/__elmstead/rpc` route and the MCP tool handlers (discovery, state, actions, queries, logs,
 * evaluation, screenshots, targeting, reloads, embed mode, the bridge switch and discovery).
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Browser, Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { loadModel } from "../src/backend/cli/load.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { addTo, furnishing, mm, pt, revise } from "../src/backend/model/index.js";
import { callViewer } from "../src/backend/mcp/rpc.js";
import { createToolHandlers, type ToolHandler } from "../src/backend/mcp/tools.js";
import { DISCOVERY_FILE, type PageInfo, type RpcCall, type RpcReply } from "../src/shared/bridge.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import { newViewerPage, VIEWPORT } from "./support/cheap-rendering.js";
import { launchChromium } from "./support/chromium.js";

const MODEL_A = "test-mcp-a";
const MODEL_B = "test-mcp-b";
const MODEL_TWO = "test-mcp-two";
const MODEL_REV = `${MODEL_A}@rev`;

let outDir: string;
let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let page: Page;
let baseUrl = "";
let handlers: Record<string, ToolHandler>;
let tools: Record<string, ToolHandler>;
let cottage: BuildingModel;
let twoStorey: BuildingModel;

function makeConnection() {
  return {
    resolve: () => ({ url: baseUrl.replace(/\/+$/, "") }),
    call: (url: string, call: RpcCall) => callViewer(url, call),
  };
}

async function publish(name: string, m: BuildingModel) {
  writeFileSync(join(outDir, `${name}.building.json`), formatJson(m));
  writeFileSync(join(outDir, `${name}.ifc`), await writeIfc(m, { fileName: `${name}.ifc` }));
}

async function waitReady(p: Page) {
  await p.waitForFunction(() => window.__elmsteadReady || window.__elmsteadError, null, { timeout: 60_000 });
}

async function open(name: string, extra = "", target: Page = page) {
  await target.goto(`${baseUrl}?model=${encodeURIComponent(name)}&view=top${extra}`);
  await waitReady(target);
}

async function rpc(method: string, params?: unknown, extra: Record<string, unknown> = {}): Promise<RpcReply> {
  const response = await fetch(`${baseUrl}__elmstead/rpc`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ method, ...(params !== undefined ? { params } : {}), ...extra }),
  });
  return (await response.json()) as RpcReply;
}

async function pages(): Promise<PageInfo[]> {
  const reply = await rpc("__pages");
  if (!reply.ok) throw new Error("pages failed");
  return (reply.result as { pages: PageInfo[] }).pages;
}

async function waitPages(count: number, timeoutMs = 10_000): Promise<PageInfo[]> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const list = await pages();
    if (list.length === count) return list;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`pages never reached ${count}: ${JSON.stringify(await pages())}`);
}

async function waitPageModel(model: string, timeoutMs = 10_000): Promise<PageInfo[]> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const list = await pages();
    if (list.length === 1 && list[0]!.model === model) return list;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`page model never became ${model}: ${JSON.stringify(await pages())}`);
}

function textOf(result: { content: { type: string; text?: string }[] }): Record<string, unknown> {
  const item = result.content.find((c) => c.type === "text");
  return JSON.parse(item?.text ?? "null") as Record<string, unknown>;
}

async function freePort(): Promise<number> {
  const probe = createNetServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const address = probe.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

beforeAll(async () => {
  browser = await launchChromium();
  outDir = mkdtempSync(join(tmpdir(), "elmstead-mcp-"));
  process.env.ELMSTEAD_OUT_DIR = outDir;
  delete process.env.ELMSTEAD_VIEWER_URL;
  const loadedCottage = await loadModel("models/examples/example-cottage");
  if (!loadedCottage.ok) throw new Error(loadedCottage.issues.map((i) => i.message).join("\n"));
  cottage = loadedCottage.value.model;
  cottage.storeys = [cottage.storeys[0]!];
  const loadedTwo = await loadModel("tests/fixtures/two-storey");
  if (!loadedTwo.ok) throw new Error(loadedTwo.issues.map((i) => i.message).join("\n"));
  twoStorey = loadedTwo.value.model;
  await publish(MODEL_A, cottage);
  const other = structuredClone(cottage);
  other.storeys[0]!.slabs.find((slab) => slab.id === "slab-ground")!.name = "Ground floor slab B";
  await publish(MODEL_B, other);
  await publish(MODEL_TWO, twoStorey);
  const storey = cottage.storeys[0]!.id;
  const revised = revise(cottage, [
    addTo(storey, { furnishings: [furnishing("mcp-chair", "chair", pt(mm(3000), mm(2000)))] }),
  ]);
  await publish(MODEL_REV, revised);
  server = await createServer({
    configFile: "src/frontend/vite/vite.config.ts",
    server: { port: 0 },
    logLevel: "error",
  });
  await server.listen();
  baseUrl = server.resolvedUrls!.local[0]!;
  page = await newViewerPage(browser, VIEWPORT);
  handlers = createToolHandlers(makeConnection());
  tools = handlers;
}, 90_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  delete process.env.ELMSTEAD_OUT_DIR;
  if (outDir) rmSync(outDir, { recursive: true, force: true });
}, 60_000);

describe("viewer MCP bridge", () => {
  it("registers the page with its model and answers viewer_state", async () => {
    await open(MODEL_A);
    const list = await waitPages(1);
    expect(list[0]!.url).toContain(`model=${MODEL_A}`);
    expect(list[0]!.model).toBe(MODEL_A);
    const result = await tools.viewer_state!({});
    expect(result.isError).toBeUndefined();
    const state = textOf(result);
    expect(state.connected).toBe(true);
    expect(state.client).toBe(list[0]!.client);
    expect(state.pages).toEqual(list);
    expect(state.apiReady).toBe(true);
    expect(state.hidden).toBe(false);
    expect((state.state as { model: string; style: string }).model).toBe(MODEL_A);
    expect((state.state as { style: string }).style).toBe("plan");
    const info = state.renderInfo as { style: string; camera: { position: number[]; orthographic: boolean } };
    expect(info.style).toBe("plan");
    expect(info.camera.position).toHaveLength(3);
    expect(state.url).toContain(`model=${MODEL_A}`);
  }, 60_000);

  it("applies viewer_act changes, returns the fresh state and flushes the URL", async () => {
    const elevation = await tools.viewer_act!({ action: "chooseView", args: { view: "front" } });
    expect(elevation.isError).toBeUndefined();
    expect(String(textOf(elevation).url)).toContain("camera=");
    const view = await tools.viewer_act!({ action: "chooseView", args: { view: "nw" } });
    expect(view.isError).toBeUndefined();
    const afterView = textOf(view);
    expect(String(afterView.url)).toContain("camera=");
    const style = await tools.viewer_act!({ action: "chooseStyle", args: { id: "ifc" } });
    expect((textOf(style).state as { style: string }).style).toBe("ifc");
    expect((textOf(style).renderInfo as { style: string }).style).toBe("ifc");
    const camera = await tools.viewer_act!({
      action: "setCamera",
      args: { spec: "5,4,6,3,1,2,1", projection: "orthographic" },
    });
    const cameraState = textOf(camera);
    expect((cameraState.state as { orthographic: boolean }).orthographic).toBe(true);
    expect((cameraState.renderInfo as { camera: { orthographic: boolean } }).camera.orthographic).toBe(true);
    expect(String(cameraState.url)).toContain("proj=ortho");
    expect(String(cameraState.url)).toContain("camera=");
    const perspective = await tools.viewer_act!({ action: "toggleOrthographic" });
    expect(perspective.isError).toBeUndefined();
    const perspState = textOf(perspective);
    expect((perspState.state as { orthographic: boolean }).orthographic).toBe(false);
    expect(String(perspState.url)).not.toContain("proj=ortho");
    expect(String(perspState.url)).toContain("camera=");
  }, 60_000);

  it("rejects unknown actions, positional arguments and invalid arguments", async () => {
    const unknown = await rpc("viewer_act", { action: "explode" });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error.code).toBe("unknown-action");
      expect(unknown.error.message).toContain("chooseView");
    }
    const positional = await rpc("viewer_act", { action: "setStoreys", args: [["storey-ground"]] });
    expect(positional.ok).toBe(false);
    if (!positional.ok) {
      expect(positional.error.code).toBe("bad-args");
      expect(positional.error.message).toContain("setStoreys(ids: array)");
    }
    const invalid = await rpc("viewer_act", { action: "chooseStyle", args: { id: "vaporwave" } });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.code).toBe("bad-args");
    const unknownModel = await rpc("viewer_act", { action: "chooseModel", args: { model: "no-such-model" } });
    expect(unknownModel.ok).toBe(false);
    if (!unknownModel.ok) {
      expect(unknownModel.error.code).toBe("bad-args");
      expect(unknownModel.error.message).toContain(MODEL_A);
    }
    const unknownRevision = await rpc("viewer_act", { action: "applyRevisionChoice", args: { rev: "no-such-rev" } });
    expect(unknownRevision.ok).toBe(false);
    if (!unknownRevision.ok) expect(unknownRevision.error.code).toBe("bad-args");
    const unknownStorey = await rpc("viewer_act", { action: "applyStoreyChoice", args: { topId: "no-such-storey" } });
    expect(unknownStorey.ok).toBe(false);
    if (!unknownStorey.ok) {
      expect(unknownStorey.error.code).toBe("bad-args");
      expect(unknownStorey.error.message).toContain(cottage.storeys[0]!.id);
    }
    const unknownReload = await rpc("viewer_act", { action: "reloadModel", args: { name: "no-such-ifc" } });
    expect(unknownReload.ok).toBe(false);
    if (!unknownReload.ok) {
      expect(unknownReload.error.code).toBe("page-error");
      expect(unknownReload.error.message).toContain("unknown model or revision");
      expect(unknownReload.error.message).toContain(MODEL_A);
    }
    const unknownFly = await rpc("viewer_act", {
      action: "flyToChange",
      args: { id: "no-such-change", status: "added", storey: cottage.storeys[0]!.id },
    });
    expect(unknownFly.ok).toBe(false);
    if (!unknownFly.ok) expect(unknownFly.error.code).toBe("bad-args");
  }, 30_000);

  it("answers queries: elements, element, layers, labels, constraints, pick", async () => {
    await open(MODEL_A);
    const elements = await rpc("viewer_query", { kind: "elements", elementKind: "wall" });
    expect(elements.ok).toBe(true);
    if (!elements.ok) return;
    const walls = (elements.result as { elements: { id: string; kind: string; storey: string }[] }).elements;
    expect(walls.length).toBeGreaterThan(0);
    expect(walls.every((e) => e.kind === "wall" && e.storey === cottage.storeys[0]!.id)).toBe(true);
    const wall = walls[0]!;
    const detail = await rpc("viewer_query", { kind: "element", id: wall.id });
    expect(detail.ok).toBe(true);
    if (detail.ok) {
      const info = detail.result as { element: { id: string }; drawn: boolean; storey: string };
      expect(info.element.id).toBe(wall.id);
      expect(info.storey).toBe(wall.storey);
      expect(info.drawn).toBe(true);
    }
    const missing = await rpc("viewer_query", { kind: "element", id: "no-such-element" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe("not-found");

    const layers = await rpc("viewer_query", { kind: "layers", layer: MODEL_A });
    expect(layers.ok).toBe(true);
    if (layers.ok) {
      const info = layers.result as { layers: { model: string; ids: string[] }[] };
      expect(info.layers).toHaveLength(1);
      expect(info.layers[0]!.ids).toContain(wall.id);
    }

    const labels = await rpc("viewer_query", { kind: "labels", labelKind: "room" });
    expect(labels.ok).toBe(true);
    if (labels.ok) {
      const rows = (labels.result as { labels: { kind: string }[] }).labels;
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.kind === "room")).toBe(true);
    }

    const constraints = await rpc("viewer_query", { kind: "constraints" });
    expect(constraints.ok).toBe(true);

    // Pick: scan for a hit, and the top-left corner is empty space.
    let hit: { id: string; name: string | null } | null = null;
    for (let y = 60; y <= VIEWPORT.height - 60 && !hit; y += 40) {
      for (let x = 60; x <= VIEWPORT.width - 60; x += 40) {
        const reply = await rpc("viewer_query", { kind: "pick", x, y });
        if (!reply.ok) continue;
        hit = (reply.result as { hit: { id: string; name: string | null } | null }).hit;
        if (hit) break;
      }
    }
    expect(hit).not.toBeNull();
    const outside = await rpc("viewer_query", { kind: "pick", x: -5000, y: -5000 });
    expect(outside.ok && (outside.result as { hit: null }).hit).toBeNull();

    const badKind = await rpc("viewer_query", { kind: "everything" });
    expect(badKind.ok).toBe(false);
    if (!badKind.ok) {
      expect(badKind.error.code).toBe("unknown-query");
      expect(badKind.error.message).toContain("constraints");
    }
  }, 120_000);

  it("sets a storey list, rejects unknown storeys and reports elements on hidden storeys as not drawn", async () => {
    await open(MODEL_TWO);
    const storeys = [...twoStorey.storeys].sort((a, b) => a.elevation - b.elevation);
    const ground = storeys[0]!.id;
    const upper = storeys[1]!.id;
    const upperWalls = await rpc("viewer_query", { kind: "elements", elementKind: "wall", storey: upper });
    expect(upperWalls.ok).toBe(true);
    if (!upperWalls.ok) return;
    const wall = (upperWalls.result as { elements: { id: string }[] }).elements[0]!;
    const shown = await tools.viewer_act!({ action: "setStoreys", args: { ids: [ground] } });
    expect(shown.isError).toBeUndefined();
    expect(String(textOf(shown).url)).toContain(`storeys=${ground}`);
    const detail = await rpc("viewer_query", { kind: "element", id: wall.id });
    expect(detail.ok).toBe(true);
    if (detail.ok) expect((detail.result as { drawn: boolean }).drawn).toBe(false);
    const unknown = await rpc("viewer_act", { action: "setStoreys", args: { ids: ["no-such-storey"] } });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error.code).toBe("page-error");
      expect(unknown.error.message).toContain(ground);
      expect(unknown.error.message).toContain(upper);
    }
    const all = await tools.viewer_act!({ action: "setStoreys", args: { ids: [] } });
    expect(all.isError).toBeUndefined();
    expect(String(textOf(all).url)).not.toContain("storeys=");
  }, 90_000);

  it("returns diff data in Diff mode and filters it by status", async () => {
    await open(MODEL_REV, "&diff=1");
    const listed = await waitPageModel(MODEL_REV);
    expect(listed[0]!.model).toBe(MODEL_REV);
    const reply = await rpc("viewer_query", { kind: "diff", status: "added" });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const info = reply.result as { active: boolean; ids: { added: string[]; changed: string[]; removed: string[] } };
    expect(info.active).toBe(true);
    expect(info.ids.added).toContain("mcp-chair");
    expect(info.ids.changed).toEqual([]);
    expect(info.ids.removed).toEqual([]);
    const off = await rpc("viewer_query", { kind: "diff" });
    expect(off.ok && (off.result as { active: boolean }).active).toBe(true);
    await open(MODEL_A);
    const inactive = await rpc("viewer_query", { kind: "diff" });
    expect(inactive.ok && (inactive.result as { active: boolean }).active).toBe(false);
  }, 90_000);

  it("reads console logs, filters since, truncates by limit and clears with rising sequence numbers", async () => {
    await open(MODEL_A);
    await page.evaluate(() => {
      console.warn("mcp-log-one");
      console.error("mcp-log-two");
      console.log("mcp-log-three");
    });
    const all = await rpc("viewer_logs", { limit: 200 });
    expect(all.ok).toBe(true);
    if (!all.ok) return;
    const entries = (all.result as { entries: { seq: number; level: string; text: string }[] }).entries;
    const one = entries.find((e) => e.text === "mcp-log-one");
    const two = entries.find((e) => e.text === "mcp-log-two");
    const three = entries.find((e) => e.text === "mcp-log-three");
    expect(one?.level).toBe("warn");
    expect(two?.level).toBe("error");
    expect(three?.level).toBe("log");
    expect(three!.seq).toBeGreaterThan(two!.seq);

    const since = await rpc("viewer_logs", { since: two!.seq, limit: 200 });
    if (since.ok) {
      const later = (since.result as { entries: { seq: number }[] }).entries;
      expect(later.every((e) => e.seq > two!.seq)).toBe(true);
      expect(later.some((e) => e.seq === three!.seq)).toBe(true);
    }
    const limited = await rpc("viewer_logs", { limit: 1 });
    if (limited.ok) {
      const result = limited.result as { entries: { seq: number }[]; truncated: boolean; hint?: string };
      expect(result.entries).toHaveLength(1);
      expect(result.truncated).toBe(true);
      expect(result.hint).toContain("limit");
    }
    const cleared = await rpc("viewer_logs", { clear: true });
    expect(cleared.ok && (cleared.result as { entries: unknown[] }).entries.length).toBeGreaterThan(0);
    const empty = await rpc("viewer_logs", {});
    expect(empty.ok && (empty.result as { entries: unknown[] }).entries).toEqual([]);
    await page.evaluate(() => console.log("mcp-log-after"));
    const next = await rpc("viewer_logs", {});
    if (next.ok) {
      const entry = (next.result as { entries: { seq: number; text: string }[] }).entries[0]!;
      expect(entry.text).toBe("mcp-log-after");
      expect(entry.seq).toBeGreaterThan(three!.seq);
    }
  }, 90_000);

  it("evaluates code with store, api and inspect, handles throws and timeouts and stays reachable", async () => {
    const value = await tools.viewer_eval!({
      code: "return { model: store.model, api: typeof api?.chooseStyle, inspect: typeof inspect?.pick };",
    });
    expect(value.isError).toBeUndefined();
    expect(textOf(value).value).toEqual({ model: MODEL_A, api: "function", inspect: "function" });
    const awaited = await rpc("viewer_eval", { code: "const n = await Promise.resolve(40); return n + 2;" });
    expect(awaited.ok && awaited.result).toEqual({ value: 42 });
    const failed = await rpc("viewer_eval", { code: 'throw new Error("mcp-boom");' });
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.error.code).toBe("page-error");
      expect(failed.error.message).toBe("mcp-boom");
      expect(failed.error.stack).toContain("mcp-boom");
    }
    const large = await rpc("viewer_eval", { code: 'return "x".repeat(20000);' });
    expect(large.ok).toBe(true);
    if (large.ok) {
      const result = large.result as { value: string; truncated?: boolean };
      expect(result.truncated).toBe(true);
      expect(result.value.length).toBeLessThan(20000);
    }
    const timedOut = await rpc("viewer_eval", { code: "await new Promise(() => {});" }, { timeoutMs: 400 });
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) expect(timedOut.error.code).toBe("timeout");
    const still = await rpc("viewer_state", {});
    expect(still.ok).toBe(true);
  }, 60_000);

  it("captures the canvas as a PNG and scales it to maxDimension", async () => {
    await open(MODEL_A, "&style=ifc");
    const shot = await tools.viewer_screenshot!({});
    expect(shot.isError).toBeUndefined();
    expect(shot.content[0]).toMatchObject({ type: "image", mimeType: "image/png" });
    const png = (shot.content[0] as { data: string }).data;
    expect(Buffer.from(png, "base64").subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    const meta = JSON.parse((shot.content[1] as { text: string }).text) as {
      width: number;
      height: number;
      scaled: boolean;
      hidden: boolean;
    };
    expect(meta.width).toBe(VIEWPORT.width);
    expect(meta.height).toBe(VIEWPORT.height);
    expect(meta.scaled).toBe(false);
    expect(meta.hidden).toBe(false);

    const small = await tools.viewer_screenshot!({ maxDimension: 200 });
    const smallMeta = JSON.parse((small.content[1] as { text: string }).text) as {
      width: number;
      height: number;
      scaled: boolean;
    };
    expect(smallMeta.scaled).toBe(true);
    expect(Math.max(smallMeta.width, smallMeta.height)).toBe(200);
  }, 60_000);

  it("treats a hidden page like reduced motion and notes hidden screenshots", async () => {
    await open(MODEL_A);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      window.requestAnimationFrame = () => 0;
    });
    const styled = await tools.viewer_act!({ action: "chooseStyle", args: { id: "ifc" } });
    expect(styled.isError).toBeUndefined();
    const result = textOf(styled);
    expect(result.hidden).toBe(true);
    expect((result.state as { style: string }).style).toBe("ifc");
    const shot = await tools.viewer_screenshot!({});
    expect(shot.isError).toBeUndefined();
    const meta = JSON.parse((shot.content[1] as { text: string }).text) as { hidden: boolean; note?: string };
    expect(meta.hidden).toBe(true);
    expect(meta.note).toContain("hidden");
  }, 60_000);

  it("reports no page or no viewer without erroring viewer_state, and targets named clients", async () => {
    const second = await newViewerPage(browser!, VIEWPORT);
    try {
      await open(MODEL_TWO, "", second);
      const list = await waitPages(2);
      const firstClient = list.find((p) => p.model === MODEL_A)!.client;
      const secondClient = list.find((p) => p.model === MODEL_TWO)!.client;
      const defaultState = textOf(await tools.viewer_state!({}));
      expect(defaultState.client).toBe(secondClient);
      expect((defaultState.state as { model: string }).model).toBe(MODEL_TWO);
      const named = textOf(await tools.viewer_state!({ client: firstClient }));
      expect(named.client).toBe(firstClient);
      expect((named.state as { model: string }).model).toBe(MODEL_A);
      const unknown = textOf(await tools.viewer_state!({ client: "page-999" }));
      expect(unknown.connected).toBe(false);
      expect(String(unknown.hint)).toContain("no viewer page");
    } finally {
      await second.close();
    }
    await waitPages(1);

    await page.goto("about:blank");
    await waitPages(0);
    const disconnected = await tools.viewer_state!({});
    expect(disconnected.isError).toBeUndefined();
    expect(textOf(disconnected).connected).toBe(false);
    expect(String(textOf(disconnected).hint)).toContain("npm run view");
    const act = await tools.viewer_act!({ action: "toggleLabels" });
    expect(act.isError).toBe(true);
    expect((textOf(act).error as { code: string }).code).toBe("no-page");
    expect((textOf(act).error as { message: string }).message).toContain("localhost:");
  }, 90_000);

  it("re-registers after a reload and treats the old client id as unknown", async () => {
    await open(MODEL_A);
    const before = await waitPages(1);
    const oldClient = before[0]!.client;
    await page.reload();
    await waitReady(page);
    let after = before;
    for (let i = 0; i < 100 && ((after = await pages()), after[0]?.client === oldClient || after.length !== 1); i++)
      await new Promise((resolve) => setTimeout(resolve, 50));
    expect(after).toHaveLength(1);
    expect(after[0]!.client).not.toBe(oldClient);
    expect(after[0]!.model).toBe(MODEL_A);
    const stale = await rpc("viewer_state", {}, { client: oldClient });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe("unknown-client");
  }, 90_000);

  it("keeps a failed viewer connected and reports its error in viewer_state", async () => {
    const broken = await newViewerPage(browser!, VIEWPORT);
    try {
      await broken.goto(`${baseUrl}?model=missing-model&view=top`);
      await broken.waitForFunction(() => window.__elmsteadError, null, { timeout: 60_000 });
      let list: PageInfo[] = [];
      const started = Date.now();
      while (Date.now() - started < 10_000) {
        list = await pages();
        if (list.some((p) => p.url.includes("missing-model"))) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const client = list.find((p) => p.url.includes("missing-model"))!.client;
      const result = textOf(await tools.viewer_state!({ client }));
      expect(result.connected).toBe(true);
      expect(String((result.state as { error: string }).error).length).toBeGreaterThan(0);
      const query = await rpc("viewer_query", { kind: "elements" }, { client });
      expect(query.ok).toBe(false);
      if (!query.ok) expect(query.error.code).toBe("not-ready");
      const act = await rpc("viewer_act", { action: "chooseStyle", args: { id: "ifc" } }, { client });
      expect(act.ok).toBe(false);
      if (!act.ok) expect(act.error.code).toBe("not-ready");
      // A model-loading action recovers the failed viewer.
      const recovered = await rpc("viewer_act", { action: "chooseModel", args: { model: MODEL_A } }, { client });
      expect(recovered.ok).toBe(true);
      if (recovered.ok) {
        const state = (recovered.result as { state: { ready: boolean; error: unknown } }).state;
        expect(state.ready).toBe(true);
        expect(state.error).toBeNull();
      }
      const afterRecovery = await rpc("viewer_query", { kind: "elements", limit: 1 }, { client });
      expect(afterRecovery.ok).toBe(true);
    } finally {
      await broken.close();
    }
    const started = Date.now();
    while (Date.now() - started < 10_000) {
      if (!(await pages()).some((p) => p.url.includes("missing-model"))) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect((await pages()).some((p) => p.url.includes("missing-model"))).toBe(false);
  }, 60_000);

  it("does not register an embed-mode page", async () => {
    await open(MODEL_A);
    await waitPages(1);
    const embed = await newViewerPage(browser!, VIEWPORT);
    try {
      await open(MODEL_A, "&embed=1", embed);
      await new Promise((resolve) => setTimeout(resolve, 300));
      const list = await pages();
      expect(list).toHaveLength(1);
      expect(list[0]!.url).not.toContain("embed");
    } finally {
      await embed.close();
    }
  }, 60_000);

  it("starts no bridge when ELMSTEAD_BRIDGE=0", async () => {
    const previous = process.env.ELMSTEAD_BRIDGE;
    process.env.ELMSTEAD_BRIDGE = "0";
    let offServer: ViteDevServer | undefined;
    try {
      offServer = await createServer({
        configFile: "src/frontend/vite/vite.config.ts",
        server: { port: 0 },
        logLevel: "error",
      });
      await offServer.listen();
      const url = offServer.resolvedUrls!.local[0]!;
      const response = await fetch(`${url}__elmstead/rpc`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "__pages" }),
      });
      expect(response.status).not.toBe(200);
      const record = join(outDir, DISCOVERY_FILE);
      expect(existsSync(record)).toBe(false);
    } finally {
      await offServer?.close();
      if (previous === undefined) delete process.env.ELMSTEAD_BRIDGE;
      else process.env.ELMSTEAD_BRIDGE = previous;
    }
  }, 60_000);

  it("writes a loopback discovery record when listening on a fixed port and removes it on close", async () => {
    const port = await freePort();
    let fixed: ViteDevServer | undefined;
    try {
      fixed = await createServer({
        configFile: "src/frontend/vite/vite.config.ts",
        server: { port, strictPort: true },
        logLevel: "error",
      });
      await fixed.listen();
      const recordPath = join(outDir, DISCOVERY_FILE);
      const started = Date.now();
      while (!existsSync(recordPath) && Date.now() - started < 10_000)
        await new Promise((resolve) => setTimeout(resolve, 50));
      expect(existsSync(recordPath)).toBe(true);
      const record = JSON.parse(readFileSync(recordPath, "utf8")) as { url: string };
      expect(record.url).toBe(`http://localhost:${port}`);
      // A second fixed-port server takes over the record; closing it restores the first's while alive.
      const port2 = await freePort();
      const second = await createServer({
        configFile: "src/frontend/vite/vite.config.ts",
        server: { port: port2, strictPort: true },
        logLevel: "error",
      });
      await second.listen();
      const recordFor = async (want: string): Promise<void> => {
        const started = Date.now();
        while (Date.now() - started < 10_000) {
          try {
            const current = JSON.parse(readFileSync(recordPath, "utf8")) as { url: string };
            if (current.url === want) return;
          } catch {
            // The file may be momentarily missing.
          }
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        throw new Error(`record never became ${want}`);
      };
      await recordFor(`http://localhost:${port2}`);
      await second.close();
      await recordFor(`http://localhost:${port}`);
      // An ephemeral server sharing this output directory must not remove the record when it closes.
      const ephemeral = await createServer({
        configFile: "src/frontend/vite/vite.config.ts",
        server: { port: 0 },
        logLevel: "error",
      });
      await ephemeral.listen();
      await ephemeral.close();
      expect(existsSync(recordPath)).toBe(true);
    } finally {
      await fixed?.close();
    }
    expect(existsSync(join(outDir, DISCOVERY_FILE))).toBe(false);
  }, 60_000);
});
