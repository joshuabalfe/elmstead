/**
 * The MCP tools' handlers: each takes the validated arguments object and returns an MCP tool result
 * (text JSON, or an image and a note for screenshots). Kept free of the SDK's server class so the
 * handlers are unit tested with a fake connection.
 */
import { PAGES_METHOD, type PagesResult, type RpcCall, type RpcMethod, type RpcReply } from "../../shared/bridge.js";

export const TOOL_NAMES = [
  "viewer_state",
  "viewer_act",
  "viewer_query",
  "viewer_logs",
  "viewer_eval",
  "viewer_screenshot",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export type ContentItem = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

export interface ToolResult {
  content: ContentItem[];
  isError?: boolean;
}

/** Where the tools reach the running viewer and how to call it. */
export interface ViewerConnection {
  resolve(): { url: string } | { missing: string };
  call(url: string, call: RpcCall): Promise<RpcReply>;
}

export type ToolHandler = (args: Record<string, unknown>) => Promise<ToolResult>;

/** The largest text a tool result may carry before it is truncated with a marker. */
const MAX_RESULT_CHARS = 200_000;

function jsonText(value: unknown, isError = false): ToolResult {
  const raw = JSON.stringify(value) ?? "null";
  const text =
    raw.length > MAX_RESULT_CHARS
      ? JSON.stringify({
          truncated: true,
          hint: `the result was ${raw.length} characters (limit ${MAX_RESULT_CHARS}); narrow the query or filter`,
          preview: raw.slice(0, MAX_RESULT_CHARS),
        })
      : raw;
  return {
    content: [{ type: "text", text }],
    ...(isError ? { isError: true } : {}),
  };
}

function commonArgs(args: Record<string, unknown>): { client?: string; timeoutMs?: number } {
  const client = typeof args.client === "string" ? args.client.trim() : "";
  return {
    ...(client ? { client } : {}),
    ...(typeof args.timeoutMs === "number" ? { timeoutMs: args.timeoutMs } : {}),
  };
}

function toolParams(args: Record<string, unknown>): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args)) {
    if (key === "client" || key === "timeoutMs") continue;
    params[key] = value;
  }
  return params;
}

function screenshotResult(value: unknown): ToolResult {
  if (typeof value !== "object" || value === null) {
    return jsonText(
      { error: { code: "bad-response", message: "the viewer returned a screenshot in an unexpected shape" } },
      true,
    );
  }
  const shot = value as Record<string, unknown>;
  if (typeof shot.png !== "string") {
    return jsonText({ error: { code: "bad-response", message: "the viewer returned no PNG data" } }, true);
  }
  const meta = {
    ...(typeof shot.width === "number" ? { width: shot.width } : {}),
    ...(typeof shot.height === "number" ? { height: shot.height } : {}),
    ...(typeof shot.scaled === "boolean" ? { scaled: shot.scaled } : {}),
    ...(typeof shot.hidden === "boolean" ? { hidden: shot.hidden } : {}),
    ...(typeof shot.note === "string" ? { note: shot.note } : {}),
  };
  return {
    content: [
      { type: "image", data: shot.png, mimeType: "image/png" },
      { type: "text", text: JSON.stringify(meta) },
    ],
  };
}

async function forward(method: RpcMethod, args: Record<string, unknown>, conn: ViewerConnection): Promise<ToolResult> {
  const resolved = conn.resolve();
  if (!("url" in resolved)) return jsonText({ error: { code: "no-viewer", message: resolved.missing } }, true);
  const call: RpcCall = { method, params: toolParams(args), ...commonArgs(args) };
  const reply = await conn.call(resolved.url, call);
  if (!reply.ok) return jsonText({ error: reply.error }, true);
  if (method === "viewer_screenshot") return screenshotResult(reply.result);
  return jsonText(reply.result);
}

async function viewerState(args: Record<string, unknown>, conn: ViewerConnection): Promise<ToolResult> {
  const common = commonArgs(args);
  const resolved = conn.resolve();
  if (!("url" in resolved)) return jsonText({ connected: false, pages: [], hint: resolved.missing });
  const pagesReply = await conn.call(resolved.url, {
    method: PAGES_METHOD,
    ...(common.timeoutMs !== undefined ? { timeoutMs: common.timeoutMs } : {}),
  });
  if (!pagesReply.ok) {
    if (pagesReply.error.code === "no-viewer" || pagesReply.error.code === "forbidden") {
      return jsonText({ connected: false, pages: [], hint: pagesReply.error.message });
    }
    return jsonText({ error: pagesReply.error }, true);
  }
  const pages = (pagesReply.result as PagesResult | undefined)?.pages ?? [];
  const selected = common.client ?? pages[pages.length - 1]?.client;
  if (!selected) {
    return jsonText({
      connected: false,
      pages,
      hint: "no viewer page is connected; open the viewer with npm run view",
    });
  }
  const reply = await conn.call(resolved.url, { method: "viewer_state", ...common, client: selected });
  if (!reply.ok) {
    if (["no-page", "unknown-client", "disconnected"].includes(reply.error.code)) {
      return jsonText({ connected: false, pages, hint: reply.error.message });
    }
    return jsonText({ error: reply.error }, true);
  }
  return jsonText({
    connected: true,
    pages,
    client: selected,
    ...(typeof reply.result === "object" && reply.result !== null ? (reply.result as Record<string, unknown>) : {}),
  });
}

export function createToolHandlers(conn: ViewerConnection): Record<ToolName, ToolHandler> {
  return {
    viewer_state: (args) => viewerState(args, conn),
    viewer_act: (args) => forward("viewer_act", args, conn),
    viewer_query: (args) => forward("viewer_query", args, conn),
    viewer_logs: (args) => forward("viewer_logs", args, conn),
    viewer_eval: (args) => forward("viewer_eval", args, conn),
    viewer_screenshot: (args) => forward("viewer_screenshot", args, conn),
  };
}
