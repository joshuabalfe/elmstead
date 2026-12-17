import { describe, expect, it } from "vitest";
import {
  ancestorsOf,
  applied,
  check,
  checkable,
  effectiveLayers,
  emptyStack,
  parseStack,
  parentRevision,
  primaryOf,
  stackParams,
  stepStack,
  uncheck,
} from "../src/frontend/lib/revision-stack.js";
import { groupModels } from "../src/frontend/lib/revisions.js";

const group = (...names: string[]) => groupModels(["m", ...names.map((n) => `m@${n}`)]).get("m")!;
const g = group("porch", "porch@bench", "rear", "rear@roof", "rear@roof@deck", "solo");

describe("check", () => {
  it("appends in checked order and applies everything", () => {
    const s = check(check(emptyStack, g, "rear"), g, "porch");
    expect(s).toEqual({ checked: ["rear", "porch"], step: 2 });
  });

  it("checks the parents of a nested revision first", () => {
    expect(check(emptyStack, g, "rear@roof@deck").checked).toEqual(["rear", "rear@roof", "rear@roof@deck"]);
  });

  it("does not move a parent that is already checked", () => {
    const s = check(check(check(emptyStack, g, "porch"), g, "rear"), g, "rear@roof");
    expect(s.checked).toEqual(["porch", "rear", "rear@roof"]);
  });

  it("applies a revision that is checked while the stack was stepped back", () => {
    const s = check({ checked: ["porch", "rear"], step: 1 }, g, "solo");
    expect(s).toEqual({ checked: ["porch", "rear", "solo"], step: 3 });
  });

  it("ignores a revision that is checked, not built, or has a parent that is not built", () => {
    const s = check(emptyStack, g, "porch");
    expect(check(s, g, "porch")).toBe(s);
    expect(check(s, g, "nope")).toBe(s);
    const orphan = groupModels(["m", "m@a@b"]).get("m")!;
    expect(checkable(orphan, "a@b")).toBe(false);
    expect(check(emptyStack, orphan, "a@b")).toBe(emptyStack);
  });
});

describe("uncheck", () => {
  it("removes the revision and everything nested beneath it", () => {
    const s = uncheck({ checked: ["rear", "rear@roof", "porch"], step: 3 }, "rear");
    expect(s).toEqual({ checked: ["porch"], step: 1 });
  });

  it("lowers the step only by the revisions that were applied", () => {
    expect(uncheck({ checked: ["a", "b", "c"], step: 1 }, "c")).toEqual({ checked: ["a", "b"], step: 1 });
    expect(uncheck({ checked: ["a", "a@x", "c"], step: 2 }, "a")).toEqual({ checked: ["c"], step: 0 });
  });

  it("does not take a name that merely starts the same", () => {
    expect(uncheck({ checked: ["rear", "rear-two"], step: 2 }, "rear").checked).toEqual(["rear-two"]);
  });
});

describe("stepStack", () => {
  it("applies and lifts one revision at a time and stops at both ends", () => {
    const s = { checked: ["a", "b"], step: 0 };
    expect(stepStack(s, -1)).toBeUndefined();
    const one = stepStack(s, 1)!;
    expect(applied(one)).toEqual(["a"]);
    expect(primaryOf(stepStack(one, 1)!)).toBe("b");
    expect(stepStack({ checked: ["a", "b"], step: 2 }, 1)).toBeUndefined();
    expect(stepStack(emptyStack, 1)).toBeUndefined();
  });
});

describe("effectiveLayers", () => {
  it("drops a revision a later one is nested beneath, and keeps the others", () => {
    expect(effectiveLayers(["porch", "rear", "rear@roof"])).toEqual(["porch", "rear@roof"]);
    expect(effectiveLayers(["rear", "porch", "rear@roof"])).toEqual(["porch", "rear@roof"]);
    expect(effectiveLayers(["rear", "rear-two"])).toEqual(["rear", "rear-two"]);
    expect(effectiveLayers([])).toEqual([]);
  });
});

describe("stackParams", () => {
  it("writes the order, and the step only when it is not every revision", () => {
    expect(stackParams(emptyStack)).toEqual({ revisions: null, step: null });
    expect(stackParams({ checked: ["a", "b"], step: 2 })).toEqual({ revisions: "a,b", step: null });
    expect(stackParams({ checked: ["a", "b"], step: 1 })).toEqual({ revisions: "a,b", step: "1" });
  });
});

describe("parseStack", () => {
  const parse = (model: string, revisions: string | null, step: string | null = null) =>
    parseStack(g, { model, revisions, step });

  it("restores the order of ?revisions=", () => {
    expect(parse("m", "rear,porch").stack).toEqual({ checked: ["rear", "porch"], step: 2 });
  });

  it("reads the step, clamped to the stack", () => {
    expect(parse("m", "rear,porch", "1").stack.step).toBe(1);
    expect(parse("m", "rear,porch", "9").stack.step).toBe(2);
    expect(parse("m", "rear,porch", "x").stack.step).toBe(2);
    expect(parse("m", "rear,porch", "0").stack.step).toBe(0);
  });

  it("opens an old ?model=<model>@<revision> link as that revision checked", () => {
    expect(parse("m@porch", null).stack).toEqual({ checked: ["porch"], step: 1 });
    expect(parse("m@rear@roof", null).stack.checked).toEqual(["rear", "rear@roof"]);
  });

  it("prefers ?revisions= to the old form", () => {
    expect(parse("m@porch", "rear").stack.checked).toEqual(["rear"]);
  });

  it("is empty for a model alone, and leaves out and reports what is not built", () => {
    expect(parse("m", null).stack).toEqual(emptyStack);
    const r = parse("m", "porch,missing,missing@child,rear");
    expect(r.stack.checked).toEqual(["porch", "rear"]);
    expect(r.dropped).toEqual(["missing", "missing@child"]);
  });

  it("does not repeat a name", () => {
    expect(parse("m", "porch,porch").stack.checked).toEqual(["porch"]);
  });
});

describe("names", () => {
  it("finds the parts of a revision's name", () => {
    expect(ancestorsOf("a")).toEqual([]);
    expect(ancestorsOf("a@b@c")).toEqual(["a", "a@b"]);
    expect(parentRevision("a")).toBeNull();
    expect(parentRevision("a@b@c")).toBe("a@b");
  });
});
