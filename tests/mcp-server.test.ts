import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { discoveryPath, readDiscovery, resolveViewerUrl } from "../src/backend/mcp/discovery.js";
import { callViewer } from "../src/backend/mcp/rpc.js";
import { createServer } from "../src/backend/mcp/server.js";
import { TOOL_NAMES } from "../src/backend/mcp/tools.js";
import { DISCOVERY_FILE, RPC_PATH } from "../src/shared/bridge.js";

const dirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-mcp-"));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("viewer discovery", () => {
  it("resolves the URL from the discovery record", () => {
    const dir = tempDir();
    const file = join(dir, DISCOVERY_FILE);
    writeFileSync(file, JSON.stringify({ url: "http://localhost:5173/" }));
    expect(readDiscovery(file)).toBe("http://localhost:5173/");
    expect(resolveViewerUrl({}, file)).toEqual({ url: "http://localhost:5173" });
  });

  it("prefers ELMSTEAD_VIEWER_URL over the record", () => {
    const dir = tempDir();
    const file = join(dir, DISCOVERY_FILE);
    writeFileSync(file, JSON.stringify({ url: "http://localhost:5173" }));
    expect(resolveViewerUrl({ ELMSTEAD_VIEWER_URL: "http://localhost:6000/" }, file)).toEqual({
      url: "http://localhost:6000",
    });
  });

  it("reports a missing or unreadable record with the start hint", () => {
    const dir = tempDir();
    const file = join(dir, DISCOVERY_FILE);
    const missing = resolveViewerUrl({}, file);
    expect("missing" in missing && missing.missing).toContain("npm run view");
    writeFileSync(file, "{not json");
    expect(readDiscovery(file)).toBeUndefined();
    const broken = resolveViewerUrl({}, file);
    expect("missing" in broken).toBe(true);
  });

  it("puts the discovery file in the output directory", () => {
    expect(discoveryPath("/tmp/some-out")).toBe(join("/tmp/some-out", DISCOVERY_FILE));
  });
});

describe("bridge HTTP client", () => {
  function fakeFetch(status: number, body: unknown, failJson = false) {
    const calls: { url: string; body: unknown }[] = [];
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body ?? "null")) });
      return {
        status,
        json: async () => {
          if (failJson) throw new Error("not json");
          return body;
        },
      } as unknown as Response;
    }) as unknown as typeof fetch;
    return { fetchImpl, calls };
  }

  it("posts the call to the bridge route and returns the reply", async () => {
    const { fetchImpl, calls } = fakeFetch(200, { ok: true, result: { value: 1 } });
    const reply = await callViewer(
      "http://localhost:5173/",
      { method: "viewer_eval", params: { code: "1" }, client: "page-1", timeoutMs: 1000 },
      fetchImpl,
    );
    expect(reply).toEqual({ ok: true, result: { value: 1 } });
    expect(calls[0]!.url).toBe(`http://localhost:5173${RPC_PATH}`);
    expect(calls[0]!.body).toEqual({ method: "viewer_eval", params: { code: "1" }, client: "page-1", timeoutMs: 1000 });
  });

  it("passes a structured failure through", async () => {
    const { fetchImpl } = fakeFetch(403, { ok: false, error: { code: "forbidden", message: "local only" } });
    const reply = await callViewer("http://localhost:5173", { method: "viewer_state" }, fetchImpl);
    expect(reply).toEqual({ ok: false, error: { code: "forbidden", message: "local only" } });
  });

  it("maps a refused connection to no-viewer with the start hint", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const reply = await callViewer("http://localhost:5173", { method: "viewer_state" }, fetchImpl);
    expect(reply.ok).toBe(false);
    if (!reply.ok) {
      expect(reply.error.code).toBe("no-viewer");
      expect(reply.error.message).toContain("npm run view");
      expect(reply.error.message).toContain("http://localhost:5173");
    }
  });

  it("maps a non-JSON answer to bad-response", async () => {
    const { fetchImpl } = fakeFetch(500, null, true);
    const reply = await callViewer("http://localhost:5173", { method: "viewer_state" }, fetchImpl);
    expect(reply.ok).toBe(false);
    if (!reply.ok) expect(reply.error.code).toBe("bad-response");
  });

  it("clamps an oversized timeout before setting the abort timer", async () => {
    vi.useFakeTimers();
    try {
      const hanging = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          }),
      ) as unknown as typeof fetch;
      const pending = callViewer("http://localhost:5173", { method: "viewer_state", timeoutMs: 1e12 }, hanging);
      await vi.advanceTimersByTimeAsync(124_999);
      await expect(Promise.race([pending, Promise.resolve("still waiting")])).resolves.toBe("still waiting");
      await vi.advanceTimersByTimeAsync(2);
      const reply = await pending;
      expect(reply.ok).toBe(false);
      if (!reply.ok) {
        expect(reply.error.code).toBe("timeout");
        expect(reply.error.message).toContain("125000");
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("aborts when timeoutMs is omitted and the dev server never answers", async () => {
    vi.useFakeTimers();
    try {
      const hanging = vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          }),
      ) as unknown as typeof fetch;
      const pending = callViewer("http://localhost:5173", { method: "viewer_state" }, hanging);
      await vi.advanceTimersByTimeAsync(35_000);
      const reply = await pending;
      expect(reply.ok).toBe(false);
      if (!reply.ok) expect(reply.error.code).toBe("timeout");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("MCP server", () => {
  it("registers the six tools and calls one over MCP", async () => {
    const server = createServer({
      resolve: () => ({ url: "http://viewer.test" }),
      call: async (url, call) => {
        expect(url).toBe("http://viewer.test");
        if (call.method === "__pages") return { ok: true, result: { pages: [{ client: "page-1", url: "http://x" }] } };
        return { ok: true, result: { state: { model: "house" }, apiReady: true, hidden: false, url: "http://x" } };
      },
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(clientTransport);
    try {
      const listed = await client.listTools();
      expect(listed.tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
      const result = await client.callTool({ name: "viewer_state", arguments: {} });
      const text = (result.content as { type: string; text?: string }[]).find((c) => c.type === "text")?.text ?? "";
      expect(JSON.parse(text)).toMatchObject({ connected: true, client: "page-1", apiReady: true });
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("validates tool arguments through the MCP schema", async () => {
    const server = createServer({
      resolve: () => ({ url: "http://viewer.test" }),
      call: async () => ({ ok: true, result: {} }),
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(clientTransport);
    try {
      const result = await client.callTool({ name: "viewer_eval", arguments: {} });
      const text = (result.content as { type: string; text?: string }[]).map((c) => c.text ?? "").join(" ");
      expect(result.isError).toBe(true);
      expect(text).toContain("code");
      const huge = await client.callTool({ name: "viewer_state", arguments: { timeoutMs: 10_000_000 } });
      expect(huge.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
