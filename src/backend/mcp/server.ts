/**
 * Builds the MCP server for the running elmstead viewer: registers the six tools from the shared
 * tables and answers them through the viewer dev server's bridge. `index.ts` connects it over stdio.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  ACTION_NAMES,
  MAX_TIMEOUT_MS,
  QUERY_KINDS,
  TOOL_PARAMS,
  actionSummary,
  type RpcCall,
  type RpcReply,
} from "../../shared/bridge.js";
import { resolveViewerUrl, type ResolvedViewer } from "./discovery.js";
import { callViewer, type FetchLike } from "./rpc.js";
import { createToolHandlers, type ToolHandler } from "./tools.js";

const common = {
  client: z.string().optional().describe("Connected page id; defaults to the most recently connected page."),
  timeoutMs: z
    .number()
    .int()
    .positive()
    .max(MAX_TIMEOUT_MS)
    .optional()
    .describe(`Call timeout in ms (default 30000, max ${MAX_TIMEOUT_MS}).`),
};

const ACTIONS = ACTION_NAMES.map((name) => actionSummary(name)).join(", ");
const KINDS = QUERY_KINDS.join(", ");

export interface ServerOptions {
  resolve?: () => ResolvedViewer;
  call?: (url: string, call: RpcCall) => Promise<RpcReply>;
  fetchImpl?: FetchLike;
}

const DESCRIPTIONS = {
  viewer_state:
    "Read the running elmstead viewer: the connected pages and the selected page's state, camera, renderer counters, hover and URL. Returns a disconnected result (not an error) when no viewer or page is open.",
  viewer_act:
    `Call one viewer control on the running viewer and return its state once the change has been applied and drawn. ` +
    `"action" is one of: ${ACTIONS}. "args" is a named object of that action's arguments, e.g. ` +
    `{"action":"setCamera","args":{"spec":"6,4,8,3,1,2,1","projection":"orthographic"}}.`,
  viewer_query:
    `Read the shown model and scene. "kind" is one of: ${KINDS}. Arguments per kind: ` +
    `elements {elementKind, storey, idPrefix, ids, limit}; element {id}; pick {x, y} in CSS pixels from the canvas top-left; ` +
    `layers {layer, limit}; labels {labelKind: room|furnishing, limit}; diff {status: added|changed|removed, limit}; constraints {}.`,
  viewer_logs:
    "Read the page's recent console entries and uncaught errors, with sequence numbers. Options: since (entries after this sequence number), limit, clear (returns the selected entries, the whole buffer unless since or limit narrows it, then empties it). The result carries latestSeq; a since above latestSeq means a page reload reset the buffer.",
  viewer_eval:
    "Run JavaScript in the viewer page as the body of an async function with store (viewer state), api (the viewer API) and inspect (scene inspection) in scope, plus window and document. Returns its JSON result. timeoutMs bounds the wait; blocking code freezes the page.",
  viewer_screenshot:
    "Capture the viewer's rendered canvas as a PNG image, with its pixel dimensions and whether it was scaled or the page was hidden. maxDimension (default 2048) bounds the longest edge.",
} as const;

export function createServer(options: ServerOptions = {}): McpServer {
  const call = options.call ?? ((url: string, rpc: RpcCall) => callViewer(url, rpc, options.fetchImpl ?? fetch));
  const handlers = createToolHandlers({
    resolve: options.resolve ?? (() => resolveViewerUrl()),
    call,
  });
  const server = new McpServer({ name: "elmstead-viewer", version: "0.1.0" });
  const register = (name: keyof typeof DESCRIPTIONS, inputSchema: Record<string, z.ZodType>): void => {
    const handler: ToolHandler = handlers[name];
    server.registerTool(
      name,
      { description: DESCRIPTIONS[name], inputSchema },
      async (args) => (await handler(args as Record<string, unknown>)) as unknown as CallToolResult,
    );
  };
  register("viewer_state", { ...common });
  register("viewer_act", { ...common, ...TOOL_PARAMS.viewer_act.shape });
  register("viewer_query", { ...common, ...TOOL_PARAMS.viewer_query.shape });
  register("viewer_logs", { ...common, ...TOOL_PARAMS.viewer_logs.shape });
  register("viewer_eval", { ...common, ...TOOL_PARAMS.viewer_eval.shape });
  register("viewer_screenshot", { ...common, ...TOOL_PARAMS.viewer_screenshot.shape });
  return server;
}
