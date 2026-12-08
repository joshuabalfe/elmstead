/**
 * The viewer's framing: the plan extent and the height range of the shown storeys. How each storey
 * collection counts toward them is STOREY_EXTENTS', checked collection by collection in extent.test.ts.
 */
import { describe, expect, it } from "vitest";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { StoreySchema } from "../src/shared/schema/schema.js";
import { roofedCottage } from "./support/roof.js";

// A cottage 8 m by 6 m whose ground storey also carries a gable over it and a mono-pitch roof that
// reaches 12 m east, past the walls.
const model = roofedCottage();
const all = () => true;

describe("shownPlanExtent", () => {
  it("is the extent of the shown storeys' plan geometry", () => {
    expect(shownPlanExtent(model, all, false)).toEqual({ minX: 0, maxX: 8000, minY: 0, maxY: 6000 });
  });

  it("includes a roof's overhang only while its roof is drawn", () => {
    // On the Roof notch the mono-pitch roof's outline widens the frame; hidden, it must not.
    expect(shownPlanExtent(model, all, true)).toEqual({ minX: 0, maxX: 12000, minY: 0, maxY: 6000 });
    expect(shownPlanExtent(model, all, false)!.maxX).toBe(8000);
  });

  it("is null when no storey is shown", () => {
    expect(shownPlanExtent(model, () => false, true)).toBeNull();
  });
});

describe("shownHeightRange", () => {
  it("runs from under the lowest slab to the tallest wall", () => {
    expect(shownHeightRange(model, all, false)).toEqual({ bottom: -150, top: 2400 });
  });

  it("rises to a drawn roof's ridge", () => {
    const { top } = shownHeightRange(model, all, true)!;
    expect(top).toBeGreaterThan(5000);
    expect(top).toBeCloseTo(5544.985, 2);
  });

  it("is null when no storey is shown", () => {
    expect(shownHeightRange(model, () => false, true)).toBeNull();
  });

  it("rises to the railings and furnishings of a storey with no walls", () => {
    // A street level: a guard rail on a 300 mm upstand and a 1800 mm shelf, and nothing else.
    const street = StoreySchema.parse({
      id: "storey-street",
      name: "Street",
      elevation: -1000,
      walls: [],
      openings: [],
      slabs: [],
      rooms: [],
      railings: [{ id: "railing-a", start: { x: 0, y: 0 }, end: { x: 2000, y: 0 }, height: 900, startBase: 300 }],
      furnishings: [{ id: "shelf-a", kind: "shelf", at: { x: 1000, y: 1000 } }],
    });
    expect(shownHeightRange({ storeys: [street] }, all, false)).toEqual({ bottom: -1000, top: 800 });
    const low = { ...street, furnishings: [] };
    expect(shownHeightRange({ storeys: [low] }, all, false)).toEqual({ bottom: -1000, top: 200 });
  });
});
