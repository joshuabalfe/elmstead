/**
 * The dev and preview routes: model list, IFCs, WASM, 404s and request confinement.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import rearExtension from "../models/examples/example-cottage/revisions/rear-extension.js";
import { IFC_EVENT } from "../src/frontend/lib/ifc-event.js";
import { elmstead, ifcModelName, selectableModels, type ElmsteadPluginOptions } from "../src/frontend/vite/plugin.js";

type Handler = (req: IncomingMessage, res: ServerResponse, next: () => void) => void;
type WatcherCallback = (file: string) => void;
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

function tempDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-plugin-"));
  for (const [name, contents] of Object.entries(files)) writeFileSync(join(dir, name), contents);
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function install(hook: unknown, server: unknown): void {
  if (typeof hook === "function") return (hook as (server: unknown) => void)(server);
  if (hook && typeof hook === "object" && "handler" in hook) {
    return (hook as { handler: (server: unknown) => void }).handler(server);
  }
  throw new Error("plugin hook is not installable");
}

function handlers(options: ElmsteadPluginOptions): Record<"dev" | "preview", Handler> {
  const plugin = elmstead(options);
  const dev: Handler[] = [];
  const preview: Handler[] = [];

  install(plugin.configureServer, {
    middlewares: { use: (handler: Handler) => dev.push(handler) },
    watcher: { add() {}, on() {} },
    hot: { send() {} },
  });
  install(plugin.configurePreviewServer, {
    middlewares: { use: (handler: Handler) => preview.push(handler) },
  });

  if (!dev[0] || !preview[0]) throw new Error("middleware not installed");
  return { dev: dev[0], preview: preview[0] };
}

/** Install the dev plugin and capture the watcher callbacks and the events it sends. */
function watcher(out: string): { events: Map<string, WatcherCallback[]>; sent: unknown[][] } {
  const events = new Map<string, WatcherCallback[]>();
  const sent: unknown[][] = [];
  install(elmstead({ out, wasmDir: tempDir({}) }).configureServer, {
    middlewares: { use() {} },
    watcher: {
      add() {},
      on(event: string, callback: WatcherCallback) {
        events.set(event, [...(events.get(event) ?? []), callback]);
      },
    },
    hot: {
      send(...args: unknown[]) {
        sent.push(args);
      },
    },
  });
  return { events, sent };
}

async function listen(handler: Handler): Promise<string> {
  const server = createServer((req, res) =>
    handler(req, res, () => {
      res.statusCode = 418;
      res.end("next");
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("server has no port");
  cleanups.push(() => server.close());
  return `http://127.0.0.1:${address.port}`;
}

describe("viewer plugin routes", () => {
  it.each(["dev", "preview"] as const)("serves models and files in %s", async (mode) => {
    const out = tempDir({ "b.ifc": "B", "a.ifc": "A", "a.building.json": "{}" });
    const wasm = tempDir({ "web-ifc.wasm": "wasm" });
    const url = await listen(handlers({ out, wasmDir: wasm })[mode]);

    const models = await fetch(`${url}/models.json`);
    expect(models.headers.get("cache-control")).toBe("no-store");
    expect(await models.json()).toEqual(["a", "b"]);
    expect(await (await fetch(`${url}/out/a.ifc`)).text()).toBe("A");
    expect(await (await fetch(`${url}/wasm/web-ifc.wasm`)).text()).toBe("wasm");
    expect((await fetch(`${url}/out/missing.ifc`)).status).toBe(404);
    expect((await fetch(`${url}/out/..%2fsecret.ifc`)).status).toBe(404);
    expect(await (await fetch(`${url}/unknown`)).text()).toBe("next");
  });
});

describe("the composed stack route", () => {
  const json = (m: unknown) => JSON.stringify(m);
  const built = () =>
    tempDir({
      "example-cottage.building.json": json(cottage),
      "example-cottage@rear-extension.building.json": json(rearExtension),
      "example-cottage@furnished.building.json": json(furnished),
    });

  it.each(["dev", "preview"] as const)(
    "writes an IFC of the stacked revisions in %s",
    async (mode) => {
      const url = await listen(handlers({ out: built(), wasmDir: tempDir({}) })[mode]);
      const res = await fetch(`${url}/composed.ifc?model=example-cottage&revisions=rear-extension,furnished`);
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect((await res.text()).startsWith("ISO-10303-21;")).toBe(true);
    },
    60_000,
  );

  it("refuses a stack with nothing to compose, an unsafe name, or a revision that is not built", async () => {
    const url = await listen(handlers({ out: built(), wasmDir: tempDir({}) }).dev);
    const status = async (query: string) => (await fetch(`${url}/composed.ifc?${query}`)).status;
    expect(await status("model=example-cottage")).toBe(400);
    expect(await status("model=example-cottage&revisions=..%2Fsecret")).toBe(400);
    expect(await status("model=example-cottage&revisions=rear-extension,missing")).toBe(404);
  });

  it("says so when a built model cannot be read", async () => {
    const out = built();
    writeFileSync(join(out, "example-cottage@furnished.building.json"), "{ truncated");
    const url = await listen(handlers({ out, wasmDir: tempDir({}) }).dev);
    const res = await fetch(`${url}/composed.ifc?model=example-cottage&revisions=rear-extension,furnished`);
    expect(res.status).toBe(422);
    expect(await res.text()).toContain("could not be read");
  });
});

describe("the model selector's list", () => {
  it("leaves out models another built model lists as its context", () => {
    const host = JSON.stringify({
      context: [
        { id: "n", model: "neighbour" },
        { id: "p", model: "pavement" },
      ],
    });
    const out = tempDir({
      "host.ifc": "H",
      "host.building.json": host,
      "host@extension.ifc": "R",
      "host@extension.building.json": host,
      "neighbour.ifc": "N",
      "neighbour.building.json": "{}",
      "pavement.ifc": "P",
      "alone.ifc": "A",
      "alone.building.json": "not json",
    });
    expect(selectableModels(out)).toEqual(["alone", "host", "host@extension"]);
  });

  it("is empty for a missing directory", () => {
    expect(selectableModels(join(tempDir({}), "missing"))).toEqual([]);
  });
});

describe("rebuilt IFC events", () => {
  it("names only IFCs at the top of the output directory", () => {
    const out = tempDir({});
    expect(ifcModelName(join(out, "elmstead.ifc"), out)).toBe("elmstead");
    expect(ifcModelName(join(out, "elmstead@rear-extension.ifc"), out)).toBe("elmstead@rear-extension");
    expect(ifcModelName(join(out, "elmstead.building.json"), out)).toBeUndefined();
    expect(ifcModelName(join(out, "nested", "elmstead.ifc"), out)).toBeUndefined();
    expect(ifcModelName(join(out, "..", "out-old", "elmstead.ifc"), out)).toBeUndefined();
    expect(ifcModelName(join(out, "..", "elmstead.ifc"), out)).toBeUndefined();
  });

  it("sends the rebuilt model's name for change and add events", () => {
    const out = tempDir({ "a.ifc": "A", "c.ifc": "C" });
    const { events, sent } = watcher(out);
    const change = events.get("change") ?? [];
    const add = events.get("add") ?? [];

    for (const callback of change) {
      callback(join(out, "a.ifc"));
      callback(join(out, "a.building.json"));
      callback(join(out, "..", "out-old", "b.ifc"));
    }
    for (const callback of add) callback(join(out, "c.ifc"));

    expect(sent).toEqual([
      [IFC_EVENT, { name: "a" }],
      [IFC_EVENT, { name: "c" }],
    ]);
  });
});
