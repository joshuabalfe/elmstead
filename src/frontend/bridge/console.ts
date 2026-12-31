/**
 * The page's console and error capture for the MCP bridge: a bounded ring buffer of the recent
 * console calls and uncaught errors, with sequence numbers that keep rising across clears and
 * remounts (module-level). Installed on import in the browser, so it catches startup errors.
 */
import type { LogEntry, LogLevel } from "../../shared/bridge.js";

const LEVELS: readonly LogLevel[] = ["log", "info", "warn", "error", "debug"];
const BUFFER_LIMIT = 500;

export interface LogBufferOptions {
  /** Most entries kept in the ring. */
  limit?: number;
  /** The clock, for tests. */
  now?: () => string;
}

export interface LogQueryOptions {
  /** Only entries with a sequence number greater than this. */
  since?: number;
  /** Keep only the most recent `limit` matching entries. */
  limit?: number;
  /** Empty the buffer after selecting these entries. */
  clear?: boolean;
}

export interface LogQueryResult {
  entries: LogEntry[];
  truncated: boolean;
  /** The highest sequence number this page has assigned; it survives clears, so a `since` above it means a reload reset the buffer. */
  latestSeq: number;
  hint?: string;
}

export interface LogBuffer {
  record(level: LogLevel, args: readonly unknown[]): LogEntry;
  recordError(error: unknown, fallback: string): LogEntry;
  query(options?: LogQueryOptions): LogQueryResult;
  size(): number;
  install(target?: { console?: Console; window?: Window }): () => void;
}

function formatArg(arg: unknown): string {
  if (typeof arg === "string") return arg;
  if (arg instanceof Error) return arg.message || arg.name;
  if (arg === undefined) return "undefined";
  if (typeof arg === "bigint") return `${arg}n`;
  if (typeof arg === "function" || typeof arg === "symbol") return String(arg);
  try {
    const json = JSON.stringify(arg);
    return json === undefined ? String(arg) : json;
  } catch {
    return String(arg);
  }
}

function stackOf(value: unknown): string | undefined {
  if (value instanceof Error && typeof value.stack === "string") return value.stack;
  return undefined;
}

export function createLogBuffer(options: LogBufferOptions = {}): LogBuffer {
  const limit = options.limit ?? BUFFER_LIMIT;
  const now = options.now ?? (() => new Date().toISOString());
  let seq = 0;
  const entries: LogEntry[] = [];

  function push(level: LogLevel, text: string, stack?: string): LogEntry {
    const entry: LogEntry = { seq: ++seq, time: now(), level, text, ...(stack ? { stack } : {}) };
    entries.push(entry);
    if (entries.length > limit) entries.splice(0, entries.length - limit);
    return entry;
  }

  function record(level: LogLevel, args: readonly unknown[]): LogEntry {
    const text = args.map(formatArg).join(" ");
    const stack = args.map(stackOf).find((s): s is string => s !== undefined);
    return push(level, text, stack);
  }

  function recordError(error: unknown, fallback: string): LogEntry {
    if (error instanceof Error) return push("error", error.message || fallback, error.stack);
    const text =
      typeof error === "string" && error ? error : error === undefined || error === null ? fallback : formatArg(error);
    return push("error", text);
  }

  function query(opts: LogQueryOptions = {}): LogQueryResult {
    const latestSeq = seq;
    // A since above anything this page has assigned means a reload reset the buffer: filter as
    // asked (no entries qualify) but do not clear entries the caller has not seen.
    const reset = opts.since !== undefined && opts.since > latestSeq;
    let selected = opts.since === undefined ? [...entries] : entries.filter((e) => e.seq > opts.since!);
    const truncated = opts.limit !== undefined && selected.length > opts.limit;
    if (opts.limit !== undefined) selected = selected.slice(-opts.limit);
    if (opts.clear && !reset) entries.length = 0;
    let hint: string | undefined;
    if (truncated) hint = "pass since or a larger limit to see older entries";
    else if (reset)
      hint = `sequence numbers restarted at 1 after a page reload; since ${opts.since} is ahead of this page's buffer (latestSeq ${latestSeq})${opts.clear ? "; the buffer was not cleared" : ""}`;
    return { entries: selected, truncated, latestSeq, ...(hint ? { hint } : {}) };
  }

  function install(target?: { console?: Console; window?: Window }): () => void {
    const consoleLike = target?.console ?? (typeof console !== "undefined" ? console : undefined);
    const windowLike = target?.window ?? (typeof window !== "undefined" ? window : undefined);
    const restores: (() => void)[] = [];
    if (consoleLike) {
      for (const level of LEVELS) {
        const original = consoleLike[level] as (...args: unknown[]) => unknown;
        if (typeof original !== "function") continue;
        const bound = original.bind(consoleLike);
        (consoleLike as unknown as Record<string, unknown>)[level] = (...args: unknown[]) => {
          record(level, args);
          return bound(...args);
        };
        restores.push(() => {
          (consoleLike as unknown as Record<string, unknown>)[level] = original;
        });
      }
    }
    if (windowLike) {
      const onError = (event: ErrorEvent) => {
        recordError(event.error ?? event.message, "uncaught error");
      };
      const onRejection = (event: PromiseRejectionEvent) => {
        recordError(event.reason, "unhandled rejection");
      };
      windowLike.addEventListener("error", onError as EventListener);
      windowLike.addEventListener("unhandledrejection", onRejection as EventListener);
      restores.push(() => {
        windowLike.removeEventListener("error", onError as EventListener);
        windowLike.removeEventListener("unhandledrejection", onRejection as EventListener);
      });
    }
    return () => {
      for (const restore of restores.splice(0)) restore();
    };
  }

  return { record, recordError, query, size: () => entries.length, install };
}

/** The page's log buffer; installed on import when a browser window is present. */
export const logBuffer = createLogBuffer();
if (typeof window !== "undefined") logBuffer.install();
