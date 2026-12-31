/**
 * The MCP server's client for the viewer dev server's `/__elmstead/rpc` route.
 */
import { RPC_PATH, fail, isPlainObject, type RpcCall, type RpcError, type RpcReply } from "../../shared/bridge.js";

export type FetchLike = typeof fetch;

function asError(value: unknown, fallback: string): RpcError {
  if (isPlainObject(value) && typeof value.code === "string" && typeof value.message === "string") {
    return {
      code: value.code,
      message: value.message,
      ...(typeof value.stack === "string" ? { stack: value.stack } : {}),
    };
  }
  return { code: "bad-response", message: fallback };
}

/** Post one call to `baseUrl`'s bridge route. Network failures become a `no-viewer` error reply. */
export async function callViewer(baseUrl: string, call: RpcCall, fetchImpl: FetchLike = fetch): Promise<RpcReply> {
  const url = `${baseUrl.replace(/\/+$/, "")}${RPC_PATH}`;
  const body = JSON.stringify({
    method: call.method,
    ...(call.params !== undefined ? { params: call.params } : {}),
    ...(call.client !== undefined ? { client: call.client } : {}),
    ...(call.timeoutMs !== undefined ? { timeoutMs: call.timeoutMs } : {}),
  });
  const abortMs = call.timeoutMs !== undefined ? call.timeoutMs + 5_000 : undefined;
  const controller = abortMs !== undefined ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), abortMs) : undefined;
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      ...(controller ? { signal: controller.signal } : {}),
    });
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      return fail("bad-response", `the viewer dev server at ${baseUrl} answered HTTP ${response.status} without JSON`);
    }
    if (isPlainObject(json) && typeof json.ok === "boolean") {
      if (json.ok) return { ok: true, result: json.result };
      return {
        ok: false,
        error: asError(json.error, `the viewer dev server at ${baseUrl} answered HTTP ${response.status}`),
      };
    }
    return fail(
      "bad-response",
      `the viewer dev server at ${baseUrl} answered HTTP ${response.status} with an unexpected body`,
    );
  } catch (e) {
    if (e instanceof Error && (e.name === "AbortError" || controller?.signal.aborted)) {
      return fail("timeout", `the viewer dev server at ${baseUrl} did not answer within ${abortMs} ms`);
    }
    return fail(
      "no-viewer",
      `no running viewer could be reached at ${baseUrl}; start one with npm run view (${e instanceof Error ? e.message : String(e)})`,
    );
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
