/**
 * What `?labels=`, `?furniture=`, `?ids=`, `?measure=`, `?walk=` and `?roof=` ask for, and what a
 * snapshot ignores.
 */
import { describe, expect, it } from "vitest";
import { askedFor, onUnlessOff, onUnlessSnapshot, roofNotchRequested } from "../src/frontend/lib/switches.js";

const url = (query: string) => new URLSearchParams(query);

describe("onUnlessSnapshot", () => {
  it("is on by default and off in a snapshot", () => {
    expect(onUnlessSnapshot(url(""), "labels", false)).toBe(true);
    expect(onUnlessSnapshot(url("snapshot=1"), "labels", true)).toBe(false);
  });

  it("is turned off by =0, and turned on in a snapshot only by =1", () => {
    expect(onUnlessSnapshot(url("labels=0"), "labels", false)).toBe(false);
    expect(onUnlessSnapshot(url("snapshot=1&labels=1"), "labels", true)).toBe(true);
    expect(onUnlessSnapshot(url("snapshot=1&labels=0"), "labels", true)).toBe(false);
  });

  it("reads only its own key, so ?labels=0 leaves the furnishing labels on and the reverse", () => {
    expect(onUnlessSnapshot(url("labels=0"), "furniture", false)).toBe(true);
    expect(onUnlessSnapshot(url("furniture=0"), "labels", false)).toBe(true);
    expect(onUnlessSnapshot(url("snapshot=1&labels=1"), "furniture", true)).toBe(false);
  });
});

describe("onUnlessOff", () => {
  it("is on by default, snapshots included, and turned off only by =0", () => {
    expect(onUnlessOff(url(""), "furnishings")).toBe(true);
    expect(onUnlessOff(url("snapshot=1"), "furnishings")).toBe(true);
    expect(onUnlessOff(url("furnishings=1"), "furnishings")).toBe(true);
    expect(onUnlessOff(url("furnishings=0"), "furnishings")).toBe(false);
    expect(onUnlessOff(url("snapshot=1&furnishings=0"), "furnishings")).toBe(false);
  });
});

describe("askedFor", () => {
  it("is off until the URL says =1, and never in a snapshot", () => {
    for (const key of ["ids", "measure", "walk"]) {
      expect(askedFor(url(""), key, false), key).toBe(false);
      expect(askedFor(url(`${key}=0`), key, false), key).toBe(false);
      expect(askedFor(url(`${key}=1`), key, false), key).toBe(true);
      expect(askedFor(url(`snapshot=1&${key}=1`), key, true), key).toBe(false);
    }
  });
});

describe("roofNotchRequested", () => {
  it("opens an interactive viewer on the topmost storey, not the Roof notch", () => {
    expect(roofNotchRequested(url(""), false)).toBe(false);
    expect(roofNotchRequested(url("roof=0"), false)).toBe(false);
  });

  it("opens a snapshot on the Roof notch, unless ?roof=0 or ?storeys= says otherwise", () => {
    expect(roofNotchRequested(url("snapshot=1"), true)).toBe(true);
    expect(roofNotchRequested(url("snapshot=1&roof=0"), true)).toBe(false);
    expect(roofNotchRequested(url("snapshot=1&storeys=storey-attic"), true)).toBe(false);
  });

  it("lets ?roof=1 choose the Roof notch anywhere, even with ?storeys=", () => {
    expect(roofNotchRequested(url("roof=1"), false)).toBe(true);
    expect(roofNotchRequested(url("snapshot=1&roof=1&storeys=storey-attic"), true)).toBe(true);
  });
});
