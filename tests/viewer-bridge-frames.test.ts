import { describe, expect, it, vi } from "vitest";
import { waitFrames, type FrameClock } from "../src/frontend/lib/frames.js";

describe("waitFrames", () => {
  it("resolves at once on a hidden page without asking for a frame", async () => {
    const request = vi.fn();
    await waitFrames({ hidden: true, requestAnimationFrame: request });
    expect(request).not.toHaveBeenCalled();
  });

  it("waits the given number of visible frames", async () => {
    const queued: (() => void)[] = [];
    const clock: FrameClock = {
      hidden: false,
      requestAnimationFrame: (cb) => {
        queued.push(cb);
        return queued.length;
      },
    };
    let done = false;
    const promise = waitFrames(clock, 2).then(() => {
      done = true;
    });
    expect(queued).toHaveLength(1);
    queued.shift()!();
    await Promise.resolve();
    expect(done).toBe(false);
    expect(queued).toHaveLength(1);
    queued.shift()!();
    await promise;
    expect(done).toBe(true);
  });

  it("resolves at once for a non-positive count", async () => {
    const request = vi.fn();
    await waitFrames({ hidden: false, requestAnimationFrame: request }, 0);
    expect(request).not.toHaveBeenCalled();
  });

  it("resolves when the page becomes hidden mid-wait, unsubscribing", async () => {
    let listener: (() => void) | undefined;
    const unsubscribe = vi.fn(() => {
      listener = undefined;
    });
    const clock = {
      hidden: false,
      requestAnimationFrame: vi.fn(),
      onVisibilityChange: (cb: () => void) => {
        listener = cb;
        return unsubscribe;
      },
    };
    let resolved = false;
    const promise = waitFrames(clock).then(() => {
      resolved = true;
    });
    expect(listener).toBeDefined();
    clock.hidden = true;
    listener!();
    await promise;
    expect(resolved).toBe(true);
    expect(unsubscribe).toHaveBeenCalled();
    // Becoming visible does not matter once resolved; the frame never fired.
    expect(clock.requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it("ignores visibility changes while the page stays visible", async () => {
    let listener: (() => void) | undefined;
    const queued: (() => void)[] = [];
    const clock = {
      hidden: false,
      requestAnimationFrame: (cb: () => void) => {
        queued.push(cb);
        return queued.length;
      },
      onVisibilityChange: (cb: () => void) => {
        listener = cb;
        return () => {};
      },
    };
    let resolved = false;
    const promise = waitFrames(clock, 1).then(() => {
      resolved = true;
    });
    listener!();
    await Promise.resolve();
    expect(resolved).toBe(false);
    queued.shift()!();
    await promise;
    expect(resolved).toBe(true);
  });
});
