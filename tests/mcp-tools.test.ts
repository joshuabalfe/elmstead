import { describe, expect, it, vi } from "vitest";
import { createToolHandlers, type ViewerConnection } from "../src/backend/mcp/tools.js";
import type { RpcCall, RpcReply } from "../src/shared/bridge.js";

function connection(
  calls: RpcCall[],
  respond: (call: RpcCall) => RpcReply | Promise<RpcReply> = () => ({ ok: true, result: {} }),
): ViewerConnection {
  return {
    resolve: () => ({ url: "http://viewer.test" }),
    call: async (_url, call) => {
      calls.push(call);
      return await respond(call);
    },
  };
}

function parseText(result: { content: { type: string; text?: string }[] }): unknown {
  const item = result.content.find((c) => c.type === "text");
  return JSON.parse(item?.text ?? "null");
}

describe("MCP tools: viewer_state", () => {
  it("lists pages and merges the selected page's state", async () => {
    const calls: RpcCall[] = [];
    const handlers = createToolHandlers(
      connection(calls, (call) => {
        if (call.method === "__pages")
          return { ok: true, result: { pages: [{ client: "page-1", url: "http://x", model: "house" }] } };
        return { ok: true, result: { state: { model: "house" }, apiReady: true, hidden: false } };
      }),
    );
    const result = await handlers.viewer_state({});
    expect(result.isError).toBeUndefined();
    expect(parseText(result)).toMatchObject({
      connected: true,
      client: "page-1",
      pages: [{ client: "page-1", url: "http://x", model: "house" }],
      apiReady: true,
    });
    expect(calls[1]).toMatchObject({ method: "viewer_state" });
  });

  it("selects a named client", async () => {
    const calls: RpcCall[] = [];
    const handlers = createToolHandlers(
      connection(calls, (call) =>
        call.method === "__pages"
          ? {
              ok: true,
              result: {
                pages: [
                  { client: "page-1", url: "http://a" },
                  { client: "page-2", url: "http://b" },
                ],
              },
            }
          : { ok: true, result: { state: {} } },
      ),
    );
    await handlers.viewer_state({ client: "page-1" });
    expect(calls[1]).toMatchObject({ method: "viewer_state", client: "page-1" });
  });

  it("returns a disconnected result, not an error, when no viewer or page exists", async () => {
    const missing = createToolHandlers({
      resolve: () => ({ missing: "no running viewer found: start one with npm run view" }),
      call: async () => ({ ok: true, result: {} }),
    });
    const noViewer = await missing.viewer_state({});
    expect(noViewer.isError).toBeUndefined();
    expect(parseText(noViewer)).toMatchObject({ connected: false, pages: [] });
    expect((parseText(noViewer) as { hint: string }).hint).toContain("npm run view");

    const calls: RpcCall[] = [];
    const noPage = createToolHandlers(connection(calls, () => ({ ok: true, result: { pages: [] } })));
    const empty = await noPage.viewer_state({});
    expect(empty.isError).toBeUndefined();
    expect(parseText(empty)).toMatchObject({ connected: false, pages: [] });
  });

  it("pins the selected client in the viewer_state call", async () => {
    const calls: RpcCall[] = [];
    let pageCalls = 0;
    const handlers = createToolHandlers({
      resolve: () => ({ url: "http://viewer.test" }),
      call: async (_url, call) => {
        calls.push(call);
        if (call.method === "__pages") {
          pageCalls++;
          return {
            ok: true,
            result: {
              pages:
                pageCalls === 1
                  ? [{ client: "page-1", url: "http://a" }]
                  : [
                      { client: "page-1", url: "http://a" },
                      { client: "page-2", url: "http://b" },
                    ],
            },
          };
        }
        return { ok: true, result: { state: {} } };
      },
    });
    const result = await handlers.viewer_state({});
    expect(calls[1]).toMatchObject({ method: "viewer_state", client: "page-1" });
    expect(parseText(result)).toMatchObject({ client: "page-1" });
  });

  it("ignores a blank client and passes timeoutMs to both calls", async () => {
    const calls: RpcCall[] = [];
    const handlers = createToolHandlers(
      connection(calls, (call) =>
        call.method === "__pages"
          ? { ok: true, result: { pages: [{ client: "page-1", url: "http://a" }] } }
          : { ok: true, result: { state: {} } },
      ),
    );
    const result = await handlers.viewer_state({ client: "  ", timeoutMs: 5000 });
    expect(calls[0]).toEqual({ method: "__pages", timeoutMs: 5000 });
    expect(calls[1]).toEqual({ method: "viewer_state", client: "page-1", timeoutMs: 5000 });
    expect(parseText(result)).toMatchObject({ connected: true, client: "page-1" });
  });

  it("returns disconnected when the dev server cannot be reached", async () => {
    const handlers = createToolHandlers(
      connection([], () => ({ ok: false, error: { code: "no-viewer", message: "connection refused" } })),
    );
    const result = await handlers.viewer_state({});
    expect(result.isError).toBeUndefined();
    expect(parseText(result)).toMatchObject({ connected: false });
  });
});

describe("MCP tools: forwarding", () => {
  it("strips common arguments from tool params and passes them as call options", async () => {
    const calls: RpcCall[] = [];
    const handlers = createToolHandlers(connection(calls, () => ({ ok: true, result: { state: {} } })));
    await handlers.viewer_act({ action: "chooseStyle", args: { id: "ifc" }, client: "page-2", timeoutMs: 5000 });
    expect(calls[0]).toEqual({
      method: "viewer_act",
      params: { action: "chooseStyle", args: { id: "ifc" } },
      client: "page-2",
      timeoutMs: 5000,
    });
  });

  it("forwards query, logs and eval parameters", async () => {
    const calls: RpcCall[] = [];
    const handlers = createToolHandlers(connection(calls, () => ({ ok: true, result: { value: 1 } })));
    await handlers.viewer_query({ kind: "element", id: "wall-a" });
    await handlers.viewer_logs({ since: 2, limit: 5, clear: true });
    await handlers.viewer_eval({ code: "return 1" });
    expect(calls.map((c) => c.params)).toEqual([
      { kind: "element", id: "wall-a" },
      { since: 2, limit: 5, clear: true },
      { code: "return 1" },
    ]);
  });

  it("returns a failed reply as an isError result carrying the error", async () => {
    const handlers = createToolHandlers(
      connection([], () => ({ ok: false, error: { code: "no-page", message: "no page" } })),
    );
    const result = await handlers.viewer_act({ action: "toggleLabels" });
    expect(result.isError).toBe(true);
    expect(parseText(result)).toEqual({ error: { code: "no-page", message: "no page" } });
  });

  it("returns an isError result when no viewer is found", async () => {
    const handlers = createToolHandlers({
      resolve: () => ({ missing: "no running viewer found: start one with npm run view" }),
      call: async () => ({ ok: true, result: {} }),
    });
    const result = await handlers.viewer_query({ kind: "elements" });
    expect(result.isError).toBe(true);
    expect((parseText(result) as { error: { message: string } }).error.message).toContain("npm run view");
  });
});

describe("MCP tools: viewer_screenshot", () => {
  it("returns image content and a JSON note", async () => {
    const result = await createToolHandlers(
      connection([], () => ({
        ok: true,
        result: { png: "aGVsbG8=", width: 400, height: 300, scaled: true, hidden: false },
      })),
    ).viewer_screenshot({ maxDimension: 400 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]).toEqual({ type: "image", data: "aGVsbG8=", mimeType: "image/png" });
    expect(parseText(result)).toEqual({ width: 400, height: 300, scaled: true, hidden: false });
  });

  it("rejects a reply without PNG data", async () => {
    const result = await createToolHandlers(
      connection([], () => ({ ok: true, result: { nope: true } })),
    ).viewer_screenshot({});
    expect(result.isError).toBe(true);
  });
});

describe("MCP tools: result size cap", () => {
  it("truncates a huge JSON result with a marker and a preview", async () => {
    const handlers = createToolHandlers(connection([], () => ({ ok: true, result: { blob: "x".repeat(250_000) } })));
    const result = await handlers.viewer_query({ kind: "constraints" });
    expect(result.isError).toBeUndefined();
    const parsed = parseText(result) as { truncated: boolean; hint: string; preview: string };
    expect(parsed.truncated).toBe(true);
    expect(parsed.hint).toContain("narrow");
    expect(parsed.preview.length).toBe(200_000);
  });
});

describe("MCP tools: call recording", () => {
  it("passes the resolved URL and records method names", async () => {
    const seen = vi.fn((_url: string, _method: string) => ({ ok: true as const, result: {} }));
    const handlers = createToolHandlers({
      resolve: () => ({ url: "http://localhost:5173" }),
      call: async (url, call) => seen(url, call.method),
    });
    await handlers.viewer_logs({});
    expect(seen).toHaveBeenCalledWith("http://localhost:5173", "viewer_logs");
  });
});
