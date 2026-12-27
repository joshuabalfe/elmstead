import { describe, expect, it } from "vitest";
import {
  builtRevisions,
  contextCopy,
  contextModelOf,
  defaultName,
  groupModels,
  joinName,
  parentName,
  splitName,
  stepRevision,
  type ModelGroup,
  type RevisionNode,
} from "../src/frontend/lib/revisions.js";

/** A built leaf, or a node with children, for terse expectations. */
const node = (revision: string, children: RevisionNode[] = [], built = true): RevisionNode => ({
  revision,
  name: revision.split("@").at(-1)!,
  built,
  children,
});
const flat = (base: boolean, ...revisions: string[]): ModelGroup => ({
  base,
  revisions: revisions.map((r) => node(r)),
});

describe("viewer revision names", () => {
  it("splits and joins <model>@<revision>", () => {
    expect(splitName("elmstead@rear-extension")).toEqual({ model: "elmstead", revision: "rear-extension" });
    expect(splitName("elmstead")).toEqual({ model: "elmstead", revision: null });
    expect(joinName("elmstead", "rear-extension")).toBe("elmstead@rear-extension");
    expect(joinName("elmstead", null)).toBe("elmstead");
  });

  it("keys a context model's copy under the group it was loaded for", () => {
    const key = contextCopy("elmstead", "01-culver-park");
    // The resident sweep keeps whatever splits to the shown group, so a revision step keeps the copy.
    expect(splitName(key).model).toBe("elmstead");
    expect(contextModelOf(key)).toBe("01-culver-park");
    expect(contextModelOf(contextCopy("elmstead", "terrace@rebuilt"))).toBe("terrace@rebuilt");
    expect(contextModelOf("elmstead@stairwell-extension")).toBeNull();
    expect(contextModelOf("01-culver-park")).toBeNull();
  });

  it("splits a nested revision at its model and names its parent", () => {
    expect(splitName("elmstead@rear-extension@roof-terrace")).toEqual({
      model: "elmstead",
      revision: "rear-extension@roof-terrace",
    });
    expect(parentName("elmstead@rear-extension@roof-terrace")).toBe("elmstead@rear-extension");
    expect(parentName("elmstead@rear-extension")).toBe("elmstead");
    expect(parentName("elmstead")).toBeNull();
  });

  it("groups names by model, in name order, listing a model that only has revisions", () => {
    const groups = groupModels([
      "elmstead@rear-extension",
      "example-cottage",
      "elmstead",
      "elmstead@loft",
      "orphan@only",
    ]);
    expect([...groups]).toEqual([
      ["elmstead", flat(true, "loft", "rear-extension")],
      ["example-cottage", flat(true)],
      ["orphan", flat(false, "only")],
    ]);
  });

  it("nests revisions under their parents, in name order at each level, with unbuilt parents kept", () => {
    const groups = groupModels([
      "elmstead@rear-extension@roof-terrace",
      "elmstead",
      "elmstead@a-b",
      "elmstead@a",
      "elmstead@a@z",
      "elmstead@a@c",
      "elmstead@porch@bench",
    ]);
    // "a-b" sorts before "a@..." as text; the tree keeps a's nested revisions under a.
    expect(groups.get("elmstead")).toEqual({
      base: true,
      revisions: [
        node("a", [node("a@c"), node("a@z")]),
        node("a-b"),
        node("porch", [node("porch@bench")], false),
        node("rear-extension", [node("rear-extension@roof-terrace")], false),
      ],
    });
    expect(builtRevisions(groups.get("elmstead")!)).toEqual([
      "a",
      "a@c",
      "a@z",
      "a-b",
      "porch@bench",
      "rear-extension@roof-terrace",
    ]);
  });

  it("opens the base, or the first built revision when the base is not built", () => {
    expect(defaultName("elmstead", flat(true, "loft"))).toBe("elmstead");
    expect(defaultName("orphan", flat(false, "only", "other"))).toBe("orphan@only");
    expect(defaultName("orphan", groupModels(["orphan@a@b", "orphan@c"]).get("orphan")!)).toBe("orphan@a@b");
  });

  it("steps through Existing and the revisions without wrapping, skipping an unbuilt base", () => {
    const g = flat(true, "loft", "rear-extension");
    expect(stepRevision(g, null, 1)).toBe("loft");
    expect(stepRevision(g, "loft", -1)).toBeNull();
    expect(stepRevision(g, null, -1)).toBeUndefined();
    expect(stepRevision(g, "rear-extension", 1)).toBeUndefined();
    expect(stepRevision(flat(false, "only"), "only", -1)).toBeUndefined();
  });

  it("steps depth-first into and out of nested revisions, skipping unbuilt parents", () => {
    const into = groupModels([
      "elmstead",
      "elmstead@porch",
      "elmstead@rear-extension",
      "elmstead@rear-extension@roof-terrace",
    ]);
    expect(stepRevision(into.get("elmstead")!, "rear-extension", 1)).toBe("rear-extension@roof-terrace");
    const out = groupModels(["elmstead", "elmstead@porch", "elmstead@porch@bench", "elmstead@rear-extension"]);
    expect(stepRevision(out.get("elmstead")!, "porch@bench", 1)).toBe("rear-extension");
    expect(stepRevision(out.get("elmstead")!, "rear-extension", -1)).toBe("porch@bench");
    const unbuilt = groupModels(["elmstead", "elmstead@rear-extension@roof-terrace"]);
    expect(stepRevision(unbuilt.get("elmstead")!, null, 1)).toBe("rear-extension@roof-terrace");
  });
});
