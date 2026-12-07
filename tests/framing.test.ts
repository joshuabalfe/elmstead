import { describe, expect, it } from "vitest";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { roofedCottage } from "./support/roof.js";

// A cottage 8 m by 6 m whose ground storey also carries a gable over it and a mono-pitch roof that
// reaches 12 m east, past the walls. The cottage's two downpipes stand 94 mm outside its south and
// north walls and reach 2550 mm, above the 2400 mm walls.
const model = roofedCottage();
const all = () => true;

describe("shownPlanExtent", () => {
  it("is the extent of the shown storeys' plan geometry", () => {
    expect(shownPlanExtent(model, all, false)).toEqual({ minX: 0, maxX: 8000, minY: -94, maxY: 6094 });
  });

  it("includes a roof's overhang only while its roof is drawn", () => {
    // On the Roof notch the mono-pitch roof's outline widens the frame; hidden, it must not.
    expect(shownPlanExtent(model, all, true)).toEqual({ minX: 0, maxX: 12000, minY: -94, maxY: 6094 });
    expect(shownPlanExtent(model, all, false)!.maxX).toBe(8000);
  });

  it("is null when no storey is shown", () => {
    expect(shownPlanExtent(model, () => false, true)).toBeNull();
  });
});

describe("shownHeightRange", () => {
  it("runs from under the lowest slab to the tallest wall", () => {
    expect(shownHeightRange(model, all, false)).toEqual({ bottom: -150, top: 2550 });
  });

  it("rises to a drawn roof's ridge", () => {
    const { top } = shownHeightRange(model, all, true)!;
    expect(top).toBeGreaterThan(5000);
    expect(top).toBeCloseTo(5544.985, 2);
  });

  it("is null when no storey is shown", () => {
    expect(shownHeightRange(model, () => false, true)).toBeNull();
  });
});
