import { describe, expect, it } from "vitest";
import { roofUnit } from "../src/frontend/lib/storeys.js";
import {
  assignItems,
  easeFactor,
  easeToward,
  planTransitions,
  sameSet,
  shouldSweep,
  sweepHeight,
  sweepUnits,
  targetUnits,
} from "../src/frontend/lib/sweep.js";
import type { Storey } from "../src/shared/schema/schema.js";
import { roofedCottage } from "./support/roof.js";

/** A bare storey whose top, by its one slab, is `top` mm above its elevation. */
const storey = (id: string, elevation: number, top: number, roofed = false): Storey =>
  ({
    id,
    elevation,
    walls: [],
    openings: [],
    slabs: [{ elevationOffset: top }],
    ...(roofed ? { roofs: [{ id: `roof-${id}`, planes: [] }] } : {}),
  }) as unknown as Storey;

// Three storeys given out of order, the top one roofed.
const model = { storeys: [storey("first", 3000, 2500), storey("ground", 0, 2500, true), storey("attic", 6000, 2000)] };
const upTo = (ids: string[]) => (id: string) => ids.includes(id);

describe("sweepUnits", () => {
  it("lists the storeys lowest first, then each roofed storey's roofs", () => {
    expect(sweepUnits(model).map((u) => [u.id, u.storey, u.roof])).toEqual([
      ["ground", "ground", false],
      ["first", "first", false],
      ["attic", "attic", false],
      [roofUnit("ground"), "ground", true],
    ]);
  });

  it("gives a storey the height of its top, and a roof its ridge", () => {
    const tops = Object.fromEntries(sweepUnits(model).map((u) => [u.id, u.top]));
    expect(tops.ground).toBe(2.5);
    expect(tops.first).toBe(5.5);
    expect(tops.attic).toBe(8);
    const { top } = sweepUnits(roofedCottage()).find((u) => u.roof)!;
    expect(top).toBeCloseTo(5.545, 3);
  });
});

describe("targetUnits", () => {
  it("is the shown storeys, plus the roofs drawn with them", () => {
    expect([...targetUnits(model, upTo(["ground"]), false)]).toEqual(["ground"]);
    expect([...targetUnits(model, upTo(["ground", "first"]), false)].sort()).toEqual([
      "first",
      "ground",
      roofUnit("ground"),
    ]);
  });

  it("draws every shown storey's roofs on the Roof notch", () => {
    expect(targetUnits(model, upTo(["ground"]), true).has(roofUnit("ground"))).toBe(true);
  });

  it("leaves out a hidden storey and its roofs", () => {
    expect(targetUnits(model, upTo(["first"]), true).size).toBe(1);
  });
});

describe("sweepHeight", () => {
  const units = sweepUnits(model);

  it("is the highest top of the units shown, plus the margin", () => {
    expect(sweepHeight(units, new Set(["ground"]), 0.012)).toBeCloseTo(2.512);
    expect(sweepHeight(units, new Set(["ground", "first"]), 0.012)).toBeCloseTo(5.512);
  });

  it("counts a roof's ridge, and rests at the margin when nothing is shown", () => {
    const withRoof = sweepUnits(roofedCottage());
    expect(sweepHeight(withRoof, new Set(withRoof.map((u) => u.id)), 0)).toBeCloseTo(5.545, 3);
    expect(sweepHeight(units, new Set(), 0.012)).toBe(0.012);
  });
});

describe("assignItems", () => {
  const owner = new Map([
    ["wall-a", "ground"],
    ["room-a", "ground"],
    ["roof-a-front", "ground"],
    ["wall-b", "first"],
  ]);
  const roofParts = new Set(["roof-a-front"]);

  it("gives each item to the storey that owns its Tag, or Name for a space", () => {
    const { byStorey } = assignItems(
      [
        [1, "wall-a"],
        [2, "room-a"],
        [3, "wall-b"],
      ],
      owner,
      roofParts,
      new Set(),
    );
    expect(byStorey.get("ground")).toEqual([1, 2]);
    expect(byStorey.get("first")).toEqual([3]);
  });

  it("keeps a roof plane or window apart from its storey's own items", () => {
    const { byStorey, roofsByStorey } = assignItems(
      [
        [1, "wall-a"],
        [2, "roof-a-front"],
      ],
      owner,
      roofParts,
      new Set(),
    );
    expect(byStorey.get("ground")).toEqual([1]);
    expect(roofsByStorey.get("ground")).toEqual([2]);
  });

  it("keeps only a dormer's roof slab with the roof: its walls and window stay with the storey", () => {
    const { byStorey, roofsByStorey } = assignItems(
      [
        [1, "dormer-a"],
        [2, "dormer-a"],
        [3, "dormer-a"],
      ],
      new Map([["dormer-a", "ground"]]),
      new Set(), // the dormer id itself is split by the item, not a roof part
      new Set(),
      new Set([2]),
    );
    expect(byStorey.get("ground")).toEqual([1, 3]);
    expect(roofsByStorey.get("ground")).toEqual([2]);
  });

  it("collects furnishings whatever storey they are on, and keeps them among their storey's items", () => {
    const { byStorey, furnishings } = assignItems(
      [
        [1, "wall-a"],
        [2, "sofa-a"],
        [3, "sofa-unowned"],
      ],
      new Map([...owner, ["sofa-a", "ground"]]),
      roofParts,
      new Set(["sofa-a", "sofa-unowned"]),
    );
    expect([...furnishings]).toEqual([2, 3]);
    expect(byStorey.get("ground")).toEqual([1, 2]);
  });

  it("leaves out items that name no model element", () => {
    const { byStorey, roofsByStorey } = assignItems(
      [
        [1, undefined],
        [2, ""],
        [3, "unknown"],
      ],
      owner,
      roofParts,
      new Set(),
    );
    expect(byStorey.size + roofsByStorey.size).toBe(0);
  });
});

describe("planTransitions", () => {
  const ids = ["ground", "first", "attic"];
  const set = (...v: string[]) => new Set(v);

  it("leaves alone a unit whose being shown does not change", () => {
    expect(planTransitions(ids, set(), set("ground", "first"), set("ground", "first"))).toEqual([]);
  });

  it("fades out a shown unit the selection drops, and fades in a hidden one it adds", () => {
    expect(planTransitions(ids, set(), set("ground", "first", "attic"), set("ground", "first"))).toEqual([
      { id: "attic", inTarget: false, moving: false },
    ]);
    expect(planTransitions(ids, set(), set("ground"), set("ground", "first"))).toEqual([
      { id: "first", inTarget: true, moving: false },
    ]);
  });

  it("points a unit already moving at where it now belongs, even if that is where it started", () => {
    // `attic` was fading out; the user stepped back up, so it fades back in, though it counts as shown.
    expect(
      planTransitions(ids, set("attic"), set("ground", "first", "attic"), set("ground", "first", "attic")),
    ).toEqual([{ id: "attic", inTarget: true, moving: true }]);
  });
});

describe("sameSet", () => {
  it("compares ids regardless of order", () => {
    expect(sameSet(new Set(["a", "b"]), new Set(["b", "a"]))).toBe(true);
    expect(sameSet(new Set(["a"]), new Set(["a", "b"]))).toBe(false);
    expect(sameSet(new Set(["a", "c"]), new Set(["a", "b"]))).toBe(false);
  });
});

describe("shouldSweep", () => {
  const on = { animate: true, snapshot: false, diff: false, reducedMotion: false };

  it("sweeps an animated choice, and applies one at once for a snapshot, Diff or reduced motion", () => {
    expect(shouldSweep(on)).toBe(true);
    expect(shouldSweep({ ...on, animate: false })).toBe(false);
    expect(shouldSweep({ ...on, snapshot: true })).toBe(false);
    expect(shouldSweep({ ...on, diff: true })).toBe(false);
    expect(shouldSweep({ ...on, reducedMotion: true })).toBe(false);
  });
});

describe("easing", () => {
  const TAU = 20;

  it("covers 1 − e^(−dt/τ) of the distance in a frame, and none when no time passes", () => {
    expect(easeFactor(0, TAU)).toBe(0);
    expect(easeFactor(TAU, TAU)).toBeCloseTo(1 - Math.exp(-1));
    expect(easeFactor(-5, TAU)).toBe(0);
  });

  it("counts a long frame as 64 ms, so a stalled tab does not jump to the end", () => {
    expect(easeFactor(5000, TAU)).toBe(easeFactor(64, TAU));
    expect(easeFactor(64, TAU)).toBeLessThan(1);
  });

  it("moves a value toward its target, and lands on it once within epsilon", () => {
    expect(easeToward(0, 1, 0.5, 0.01)).toBe(0.5);
    expect(easeToward(0.995, 1, 0.5, 0.01)).toBe(1);
    expect(easeToward(1, 0, 0.25, 0.01)).toBe(0.75);
  });

  it("arrives in finitely many steps at about 95% after three time constants", () => {
    let v = 0;
    let steps = 0;
    for (; v !== 1 && steps < 1000; steps++) v = easeToward(v, 1, easeFactor(16, TAU), 0.01);
    expect(v).toBe(1);
    expect(steps).toBeLessThan(40);
    expect(easeToward(0, 1, easeFactor(3 * TAU, TAU), 0)).toBeCloseTo(0.95, 2);
  });
});
