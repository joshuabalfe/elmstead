/**
 * The serial task queue and the frame hold the session and the view changes share.
 */
import { describe, expect, it } from "vitest";
import { createFrameHold, createTaskQueue } from "../src/frontend/lib/sequencing.js";

const later = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
};

describe("createTaskQueue", () => {
  it("runs tasks one after another, even when an earlier one is slower", async () => {
    const queue = createTaskQueue();
    const log: string[] = [];
    const slow = later();
    const first = queue.enqueue(async () => {
      log.push("first starts");
      await slow.promise;
      log.push("first ends");
    });
    const second = queue.enqueue(async () => void log.push("second"));
    await Promise.resolve();
    expect(log).toEqual(["first starts"]);
    slow.resolve();
    await Promise.all([first, second]);
    expect(log).toEqual(["first starts", "first ends", "second"]);
  });

  it("hands a failure to onError and carries on with the next task", async () => {
    const queue = createTaskQueue();
    const errors: unknown[] = [];
    const log: string[] = [];
    await queue.enqueue(
      async () => {
        throw new Error("boom");
      },
      (e) => errors.push(e),
    );
    await queue.enqueue(async () => void log.push("next"));
    expect(errors).toHaveLength(1);
    expect(log).toEqual(["next"]);
  });

  it("rejects only the failing task when it has no handler, and carries on with the next", async () => {
    const queue = createTaskQueue();
    const log: string[] = [];
    await expect(
      queue.enqueue(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    await expect(queue.enqueue(async () => void log.push("next"))).resolves.toBeUndefined();
    await expect(queue.idle()).resolves.toBeUndefined();
    expect(log).toEqual(["next"]);
  });

  it("is idle at once when nothing is queued", async () => {
    await expect(createTaskQueue().idle()).resolves.toBeUndefined();
  });

  it("waits in idle for tasks queued while it waited", async () => {
    const queue = createTaskQueue();
    const log: string[] = [];
    const slow = later();
    void queue.enqueue(async () => {
      await slow.promise;
      // Queued by a task that is itself running on the queue, after idle() began to wait.
      void queue.enqueue(async () => void log.push("queued meanwhile"));
    });
    const idle = queue.idle().then(() => log.push("idle"));
    slow.resolve();
    await idle;
    expect(log).toEqual(["queued meanwhile", "idle"]);
  });
});

describe("createFrameHold", () => {
  const make = () => {
    const log: boolean[] = [];
    return { log, frames: createFrameHold((on) => log.push(on)) };
  };

  it("stops drawing for a hold and draws again when it ends", () => {
    const { log, frames } = make();
    const release = frames.hold();
    expect(log).toEqual([false]);
    release();
    expect(log).toEqual([false, true]);
  });

  it("draws again only when the last of nested holds ends", () => {
    const { log, frames } = make();
    const outer = frames.hold();
    const inner = frames.hold();
    inner();
    expect(log.at(-1)).toBe(false);
    outer();
    expect(log.at(-1)).toBe(true);
  });

  it("holds for the duration of the work, and ends the hold when the work fails", async () => {
    const { log, frames } = make();
    await frames.during(async () => void log.push(log.at(-1) === false));
    expect(log).toEqual([false, true, true]);
    await expect(
      frames.during(async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(log.at(-1)).toBe(true);
  });
});
