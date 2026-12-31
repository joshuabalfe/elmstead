/**
 * The dev server's side of the viewer bridge: tracks the connected viewer pages, forwards a call to
 * one page over Vite's hot channel and waits for its reply, and serves `POST /__elmstead/rpc` for
 * the MCP server. Kept apart from the plugin so it can be unit tested with fake clients.
 */
import type { Connect } from "vite";
import {
  DEFAULT_TIMEOUT_MS,
  PAGES_METHOD,
  RPC_METHODS,
  RPC_PATH,
  RPC_REQUEST_EVENT,
  clampTimeout,
  fail,
  isPlainObject,
  ok,
  type PageInfo,
  type RpcMethod,
  type RpcReply,
  type RpcRequest,
} from "../../shared/bridge.js";

/** A page's hot-channel client: sends one custom event to that page. */
export interface HotClient {
  send(event: string, payload?: unknown): void;
}

export interface BridgeCallOptions {
  client?: string;
  timeoutMs?: number;
  serverUrl?: string;
}

export interface BridgeHub {
  /** A page said hello: register it, or refresh its URL and model. */
  hello(client: HotClient, data: unknown): void;
  /** A page answered a request. */
  reply(client: HotClient, data: unknown): void;
  /** A page's socket closed: forget it and fail whatever it owed. */
  disconnect(client: HotClient): void;
  /** The connected pages, in connection order. */
  pages(): PageInfo[];
  /** Send one call to a page (the named client, or the most recently connected). */
  call(method: RpcMethod, params: unknown, options?: BridgeCallOptions): Promise<RpcReply>;
}

interface PageEntry {
  client: HotClient;
  seq: number;
  info: PageInfo;
}

interface Pending {
  client: HotClient;
  resolve: (reply: RpcReply) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function createBridgeHub(): BridgeHub {
  let pageSeq = 0;
  let clientSeq = 0;
  let callSeq = 0;
  const pages = new Map<HotClient, PageEntry>();
  const pending = new Map<number, Pending>();

  function hello(client: HotClient, data: unknown): void {
    if (!isPlainObject(data)) return;
    const url = typeof data.url === "string" ? data.url : "";
    const model = typeof data.model === "string" && data.model ? data.model : undefined;
    const existing = pages.get(client);
    if (existing) {
      existing.info = { client: existing.info.client, url: url || existing.info.url, ...(model ? { model } : {}) };
      return;
    }
    pages.set(client, {
      client,
      seq: ++pageSeq,
      info: { client: `page-${++clientSeq}`, url, ...(model ? { model } : {}) },
    });
  }

  function settle(id: number, client: HotClient, reply: RpcReply): void {
    const entry = pending.get(id);
    if (!entry || entry.client !== client) return;
    pending.delete(id);
    clearTimeout(entry.timer);
    entry.resolve(reply);
  }

  function reply(client: HotClient, data: unknown): void {
    if (!isPlainObject(data) || typeof data.id !== "number") return;
    let answer: RpcReply;
    if (data.ok === true) answer = ok(data.result);
    else {
      const error = isPlainObject(data.error) ? data.error : {};
      const code = typeof error.code === "string" ? error.code : "page-error";
      const message = typeof error.message === "string" ? error.message : "the viewer page reported an error";
      const stack = typeof error.stack === "string" ? error.stack : undefined;
      answer = fail(code, message, stack);
    }
    settle(data.id, client, answer);
  }

  function disconnect(client: HotClient): void {
    pages.delete(client);
    for (const [id, entry] of [...pending]) {
      if (entry.client !== client) continue;
      pending.delete(id);
      clearTimeout(entry.timer);
      entry.resolve(fail("disconnected", "the viewer page disconnected or reloaded before answering"));
    }
  }

  function listPages(): PageInfo[] {
    return [...pages.values()].sort((a, b) => a.seq - b.seq).map((p) => p.info);
  }

  function target(options: BridgeCallOptions): PageEntry | RpcReply {
    if (options.client !== undefined) {
      const found = [...pages.values()].find((p) => p.info.client === options.client);
      const connected = listPages().map((p) => p.client);
      if (!found)
        return fail(
          "unknown-client",
          `no viewer page "${options.client}"; connected pages: ${connected.length ? connected.join(", ") : "none"}`,
        );
      return found;
    }
    const entries = [...pages.values()].sort((a, b) => b.seq - a.seq);
    const newest = entries[0];
    if (!newest) {
      const where = options.serverUrl ?? "the viewer dev server";
      return fail("no-page", `no viewer page is connected to ${where}; open the viewer with npm run view`);
    }
    return newest;
  }

  function call(method: RpcMethod, params: unknown, options: BridgeCallOptions = {}): Promise<RpcReply> {
    const chosen = target(options);
    if ("ok" in chosen) return Promise.resolve(chosen);
    const id = ++callSeq;
    const timeoutMs = clampTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const request: RpcRequest = {
      id,
      method,
      timeoutMs,
      ...(params !== undefined ? { params } : {}),
    };
    return new Promise<RpcReply>((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve(fail("timeout", `no answer from the viewer page within ${timeoutMs} ms`));
      }, timeoutMs);
      pending.set(id, { client: chosen.client, resolve, timer });
      try {
        chosen.client.send(RPC_REQUEST_EVENT, request);
      } catch (e) {
        pending.delete(id);
        clearTimeout(timer);
        pages.delete(chosen.client);
        resolve(
          fail("disconnected", `the viewer page could not be reached: ${e instanceof Error ? e.message : String(e)}`),
        );
      }
    });
  }

  return { hello, reply, disconnect, pages: listPages, call };
}

/** Whether a socket's remote address is a loopback address (v4, v6, or v4-mapped v6). */
export function isLoopback(remoteAddress: string | undefined): boolean {
  if (!remoteAddress) return false;
  const address = remoteAddress.toLowerCase();
  return address === "::1" || address.startsWith("127.") || address.startsWith("::ffff:127.");
}

const RPC_METHOD_SET = new Set<string>(RPC_METHODS);

const MAX_BODY = 1_000_000;

function sendJson(res: Parameters<Connect.NextHandleFunction>[1], status: number, reply: RpcReply): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(reply));
}

/** The `/__elmstead/rpc` route: loopback only, JSON in, JSON reply out. */
export function bridgeMiddleware(hub: BridgeHub, serverUrl: () => string | undefined): Connect.NextHandleFunction {
  return (req, res, next) => {
    const pathname = new URL(req.url ?? "/", "http://x").pathname;
    if (pathname !== RPC_PATH) {
      next();
      return;
    }
    if (!isLoopback(req.socket.remoteAddress)) {
      sendJson(res, 403, fail("forbidden", "the viewer bridge accepts requests only from the local machine"));
      return;
    }
    if (req.method !== "POST") {
      sendJson(res, 405, fail("method-not-allowed", `use POST ${RPC_PATH}`));
      return;
    }
    // A web page in this browser can still reach localhost, and a simple cross-origin POST carries
    // no preflight. Browser callers always send Origin; the MCP server and curl do not. Requiring a
    // JSON content type makes the request non-simple too, so a browser must preflight (and fail).
    const origin = req.headers?.origin;
    if (typeof origin === "string" && origin.length > 0) {
      sendJson(
        res,
        403,
        fail("forbidden", "browser requests are not allowed; call the viewer bridge from a local MCP client"),
      );
      return;
    }
    const contentType = String(req.headers?.["content-type"] ?? "")
      .split(";")[0]!
      .trim()
      .toLowerCase();
    if (contentType !== "application/json") {
      sendJson(res, 415, fail("unsupported-media-type", "send Content-Type: application/json"));
      return;
    }
    let body = "";
    let tooBig = false;
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      if (tooBig) return;
      body += chunk;
      if (body.length > MAX_BODY) {
        tooBig = true;
        body = "";
      }
    });
    req.on("error", () => sendJson(res, 400, fail("bad-request", "could not read the request body")));
    req.on("end", () => {
      if (tooBig) {
        sendJson(res, 413, fail("too-large", `the request body exceeds ${MAX_BODY} bytes`));
        return;
      }
      let call: unknown;
      try {
        call = JSON.parse(body);
      } catch {
        sendJson(res, 400, fail("bad-request", "the request body is not JSON"));
        return;
      }
      if (!isPlainObject(call)) {
        sendJson(res, 400, fail("bad-request", "the request must be a JSON object"));
        return;
      }
      const method = typeof call.method === "string" ? call.method : "";
      if (method === PAGES_METHOD) {
        sendJson(res, 200, ok({ pages: hub.pages() }));
        return;
      }
      if (!RPC_METHOD_SET.has(method)) {
        sendJson(
          res,
          400,
          fail("unknown-method", `unknown method "${method}"; valid methods: ${RPC_METHODS.join(", ")}`),
        );
        return;
      }
      const knownUrl = serverUrl();
      const options: BridgeCallOptions = {
        ...(typeof call.client === "string" ? { client: call.client } : {}),
        ...(typeof call.timeoutMs === "number" ? { timeoutMs: call.timeoutMs } : {}),
        ...(knownUrl !== undefined ? { serverUrl: knownUrl } : {}),
      };
      void hub.call(method as RpcMethod, call.params, options).then((answer) => sendJson(res, 200, answer));
    });
  };
}
