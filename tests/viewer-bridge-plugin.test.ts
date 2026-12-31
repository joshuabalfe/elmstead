import { createServer as createHttpServer } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { bridgeMiddleware, createBridgeHub, isLoopback, type HotClient } from "../src/frontend/vite/bridge.js";
import { bridgeEnabled, elmstead } from "../src/frontend/vite/plugin.js";
import { HELLO_EVENT, RPC_PATH, RPC_REQUEST_EVENT, RPC_REPLY_EVENT } from "../src/shared/bridge.js";

interface Sent {
  event: string;
  payload: unknown;
}

type SentClient = HotClient & { sent: Sent[] };

function fakeClient(onSend?: (client: HotClient, event: string, payload: unknown) => void): SentClient {
  const sent: Sent[] = [];
  const client: SentClient = {
    sent,
    send(event, payload) {
      sent.push({ event, payload });
      onSend?.(client, event, payload);
    },
  };
  return client;
}

function requestOf(client: SentClient): { id: number; method: string; params?: unknown; timeoutMs: number } {
  const message = [...client.sent].reverse().find((s) => s.event === RPC_REQUEST_EVENT);
  if (!message) throw new Error("no RPC_REQUEST_EVENT was sent");
  return message.payload as { id: number; method: string; params?: unknown; timeoutMs: number };
}

describe("bridge hub: pages", () => {
  it("registers pages in connection order and keeps client ids across hello updates", () => {
    const hub = createBridgeHub();
    const a = fakeClient();
    const b = fakeClient();
    hub.hello(a, { url: "http://localhost:5173/?model=one" });
    hub.hello(b, { url: "http://localhost:5173/?model=two", model: "two" });
    expect(hub.pages()).toEqual([
      { client: "page-1", url: "http://localhost:5173/?model=one" },
      { client: "page-2", url: "http://localhost:5173/?model=two", model: "two" },
    ]);
    hub.hello(a, { url: "http://localhost:5173/?model=one", model: "one" });
    expect(hub.pages()).toEqual([
      { client: "page-1", url: "http://localhost:5173/?model=one", model: "one" },
      { client: "page-2", url: "http://localhost:5173/?model=two", model: "two" },
    ]);
  });

  it("forgets a page when its socket disconnects", () => {
    const hub = createBridgeHub();
    const a = fakeClient();
    hub.hello(a, { url: "http://localhost:5173/" });
    hub.disconnect(a);
    expect(hub.pages()).toEqual([]);
  });
});

describe("bridge hub: calls", () => {
  it("targets the most recently connected page by default", async () => {
    const hub = createBridgeHub();
    const a = fakeClient((client, _event, payload) => {
      const request = payload as { id: number };
      hub.reply(client, { id: request.id, ok: true, result: { which: "a" } });
    });
    const b = fakeClient((client, _event, payload) => {
      const request = payload as { id: number };
      hub.reply(client, { id: request.id, ok: true, result: { which: "b" } });
    });
    hub.hello(a, { url: "http://localhost:5173/a" });
    hub.hello(b, { url: "http://localhost:5173/b" });
    const reply = await hub.call("viewer_state", { x: 1 });
    expect(reply).toEqual({ ok: true, result: { which: "b" } });
    expect(requestOf(b).method).toBe("viewer_state");
    expect(a.sent.some((s) => s.event === RPC_REQUEST_EVENT)).toBe(false);
  });

  it("targets a named client and explains an unknown one", async () => {
    const hub = createBridgeHub();
    const a = fakeClient((client, _event, payload) => {
      const request = payload as { id: number };
      hub.reply(client, { id: request.id, ok: true, result: "from a" });
    });
    const b = fakeClient();
    hub.hello(a, { url: "http://localhost:5173/a" });
    hub.hello(b, { url: "http://localhost:5173/b" });
    expect(await hub.call("viewer_logs", {}, { client: "page-1" })).toEqual({ ok: true, result: "from a" });
    const unknown = await hub.call("viewer_logs", {}, { client: "page-9" });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error.code).toBe("unknown-client");
      expect(unknown.error.message).toContain("page-1");
    }
  });

  it("answers no-page naming the server address", async () => {
    const hub = createBridgeHub();
    const reply = await hub.call("viewer_state", {}, { serverUrl: "http://localhost:5173" });
    expect(reply.ok).toBe(false);
    if (!reply.ok) {
      expect(reply.error.code).toBe("no-page");
      expect(reply.error.message).toContain("http://localhost:5173");
      expect(reply.error.message).toContain("npm run view");
    }
  });

  it("fails a call to a disconnected page at once", async () => {
    const hub = createBridgeHub();
    const client = fakeClient();
    hub.hello(client, { url: "http://localhost:5173/" });
    const pending = hub.call("viewer_eval", { code: "1" }, { timeoutMs: 10_000 });
    hub.disconnect(client);
    const reply = await pending;
    expect(reply.ok).toBe(false);
    if (!reply.ok) expect(reply.error.code).toBe("disconnected");
  });

  it("times out without unregistering the page", async () => {
    vi.useFakeTimers();
    try {
      const hub = createBridgeHub();
      const client = fakeClient();
      hub.hello(client, { url: "http://localhost:5173/" });
      const pending = hub.call("viewer_eval", { code: "1" }, { timeoutMs: 300 });
      await vi.advanceTimersByTimeAsync(400);
      const reply = await pending;
      expect(reply.ok).toBe(false);
      if (!reply.ok) expect(reply.error.code).toBe("timeout");
      expect(hub.pages()).toHaveLength(1);
      const next = hub.call("viewer_state", {});
      const request = requestOf(client);
      hub.reply(client, { id: request.id, ok: true, result: "still here" });
      expect(await next).toEqual({ ok: true, result: "still here" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("forwards a page failure with its code, message and stack", async () => {
    const hub = createBridgeHub();
    const client = fakeClient((c, _event, payload) => {
      const request = payload as { id: number };
      hub.reply(c, {
        id: request.id,
        ok: false,
        error: { code: "page-error", message: "boom", stack: "Error: boom\n at x" },
      });
    });
    hub.hello(client, { url: "http://localhost:5173/" });
    const reply = await hub.call("viewer_act", { action: "chooseStyle", args: { id: "ifc" } });
    expect(reply).toEqual({
      ok: false,
      error: { code: "page-error", message: "boom", stack: "Error: boom\n at x" },
    });
  });

  it("ignores a reply from a page other than the one the call went to", async () => {
    vi.useFakeTimers();
    try {
      const hub = createBridgeHub();
      const a = fakeClient();
      const b = fakeClient();
      hub.hello(a, { url: "http://localhost:5173/a" });
      hub.hello(b, { url: "http://localhost:5173/b" });
      const pending = hub.call("viewer_state", {}, { client: "page-1", timeoutMs: 300 });
      const request = requestOf(a);
      hub.reply(b, { id: request.id, ok: true, result: "spoofed" });
      await vi.advanceTimersByTimeAsync(400);
      const reply = await pending;
      expect(reply.ok).toBe(false);
      if (!reply.ok) expect(reply.error.code).toBe("timeout");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("bridge middleware", () => {
  async function withServer(
    hub: ReturnType<typeof createBridgeHub>,
    fn: (url: string) => Promise<void>,
  ): Promise<void> {
    const middleware = bridgeMiddleware(hub, () => "http://localhost:5173");
    const server = createHttpServer((req, res) => {
      middleware(req, res, () => {
        res.statusCode = 404;
        res.end("next");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    try {
      await fn(`http://127.0.0.1:${port}`);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }

  it("answers __pages and forwards tool calls over HTTP", async () => {
    const hub = createBridgeHub();
    const client = fakeClient((c, event, payload) => {
      if (event !== RPC_REQUEST_EVENT) return;
      const request = payload as { id: number; method: string };
      hub.reply(c, { id: request.id, ok: true, result: { method: request.method } });
    });
    hub.hello(client, { url: "http://localhost:5173/?model=house", model: "house" });
    await withServer(hub, async (base) => {
      const pages = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "__pages" }),
      }).then((r) => r.json());
      expect(pages).toEqual({
        ok: true,
        result: { pages: [{ client: "page-1", url: "http://localhost:5173/?model=house", model: "house" }] },
      });
      const call = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "viewer_state", params: {} }),
      }).then((r) => r.json());
      expect(call).toEqual({ ok: true, result: { method: "viewer_state" } });
      expect(client.sent.some((s) => s.event === HELLO_EVENT)).toBe(false);
      expect(client.sent.some((s) => s.event === RPC_REPLY_EVENT)).toBe(false);
    });
  });

  it("rejects a non-JSON body and an unknown method with 400", async () => {
    const hub = createBridgeHub();
    await withServer(hub, async (base) => {
      const bad = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "not json",
      });
      expect(bad.status).toBe(400);
      expect(((await bad.json()) as { error: { code: string } }).error.code).toBe("bad-request");
      const unknown = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "viewer_teleport" }),
      });
      expect(unknown.status).toBe(400);
      expect(((await unknown.json()) as { error: { code: string } }).error.code).toBe("unknown-method");
    });
  });

  it("rejects browser-originated requests and non-JSON content types", async () => {
    const hub = createBridgeHub();
    const client = fakeClient((c, _event, payload) => {
      const request = payload as { id: number };
      hub.reply(c, { id: request.id, ok: true, result: {} });
    });
    hub.hello(client, { url: "http://localhost:5173/" });
    await withServer(hub, async (base) => {
      const fromBrowser = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:9999" },
        body: JSON.stringify({ method: "viewer_state" }),
      });
      expect(fromBrowser.status).toBe(403);
      expect(((await fromBrowser.json()) as { error: { code: string } }).error.code).toBe("forbidden");
      const simple = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify({ method: "viewer_state" }),
      });
      expect(simple.status).toBe(415);
      expect(((await simple.json()) as { error: { code: string } }).error.code).toBe("unsupported-media-type");
      expect(client.sent.some((s) => s.event === RPC_REQUEST_EVENT)).toBe(false);
    });
  });

  it("answers 413 to an oversized body", async () => {
    const hub = createBridgeHub();
    await withServer(hub, async (base) => {
      const huge = JSON.stringify({ method: "viewer_state", pad: "x".repeat(1_000_200) });
      const response = await fetch(`${base}${RPC_PATH}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: huge,
      });
      expect(response.status).toBe(413);
      expect(((await response.json()) as { error: { code: string } }).error.code).toBe("too-large");
    });
  });

  it("answers 405 to a GET and passes other paths on", async () => {
    const hub = createBridgeHub();
    await withServer(hub, async (base) => {
      const get = await fetch(`${base}${RPC_PATH}`);
      expect(get.status).toBe(405);
      const other = await fetch(`${base}/other`);
      expect(other.status).toBe(404);
      expect(await other.text()).toBe("next");
    });
  });

  it("rejects a request whose remote address is not loopback", () => {
    const hub = createBridgeHub();
    const middleware = bridgeMiddleware(hub, () => undefined);
    let status = 0;
    let body = "";
    const req = {
      url: RPC_PATH,
      method: "POST",
      socket: { remoteAddress: "192.168.1.20" },
      setEncoding: vi.fn(),
      on: vi.fn(),
    };
    const res = {
      set statusCode(value: number) {
        status = value;
      },
      get statusCode() {
        return status;
      },
      setHeader: vi.fn(),
      end(value: string) {
        body = value;
      },
    };
    middleware(req as never, res as never, () => {});
    expect(status).toBe(403);
    expect(JSON.parse(body)).toMatchObject({ ok: false, error: { code: "forbidden" } });
  });
});

describe("loopback detection", () => {
  it("accepts loopback addresses and nothing else", () => {
    expect(isLoopback("127.0.0.1")).toBe(true);
    expect(isLoopback("127.0.0.2")).toBe(true);
    expect(isLoopback("::1")).toBe(true);
    expect(isLoopback("::ffff:127.0.0.1")).toBe(true);
    expect(isLoopback("192.168.0.5")).toBe(false);
    expect(isLoopback("::ffff:10.0.0.1")).toBe(false);
    expect(isLoopback(undefined)).toBe(false);
  });
});

describe("bridge switch", () => {
  it("is on unless ELMSTEAD_BRIDGE=0", () => {
    expect(bridgeEnabled({})).toBe(true);
    expect(bridgeEnabled({ ELMSTEAD_BRIDGE: "1" })).toBe(true);
    expect(bridgeEnabled({ ELMSTEAD_BRIDGE: "0" })).toBe(false);
  });

  it("mounts no bridge route in the preview server", () => {
    const plugin = elmstead({ out: "/tmp/out", wasmDir: "/tmp/wasm" });
    const use = vi.fn();
    const hook = plugin.configurePreviewServer as unknown as (server: { middlewares: { use: typeof use } }) => void;
    hook({ middlewares: { use } });
    expect(use).toHaveBeenCalledTimes(1);
    const handler = use.mock.calls[0]![0] as (req: unknown, res: unknown, next: () => void) => void;
    let nextCalled = false;
    const req = {
      url: RPC_PATH,
      method: "POST",
      socket: { remoteAddress: "127.0.0.1" },
      on: vi.fn(),
      setEncoding: vi.fn(),
    };
    const res = {
      setHeader: vi.fn(),
      end: vi.fn(),
      set statusCode(_v: number) {},
      get statusCode() {
        return 200;
      },
    };
    handler(req, res, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(true);
  });
});
