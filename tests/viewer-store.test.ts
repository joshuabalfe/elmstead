import { describe, expect, it } from "vitest";
import { ViewerStore, guardedStore } from "../src/frontend/state/store.js";

describe("guardedStore", () => {
  it("passes writes through until stopped, then drops them", () => {
    const shared = new ViewerStore();
    let stopped = false;
    const guarded = guardedStore(shared, () => stopped);
    let notified = 0;
    guarded.subscribe(() => notified++);

    guarded.set({ status: "loading" });
    expect(shared.getSnapshot().status).toBe("loading");
    expect(guarded.getSnapshot()).toBe(shared.getSnapshot());
    expect(notified).toBe(1);

    stopped = true;
    guarded.set({ status: "stale", walking: true });
    expect(shared.getSnapshot().status).toBe("loading");
    expect(shared.getSnapshot().walking).toBe(false);
    expect(notified).toBe(1);

    // The shared store itself still takes writes: they belong to the next viewer.
    shared.set({ status: "next" });
    expect(guarded.getSnapshot().status).toBe("next");
  });
});
