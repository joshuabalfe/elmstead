/**
 * Trees (proof of concept): the parts each form builds, the volume they sum to, the footprint and
 * the check on the four lengths. The IFC body and the round trip are covered by every-kind.test.ts.
 */
import { describe, expect, it } from "vitest";
import { checkTrees } from "../src/backend/checks/model.js";
import { mm, pt, tree } from "../src/backend/model/index.js";
import { treeFootprint, treeGeometry, treePartVolume } from "../src/shared/geometry/tree.js";
import { BuildingModelSchema, TREE_FORMS, type BuildingModel, type Tree } from "../src/shared/schema/schema.js";
import everyKind from "./fixtures/every-kind.js";

const size = { trunkDiameter: mm(400), trunkHeight: mm(3000), height: mm(8000), canopyDiameter: mm(5000) };
const treeOf = (form: Tree["form"]) => tree(`tree-${form}`, form, pt(mm(0), mm(0)), size);

describe("treeGeometry", () => {
  it.each(TREE_FORMS)("builds a %s from parts with a positive volume that sum to the tree's", (form) => {
    const g = treeGeometry(treeOf(form));
    expect(g.parts.length).toBeGreaterThan(0);
    for (const p of g.parts) expect(treePartVolume(p), p.role).toBeGreaterThan(0);
    expect(g.volume).toBeCloseTo(
      g.parts.reduce((sum, p) => sum + treePartVolume(p), 0),
      3,
    );
  });

  it.each(TREE_FORMS)("keeps a %s's trunk a unit-length axis and its profile frame square", (form) => {
    for (const p of treeGeometry(treeOf(form)).parts) {
      expect(Math.hypot(p.axis.x, p.axis.y, p.axis.z), p.role).toBeCloseTo(1, 9);
      expect(p.axis.x * p.ref.x + p.axis.y * p.ref.y + p.axis.z * p.ref.z, p.role).toBeCloseTo(0, 9);
    }
  });

  it("stands the cordyline on four limbs, one rising above the rest", () => {
    const limbs = treeGeometry(treeOf("cordyline")).parts.filter((p) => p.role === "trunk" && p.axis.z < 1);
    const tops = new Map<string, number>();
    for (const p of limbs) {
      const key = `${p.axis.x.toFixed(3)},${p.axis.y.toFixed(3)}`;
      tops.set(key, Math.max(tops.get(key) ?? 0, p.origin.z + p.axis.z * p.length));
    }
    expect(tops.size).toBe(4);
    const heights = [...tops.values()].sort((a, b) => a - b);
    expect(heights[3]).toBeGreaterThan(heights[2]! + 100);
    expect(heights[2]).toBeCloseTo(heights[0]!, 3);
  });

  it("lifts a tree by its elevationOffset", () => {
    expect(treeGeometry({ ...treeOf("round"), elevationOffset: mm(250) }).base).toBe(250);
    expect(treeGeometry(treeOf("round")).base).toBe(0);
  });
});

describe("treeFootprint", () => {
  it("is the crown's circle round the trunk", () => {
    const at = pt(mm(1000), mm(2000));
    for (const v of treeFootprint({ at, canopyDiameter: mm(5000) }))
      expect(Math.hypot(v.x - 1000, v.y - 2000)).toBeCloseTo(2500, 6);
  });
});

describe("checkTrees", () => {
  const withTree = (t: Tree): BuildingModel => {
    const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(everyKind)));
    m.storeys[0]!.trees = [t];
    return m;
  };

  it("accepts a tree with a crown above its trunk", () => {
    expect(checkTrees(withTree(treeOf("round")))).toEqual([]);
  });

  it("rejects a tree whose height does not clear its trunk", () => {
    const issues = checkTrees(withTree({ ...treeOf("round"), height: mm(3000) }));
    expect(issues.map((i) => i.message)).toEqual(["tree has no crown: height is not above trunkHeight"]);
  });

  it("rejects a crown no wider than its trunk", () => {
    const issues = checkTrees(withTree({ ...treeOf("round"), canopyDiameter: mm(400) }));
    expect(issues.map((i) => i.message)).toEqual(["tree's crown is no wider than its trunk"]);
  });
});
