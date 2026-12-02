import { describe, expect, it } from "vitest";
import {
  ancestorIds,
  diffBase,
  EXISTING_ROW,
  existingTitle,
  firstBuilt,
  reopenAbove,
  revisionTitle,
  rowId,
  toggled,
} from "../src/frontend/lib/revision-tree.js";
import type { RevisionOption } from "../src/frontend/state/store.js";

const row = (value: string, children: RevisionOption[] = [], disabled = false): RevisionOption => ({
  value,
  text: value.split("@").at(-1)!,
  disabled,
  children,
});

describe("diffBase", () => {
  it("is Existing for Existing and a top-level revision, and the parent for a nested one", () => {
    expect(diffBase(null)).toBe("Existing");
    expect(diffBase("extension")).toBe("Existing");
    expect(diffBase("extension@terrace")).toBe("extension");
    expect(diffBase("a@b@c")).toBe("b");
  });
});

describe("ancestorIds", () => {
  it("lists the rows above a revision, outermost first", () => {
    expect(ancestorIds(null)).toEqual([]);
    expect(ancestorIds("extension")).toEqual([EXISTING_ROW]);
    expect(ancestorIds("a@b@c")).toEqual([EXISTING_ROW, rowId("a"), rowId("a@b")]);
  });
});

describe("reopenAbove", () => {
  const collapsed = new Set([EXISTING_ROW, rowId("a"), rowId("b")]);

  it("reopens the rows above the selection and leaves the rest as the user left them", () => {
    expect(reopenAbove(collapsed, "a@x")).toEqual(new Set([rowId("b")]));
    expect(reopenAbove(collapsed, "b")).toEqual(new Set([rowId("a"), rowId("b")]));
  });

  it("reopens only Existing for Existing itself", () => {
    expect(reopenAbove(collapsed, null)).toEqual(new Set([rowId("a"), rowId("b")]));
  });

  it("does not change the set it is given", () => {
    reopenAbove(collapsed, null);
    expect(collapsed.size).toBe(3);
  });
});

describe("toggled", () => {
  it("collapses and expands a row without changing the original", () => {
    const open = new Set<string>();
    const closed = toggled(open, "revision:a", false);
    expect([...closed]).toEqual(["revision:a"]);
    expect([...toggled(closed, "revision:a", true)]).toEqual([]);
    expect(open.size).toBe(0);
  });
});

describe("firstBuilt", () => {
  it("is the first built row, depth-first, skipping unbuilt parents for their children", () => {
    const rows = [row("missing", [row("missing@child")], true), row("other")];
    expect(firstBuilt(rows)?.value).toBe("missing@child");
    expect(firstBuilt([row("only", [], true)])).toBeUndefined();
    expect(firstBuilt([])).toBeUndefined();
  });
});

describe("tooltips", () => {
  it("says an unbuilt revision is not built, and a built one names the shortcut", () => {
    expect(revisionTitle(row("missing", [], true))).toBe("missing is not built");
    expect(revisionTitle(row("extension"))).toBe("extension (Left / Right arrows step revisions)");
  });

  it("names the revision a disabled Existing opens, or none", () => {
    const existing = row("", [], true);
    expect(existingTitle(existing, [row("missing", [row("missing@child")], true)])).toBe(
      "Existing is not built; opens child",
    );
    expect(existingTitle(existing, [])).toBe("Existing is not built; opens no revision");
  });

  it("mentions the shortcut for Existing only when there are revisions to step to", () => {
    expect(existingTitle(row(""), [row("a")])).toBe("Existing (Left / Right arrows step revisions)");
    expect(existingTitle(row(""), [])).toBe("Existing");
  });
});
