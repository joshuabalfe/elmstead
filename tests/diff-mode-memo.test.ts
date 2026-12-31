/**
 * Diff mode keeps the diff and changed parts it worked out while the revision and its base are the
 * same objects: a toggle or a category change reuses them, and a rebuild (new JSON, or a forgotten
 * base) works them out again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadModel } from "../src/backend/cli/load.js";
import type { SceneContext } from "../src/frontend/scene/context.js";
import { createDiffMode } from "../src/frontend/scene/diff-mode.js";
import type { BuildingModel } from "../src/shared/schema/schema.js";

async function model(path: string): Promise<BuildingModel> {
  const r = await loadModel(path);
  if (!r.ok) throw new Error(r.issues.map((i) => i.message).join("\n"));
  return r.value.model;
}

/** Just what Diff mode reads of the scene: the view state, the store, the shown model's storeys and its status note. */
function contextFor(json: () => BuildingModel): SceneContext {
  return {
    snapshot: false,
    store: { set: () => {} },
    viewState: () => ({ diff: true }),
    modelJson: json,
    isShown: () => true,
    setNote: () => {},
  } as unknown as SceneContext;
}

let fetches = 0;
let base: BuildingModel;
let revision: BuildingModel;

beforeEach(async () => {
  base = await model("models/examples/example-cottage");
  revision = await model("models/examples/example-cottage/revisions/rear-extension.ts");
  fetches = 0;
  vi.stubGlobal("window", {});
  // Each fetch of the base's JSON returns a new object, as a real fetch does.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      fetches++;
      return { ok: true, json: async () => structuredClone(base) };
    }),
  );
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Diff mode's memo", () => {
  it("reuses the diff and parts while the revision and base are the same objects", async () => {
    const diffMode = createDiffMode(contextFor(() => revision));
    await diffMode.refresh("cottage@rear-extension", revision);
    const first = diffMode.shown()!;
    await diffMode.refresh("cottage@rear-extension", revision);
    const second = diffMode.shown()!;
    expect(second.diff).toBe(first.diff);
    expect(second.parts).toBe(first.parts);
    expect(fetches).toBe(1);
  });

  it("recomputes only the statuses for a category change", async () => {
    const diffMode = createDiffMode(contextFor(() => revision));
    await diffMode.refresh("cottage@rear-extension", revision);
    const first = diffMode.shown()!;
    const added = first.diff.added[0]!.id;
    expect(first.status.get(added)).toBe("added");
    diffMode.setCategory("added", false);
    await diffMode.refresh("cottage@rear-extension", revision);
    const hidden = diffMode.shown()!;
    expect(hidden.diff).toBe(first.diff);
    expect(hidden.status.get(added)).toBeUndefined();
  });

  it("works the diff out again for new revision JSON or a forgotten base", async () => {
    const diffMode = createDiffMode(contextFor(() => revision));
    await diffMode.refresh("cottage@rear-extension", revision);
    const first = diffMode.shown()!;
    const rebuilt = structuredClone(revision);
    await diffMode.refresh("cottage@rear-extension", rebuilt);
    const second = diffMode.shown()!;
    expect(second.diff).not.toBe(first.diff);
    expect(second.diff).toEqual(first.diff);
    diffMode.forget("cottage");
    await diffMode.refresh("cottage@rear-extension", rebuilt);
    expect(diffMode.shown()!.diff).not.toBe(second.diff);
    expect(fetches).toBe(2);
  });
});
