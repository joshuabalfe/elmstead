import { describe, expect, it } from "vitest";
import type { ModelDiff } from "../src/shared/diff/index.js";
import { changesState } from "../src/frontend/lib/changes.js";
import { DIFF_COLOURS } from "../src/frontend/lib/diff.js";

const entry = (id: string, storey?: string) => ({ id, kind: "wall", ...(storey ? { storey } : {}) });
const diff: ModelDiff = {
  added: [entry("wall-new", "ground"), entry("window-new", "ground"), entry("wall-upper", "first")],
  changed: [entry("door-wide", "ground")],
  removed: [entry("wall-old", "first")],
};
const storeys = [
  { id: "ground", name: "Ground floor" },
  { id: "first", name: "First floor" },
  { id: "attic", name: "Attic" },
];
const on = { added: true, changed: true, removed: true };
const all = () => true;

describe("changesState", () => {
  it("counts each category, in the panel's order, with its colours and whether it is checked", () => {
    const { categories } = changesState(diff, { ...on, changed: false }, storeys, all);
    expect(categories.map((c) => [c.status, c.count, c.checked])).toEqual([
      ["added", 3, true],
      ["changed", 1, false],
      ["removed", 1, true],
    ]);
    expect(categories[0]).toMatchObject({ fill: DIFF_COLOURS.added.fill, accent: DIFF_COLOURS.added.accent });
  });

  it("lists each storey's changes, signed, in the model's storey order", () => {
    const { groups } = changesState(diff, on, storeys, all);
    expect(groups.map((g) => [g.storeyId, g.storeyName])).toEqual([
      ["ground", "Ground floor"],
      ["first", "First floor"],
    ]);
    expect(groups[0]!.entries.map((e) => [e.id, e.status, e.label])).toEqual([
      ["wall-new", "added", "+ wall-new"],
      ["window-new", "added", "+ window-new"],
      ["door-wide", "changed", "~ door-wide"],
    ]);
    expect(groups[1]!.entries.map((e) => e.label)).toEqual(["+ wall-upper", "− wall-old"]);
    expect(groups[0]!.entries[0]!.color).toBe(DIFF_COLOURS.added.accent);
  });

  it("leaves an unchecked category's changes out of the list, but still counts them", () => {
    const { categories, groups } = changesState(diff, { ...on, added: false }, storeys, all);
    expect(categories[0]!.count).toBe(3);
    expect(groups.flatMap((g) => g.entries.map((e) => e.id))).toEqual(["door-wide", "wall-old"]);
  });

  it("lists only the shown storeys' changes, and counts every change", () => {
    const { categories, groups } = changesState(diff, on, storeys, (id) => id === "ground");
    expect(groups.map((g) => g.storeyId)).toEqual(["ground"]);
    expect(categories.map((c) => c.count)).toEqual([3, 1, 1]);
  });

  it("leaves out a storey with nothing to list, and a change that is on no storey", () => {
    const { groups } = changesState({ ...diff, added: [entry("component-x")] }, on, storeys, all);
    expect(groups.map((g) => g.storeyId)).toEqual(["ground", "first"]);
    expect(groups.flatMap((g) => g.entries.map((e) => e.id))).not.toContain("component-x");
    expect(changesState({ added: [], changed: [], removed: [] }, on, storeys, all).groups).toEqual([]);
  });
});
