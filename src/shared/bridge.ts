/**
 * The development viewer bridge: the protocol between the Vite dev server, the viewer page and the
 * MCP server. Browser-safe (no Node imports); zod is already a shared dependency.
 *
 * The page talks to the dev server over Vite's hot channel: it sends `HELLO_EVENT` on connect (and
 * again when its model changes), receives `RPC_REQUEST_EVENT`, and answers with `RPC_REPLY_EVENT`.
 * The MCP server talks to the dev server over one HTTP route, `RPC_PATH`.
 */
import { z } from "zod";
import { CAMERA_VIEWS } from "./render/views.js";

export const RPC_PATH = "/__elmstead/rpc";
export const HELLO_EVENT = "elmstead:hello";
export const RPC_REQUEST_EVENT = "elmstead:rpc-request";
export const RPC_REPLY_EVENT = "elmstead:rpc-reply";

/** The name of the discovery record the dev server writes in the output directory. */
export const DISCOVERY_FILE = ".viewer.json";

export const DEFAULT_TIMEOUT_MS = 30_000;
export const MIN_TIMEOUT_MS = 250;
export const MAX_TIMEOUT_MS = 120_000;
/** The default cap on a list answer before it is cut with a hint. */
export const DEFAULT_LIST_LIMIT = 500;
/** The default cap on an evaluation result, in characters of JSON. */
export const DEFAULT_EVAL_LIMIT = 16_000;
/** The default longest edge of a screenshot, in pixels. */
export const DEFAULT_MAX_DIMENSION = 2048;

export interface RpcError {
  code: string;
  message: string;
  stack?: string;
}

export interface RpcOk {
  ok: true;
  result: unknown;
}

export interface RpcFail {
  ok: false;
  error: RpcError;
}

export type RpcReply = RpcOk | RpcFail;

/** The tools the bridge dispatcher answers, plus the dev server's own `__pages` request. */
export const RPC_METHODS = [
  "viewer_state",
  "viewer_act",
  "viewer_query",
  "viewer_logs",
  "viewer_eval",
  "viewer_screenshot",
] as const;
export type RpcMethod = (typeof RPC_METHODS)[number];
export const PAGES_METHOD = "__pages";

/** What the MCP server posts to `RPC_PATH`. */
export interface RpcCall {
  method: RpcMethod | typeof PAGES_METHOD;
  params?: unknown;
  client?: string;
  timeoutMs?: number;
}

/** What the dev server forwards to a page over `RPC_REQUEST_EVENT`. */
export interface RpcRequest {
  id: number;
  method: RpcMethod;
  params?: unknown;
  timeoutMs: number;
}

/** What the page sends over `RPC_REPLY_EVENT`. */
export type RpcReplyMessage = RpcReply & { id: number };

/** What a page sends over `HELLO_EVENT`, on connect and when its model changes. */
export interface HelloMessage {
  url: string;
  model?: string;
}

/** A connected viewer page, as the dev server lists it. */
export interface PageInfo {
  client: string;
  url: string;
  /** The shown model: `model`, or `model@revision` for a revision. */
  model?: string;
}

export interface PagesResult {
  pages: PageInfo[];
}

export const ok = (result: unknown): RpcOk => ({ ok: true, result });
export const fail = (code: string, message: string, stack?: string): RpcFail => ({
  ok: false,
  error: { code, message, ...(stack ? { stack } : {}) },
});

export const clampTimeout = (ms: number | undefined): number => {
  const value = Number.isFinite(ms) ? Math.round(ms as number) : DEFAULT_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, value));
};

// ---------------------------------------------------------------------------------------------
// Actions: the ViewerApi methods reachable through viewer_act, with their named arguments.

export const DIFF_STATUSES = ["added", "changed", "removed"] as const;
export const STYLE_IDS = ["plan", "ifc", "blueprint", "drawing-wash", "drawing-shade"] as const;
const direction = z.union([z.literal(1), z.literal(-1)]);

const ACT_ACTIONS = {
  chooseModel: z.object({ model: z.string() }),
  reloadModel: z.object({ name: z.string() }),
  chooseView: z.object({ view: z.enum(CAMERA_VIEWS) }),
  setCamera: z.object({
    spec: z.string(),
    projection: z.enum(["orthographic", "perspective"]).optional(),
  }),
  chooseStyle: z.object({ id: z.enum(STYLE_IDS) }),
  applyRevisionChoice: z.object({ rev: z.string().nullable() }),
  checkRevision: z.object({ rev: z.string() }),
  uncheckRevision: z.object({ rev: z.string() }),
  stepRevision: z.object({ direction }),
  applyStoreyChoice: z.object({ topId: z.string() }),
  setStoreys: z.object({ ids: z.array(z.string()) }),
  stepStorey: z.object({ direction }),
  toggleLabels: z.object({}),
  toggleFurnishingLabels: z.object({}),
  toggleFurniture: z.object({}),
  toggleGround: z.object({}),
  toggleContext: z.object({}),
  toggleContextGroup: z.object({ group: z.string() }),
  toggleConstraints: z.object({}),
  toggleIds: z.object({}),
  togglePerf: z.object({}),
  toggleMeasure: z.object({}),
  clearMeasurements: z.object({}),
  toggleWalk: z.object({}),
  toggleDiff: z.object({}),
  toggleXray: z.object({}),
  toggleOrthographic: z.object({}),
  toggleSun: z.object({}),
  setSun: z.object({ value: z.number() }),
  setChangeCategory: z.object({ status: z.enum(DIFF_STATUSES), on: z.boolean() }),
  flyToChange: z.object({ id: z.string(), status: z.enum(DIFF_STATUSES), storey: z.string() }),
} as const;

export type ActionName = keyof typeof ACT_ACTIONS;
export const ACTION_NAMES = Object.keys(ACT_ACTIONS) as ActionName[];

/** The argument schema for one action, or undefined when the action does not exist. */
export function actionSchema(name: string): z.ZodObject | undefined {
  if (!Object.hasOwn(ACT_ACTIONS, name)) return undefined;
  return (ACT_ACTIONS as Record<string, z.ZodObject>)[name];
}

/** The argument types of one action's field, with enum values and optional markers, for summaries. */
function argType(schema: z.ZodType): string {
  type ZodLike = {
    type?: string;
    options?: readonly unknown[];
    unwrap?: () => z.ZodType;
    values?: ReadonlySet<unknown>;
  };
  let current = schema as unknown as ZodLike;
  let optional = false;
  while (current.type === "optional" && typeof current.unwrap === "function") {
    optional = true;
    current = current.unwrap() as unknown as ZodLike;
  }
  let label: string | undefined;
  if (current.type === "enum" && Array.isArray(current.options)) {
    label = current.options.map((option) => JSON.stringify(option)).join("|");
  } else if (current.type === "union" && Array.isArray(current.options)) {
    const values = current.options.map((option) => {
      const literal = option as ZodLike;
      return literal.type === "literal" && literal.values ? [...literal.values][0] : undefined;
    });
    if (values.every((value) => value !== undefined)) label = values.map((value) => JSON.stringify(value)).join("|");
  } else if (current.type === "nullable" && typeof current.unwrap === "function") {
    label = `${argType(current.unwrap())}|null`;
  } else if (current.type === "array") {
    label = "array";
  } else if (current.type === "object") {
    label = "object";
  }
  const name = label ?? current.type ?? "value";
  return optional ? `${name}?` : name;
}

/** A one-line summary of an action's arguments, with enum values, for error messages and the tool description. */
export function actionSummary(name: ActionName): string {
  const shape = (ACT_ACTIONS[name] as z.ZodObject).shape as Record<string, z.ZodType>;
  const keys = Object.keys(shape);
  if (!keys.length) return `${name}()`;
  return `${name}(${keys.map((key) => `${key}: ${argType(shape[key]!)}`).join(", ")})`;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------------------------
// Queries: the kinds viewer_query answers.

export const QUERY_KINDS = ["elements", "element", "pick", "layers", "labels", "diff", "constraints"] as const;
export type QueryKind = (typeof QUERY_KINDS)[number];

const listLimit = z.number().int().positive().optional();

const QUERY_SCHEMAS = {
  elements: z.object({
    kind: z.literal("elements"),
    elementKind: z.string().optional(),
    storey: z.string().optional(),
    idPrefix: z.string().optional(),
    ids: z.array(z.string()).optional(),
    limit: listLimit,
  }),
  element: z.object({ kind: z.literal("element"), id: z.string() }),
  pick: z.object({ kind: z.literal("pick"), x: z.number(), y: z.number() }),
  layers: z.object({ kind: z.literal("layers"), layer: z.string().optional(), limit: listLimit }),
  labels: z.object({
    kind: z.literal("labels"),
    labelKind: z.enum(["room", "furnishing"]).optional(),
    limit: listLimit,
  }),
  diff: z.object({ kind: z.literal("diff"), status: z.enum(DIFF_STATUSES).optional(), limit: listLimit }),
  constraints: z.object({ kind: z.literal("constraints") }),
} as const;

export type QueryArgs = z.infer<(typeof QUERY_SCHEMAS)[QueryKind]>;

export function querySchema(kind: string): z.ZodObject | undefined {
  if (!Object.hasOwn(QUERY_SCHEMAS, kind)) return undefined;
  return (QUERY_SCHEMAS as Record<string, z.ZodObject>)[kind];
}

// ---------------------------------------------------------------------------------------------
// Tool parameters, shared by the MCP server's input schemas and the page dispatcher.

export const LOG_LEVELS = ["log", "info", "warn", "error", "debug"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface LogEntry {
  seq: number;
  time: string;
  level: LogLevel;
  text: string;
  stack?: string;
}

export const TOOL_PARAMS = {
  viewer_state: z.object({}),
  viewer_act: z.object({ action: z.string(), args: z.unknown().optional() }),
  viewer_query: z.object({
    kind: z.string(),
    elementKind: z.string().optional(),
    storey: z.string().optional(),
    idPrefix: z.string().optional(),
    ids: z.array(z.string()).optional(),
    id: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    layer: z.string().optional(),
    labelKind: z.enum(["room", "furnishing"]).optional(),
    status: z.enum(DIFF_STATUSES).optional(),
    limit: listLimit,
  }),
  viewer_logs: z.object({
    since: z.number().int().optional(),
    limit: listLimit,
    clear: z.boolean().optional(),
  }),
  viewer_eval: z.object({ code: z.string() }),
  viewer_screenshot: z.object({ maxDimension: z.number().int().positive().optional() }),
} as const;

/** Common arguments every tool accepts. */
export interface CommonArgs {
  client?: string;
  timeoutMs?: number;
}
