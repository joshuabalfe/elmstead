/**
 * The viewer's framing: the plan extent and the height range of the shown storeys, and the FRAMING
 * table that says, for every storey collection, how it counts toward them.
 */
import { describe, expect, it } from "vitest";
import everyKind from "./fixtures/every-kind.js";
import { FRAMING, shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { STOREY_COLLECTIONS } from "../src/shared/schema/kinds.js";
import { BuildingModelSchema, StoreySchema, type BuildingModel } from "../src/shared/schema/schema.js";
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

describe("FRAMING", () => {
  // The table is plain strings, so this pins its height column to what shownHeightRange does: each
  // collection marked "none" in the height column, framed alone on its storey, leaves the top at the
  // storey's floor. When the range starts counting one, this fails until its row says so.
  const fixture = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(everyKind)));
  const uncounted = STOREY_COLLECTIONS.filter((c) => FRAMING[c].height.startsWith("none"));

  it.each(uncounted)("does not count %s in the height range, as its row says", (collection) => {
    const m = fixture();
    const storey = m.storeys.find((s) => (s[collection] ?? []).length);
    expect(storey, `the every-kind fixture has ${collection}`).toBeDefined();
    for (const other of STOREY_COLLECTIONS)
      if (other !== collection && other !== "roofs") (storey as Record<string, unknown>)[other] = [];
    const { top } = shownHeightRange(m, (id) => id === storey!.id, false)!;
    expect(top).toBe(storey!.elevation);
  });
});
