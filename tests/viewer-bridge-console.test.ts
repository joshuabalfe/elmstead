import { describe, expect, it, vi } from "vitest";
import { createLogBuffer } from "../src/frontend/bridge/console.js";

describe("console log buffer", () => {
  it("records entries with rising sequence numbers and formatting", () => {
    const buffer = createLogBuffer({ now: () => "2026-01-01T00:00:00.000Z" });
    const first = buffer.record("warn", ["careful", 3, { a: 1 }]);
    const second = buffer.record("error", [new Error("broken")]);
    expect(first).toMatchObject({ seq: 1, level: "warn", text: 'careful 3 {"a":1}', time: "2026-01-01T00:00:00.000Z" });
    expect(second.seq).toBe(2);
    expect(second.text).toBe("broken");
    expect(second.stack).toContain("Error: broken");
  });

  it("filters by since and keeps the most recent limit entries with a hint", () => {
    const buffer = createLogBuffer();
    for (let i = 1; i <= 5; i++) buffer.record("log", [`line ${i}`]);
    const afterTwo = buffer.query({ since: 2 });
    expect(afterTwo.entries.map((e) => e.seq)).toEqual([3, 4, 5]);
    expect(afterTwo.truncated).toBe(false);
    const limited = buffer.query({ since: 1, limit: 2 });
    expect(limited.entries.map((e) => e.seq)).toEqual([4, 5]);
    expect(limited.truncated).toBe(true);
    expect(limited.hint).toContain("since");
  });

  it("keeps the buffer bounded, dropping the oldest entries", () => {
    const buffer = createLogBuffer({ limit: 3 });
    for (let i = 1; i <= 5; i++) buffer.record("log", [`line ${i}`]);
    expect(buffer.size()).toBe(3);
    expect(buffer.query().entries.map((e) => e.text)).toEqual(["line 3", "line 4", "line 5"]);
  });

  it("clear returns the selected entries, empties the buffer and keeps sequence numbers rising", () => {
    const buffer = createLogBuffer();
    buffer.record("log", ["first"]);
    buffer.record("warn", ["second"]);
    const cleared = buffer.query({ since: 1, clear: true });
    expect(cleared.entries.map((e) => e.text)).toEqual(["second"]);
    expect(buffer.size()).toBe(0);
    expect(buffer.query().entries).toEqual([]);
    const next = buffer.record("log", ["third"]);
    expect(next.seq).toBe(3);
  });

  it("reports latestSeq and hints when since is ahead of it after a page reload", () => {
    const buffer = createLogBuffer();
    buffer.record("log", ["one"]);
    buffer.record("log", ["two"]);
    const normal = buffer.query({ since: 1 });
    expect(normal.latestSeq).toBe(2);
    expect(normal.hint).toBeUndefined();
    const reset = buffer.query({ since: 15 });
    expect(reset.entries).toEqual([]);
    expect(reset.latestSeq).toBe(2);
    expect(reset.hint).toContain("restarted");
    // Clearing with a stale since must not discard entries the caller has not seen.
    const resetClear = buffer.query({ since: 15, clear: true });
    expect(resetClear.entries).toEqual([]);
    expect(resetClear.hint).toContain("not cleared");
    expect(buffer.size()).toBe(2);
    const cleared = buffer.query({ clear: true });
    expect(cleared.entries).toHaveLength(2);
    expect(cleared.latestSeq).toBe(2);
    expect(buffer.record("log", ["three"]).seq).toBe(3);
  });

  it("records uncaught errors and rejections from strings and errors", () => {
    const buffer = createLogBuffer();
    const fromError = buffer.recordError(new TypeError("bad"), "uncaught");
    expect(fromError.level).toBe("error");
    expect(fromError.text).toBe("bad");
    expect(fromError.stack).toContain("TypeError");
    const fromString = buffer.recordError("oops", "uncaught");
    expect(fromString.text).toBe("oops");
    const fromNothing = buffer.recordError(undefined, "uncaught");
    expect(fromNothing.text).toBe("uncaught");
  });

  it("installs console wrappers that keep return values, and restores them", () => {
    const buffer = createLogBuffer();
    const inner = vi.fn((..._args: unknown[]) => "returned");
    const consoleLike = {
      log: inner,
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    } as unknown as Console;
    const original = consoleLike.log;
    const restore = buffer.install({ console: consoleLike });
    expect(consoleLike.log("hello", 2)).toBe("returned");
    expect(inner).toHaveBeenCalledWith("hello", 2);
    expect(buffer.query().entries[0]).toMatchObject({ level: "log", text: "hello 2" });
    restore();
    expect(consoleLike.log).toBe(original);
  });
});
