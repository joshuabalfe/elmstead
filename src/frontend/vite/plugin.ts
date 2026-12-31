import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import type { Connect, Plugin, PreviewServer, ViteDevServer } from "vite";
import { DISCOVERY_FILE, HELLO_EVENT, RPC_REPLY_EVENT } from "../../shared/bridge.js";
import { bridgeMiddleware, createBridgeHub, type HotClient } from "./bridge.js";
import { IFC_EVENT } from "../lib/ifc-event.js";
import { confinedPath } from "./serve.js";

/** Whether a process with this pid is alive (a permission error still means it exists). */
function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Bridge servers in this process that currently hold a discovery record, by URL (for same-pid
 * restore). Shared via a process-global symbol because Vite loads the config module afresh for each
 * server, so a plain module variable would be a different Set per server.
 */
const ACTIVE_URLS = Symbol.for("elmstead.activeBridgeUrls");
const activeBridgeUrls: Set<string> = ((globalThis as Record<symbol, Set<string> | undefined>)[ACTIVE_URLS] ??=
  new Set<string>());

/** Whether the development viewer exposes the MCP bridge: on unless `ELMSTEAD_BRIDGE=0`. */
export function bridgeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ELMSTEAD_BRIDGE !== "0";
}

export interface ElmsteadPluginOptions {
  /** Directory holding the IFCs and building JSON, from ELMSTEAD_OUT_DIR or out/. */
  out: string;
  /** Directory holding the web-ifc WASM, from node_modules. */
  wasmDir: string;
}

/** The model name of a rebuilt IFC in the output directory, or undefined for any other path. */
export function ifcModelName(file: string, out: string): string | undefined {
  const rel = relative(out, file);
  if (!rel || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel) || rel.includes(sep)) return undefined;
  return rel.endsWith(".ifc") ? rel.slice(0, -4) : undefined;
}

/**
 * The models in out/ that the viewer's selector offers: every IFC except those another built model lists in its `context`.
 * A context model (a neighbour, the pavement) is built into out/ because the viewer loads it by name for its host, and
 * stays reachable by `?model=`, but it is not something to pick. A building JSON that cannot be read names nothing.
 */
export function selectableModels(out: string): string[] {
  if (!existsSync(out)) return [];
  const files = readdirSync(out);
  const names = files.filter((f) => f.endsWith(".ifc")).map((f) => f.slice(0, -4));
  const context = new Set<string>();
  for (const name of names) {
    const json = join(out, `${name}.building.json`);
    if (!existsSync(json)) continue;
    try {
      const parsed = JSON.parse(readFileSync(json, "utf8")) as { context?: { model?: unknown }[] };
      for (const c of parsed.context ?? []) if (typeof c.model === "string") context.add(c.model);
    } catch {
      // A half-written or foreign JSON: leave its references out rather than fail the list.
    }
  }
  return names.filter((n) => !context.has(n)).sort();
}

/** The model list, IFCs, composed stacks and WASM the viewer loads, confined to their directories. */
export function elmsteadRoutes({ out, wasmDir }: ElmsteadPluginOptions): Connect.NextHandleFunction {
  return (req, res, next) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname === "/models.json") {
      const models = selectableModels(out);
      res.setHeader("content-type", "application/json");
      res.setHeader("cache-control", "no-store");
      res.end(JSON.stringify(models));
      return;
    }
    if (url.pathname === "/composed.ifc") {
      const revisions = (url.searchParams.get("revisions") ?? "").split(",").filter(Boolean);
      void import("./composed.js")
        .then(({ composedIfc }) => composedIfc(out, url.searchParams.get("model") ?? "", revisions))
        .then((result) => {
          res.setHeader("cache-control", "no-store");
          if (!result.ok) {
            res.statusCode = result.status;
            res.end(result.message);
            return;
          }
          res.setHeader("content-type", "application/octet-stream");
          res.end(Buffer.from(result.ifc));
        })
        .catch((e: unknown) => {
          res.statusCode = 500;
          res.end(e instanceof Error ? e.message : String(e));
        });
      return;
    }
    const serve = (dir: string, prefix: string, type: string) => {
      const file = confinedPath(dir, url.pathname.slice(prefix.length));
      if (!file || !existsSync(file) || !statSync(file).isFile()) return false;
      res.setHeader("content-type", type);
      res.setHeader("cache-control", "no-store");
      createReadStream(file).pipe(res);
      return true;
    };
    const serveOr404 = (prefix: string, dir: string, type: string) => {
      if (!serve(dir, prefix, type)) {
        res.statusCode = 404;
        res.end();
      }
    };
    if (url.pathname.startsWith("/out/")) return serveOr404("/out/", out, "application/octet-stream");
    if (url.pathname.startsWith("/wasm/")) return serveOr404("/wasm/", wasmDir, "application/wasm");
    next();
  };
}

/** Serves the viewer's data in development and preview, and names a rebuilt IFC in development. */
export function elmstead(options: ElmsteadPluginOptions): Plugin {
  return {
    name: "elmstead",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(elmsteadRoutes(options));
      // Vite's watcher disables globbing, so watch the directory itself, not an `*.ifc` glob.
      mkdirSync(options.out, { recursive: true });
      server.watcher.add(options.out);
      // Atomic writes rename a temp file over the IFC, which can surface as "add" rather than "change".
      const reload = (file: string) => {
        const name = ifcModelName(file, options.out);
        if (name) server.hot.send(IFC_EVENT, { name });
      };
      server.watcher.on("change", reload);
      server.watcher.on("add", reload);
      if (bridgeEnabled()) mountBridge(server, options.out);
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use(elmsteadRoutes(options));
    },
  };
}

/**
 * The viewer MCP bridge, development only: the `/__elmstead/rpc` route, page tracking over Vite's
 * hot channel, and the discovery record the MCP server finds this server by.
 */
function mountBridge(server: ViteDevServer, out: string): void {
  // Vite replaces a port of 0 with the port it listened on by the time the server is up, so remember
  // the configured value here, in configureServer, to tell an ephemeral test server from a developer's.
  const serverConfig = (server as { config?: { server?: { port?: number; https?: unknown } } }).config?.server;
  const configuredPort = serverConfig?.port;
  const hub = createBridgeHub();
  let serverUrl: string | undefined;
  const hot = server.hot as unknown as {
    on?(event: string, listener: (data: unknown, client: HotClient) => void): void;
  };
  if (typeof hot.on === "function") {
    const on = hot.on.bind(hot);
    on(HELLO_EVENT, (data, client) => hub.hello(client, data));
    on(RPC_REPLY_EVENT, (data, client) => hub.reply(client, data));
    on("vite:client:disconnect", (_data, client) => hub.disconnect(client));
  }
  server.middlewares.use(bridgeMiddleware(hub, () => serverUrl));

  const discoveryPath = join(out, DISCOVERY_FILE);
  let wroteDiscovery = false;
  let previousDiscovery: string | undefined;
  const removeDiscovery = () => {
    if (!wroteDiscovery) return;
    wroteDiscovery = false;
    if (serverUrl) activeBridgeUrls.delete(serverUrl);
    // Leave a record another dev server has written in the meantime.
    try {
      const current = JSON.parse(readFileSync(discoveryPath, "utf8")) as { url?: unknown; pid?: unknown };
      if (current.url !== serverUrl || current.pid !== process.pid) return;
    } catch {
      return; // missing or unreadable: nothing of ours to remove
    }
    // A second dev server that took over the record restores it if the first is still running.
    if (previousDiscovery) {
      const restore = previousDiscovery;
      previousDiscovery = undefined;
      try {
        const previous = JSON.parse(restore) as { pid?: unknown; url?: unknown };
        const alive =
          typeof previous.pid === "number" &&
          (previous.pid === process.pid
            ? typeof previous.url === "string" && activeBridgeUrls.has(previous.url)
            : processAlive(previous.pid));
        if (alive) {
          writeFileSync(discoveryPath, restore);
          return;
        }
      } catch {
        // The previous record was unreadable: fall through and remove ours.
      }
    }
    rmSync(discoveryPath, { force: true });
  };
  const onListening = () => {
    const address = server.httpServer?.address();
    const port = typeof address === "object" && address ? address.port : undefined;
    if (!port) return;
    serverUrl = `${serverConfig?.https ? "https" : "http"}://localhost:${port}`;
    // An ephemeral port is a test or snapshot server: it must not clobber a developer's viewer.
    if (configuredPort === 0) return;
    // An https dev server is not supported for the bridge (self-signed certificate).
    if (serverConfig?.https) return;
    mkdirSync(out, { recursive: true });
    try {
      const existing = readFileSync(discoveryPath, "utf8");
      const previous = JSON.parse(existing) as { pid?: unknown; url?: unknown };
      if (typeof previous.pid === "number") {
        const sameProcess = previous.pid === process.pid;
        if (sameProcess ? previous.url !== serverUrl : processAlive(previous.pid)) previousDiscovery = existing;
      }
    } catch {
      // No record yet, or an unreadable one: nothing to remember.
    }
    writeFileSync(discoveryPath, `${JSON.stringify({ url: serverUrl, pid: process.pid })}\n`);
    activeBridgeUrls.add(serverUrl);
    wroteDiscovery = true;
  };
  const httpServer = server.httpServer;
  if (httpServer?.listening) onListening();
  else httpServer?.once("listening", onListening);
  httpServer?.once("close", removeDiscovery);
}
