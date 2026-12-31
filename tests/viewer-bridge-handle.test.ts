import { describe, expect, it, vi } from "vitest";
import { handleRpc, type HandleDeps, type ViewerApiLike } from "../src/frontend/bridge/handle.js";
import { createLogBuffer } from "../src/frontend/bridge/console.js";
import { initialState, type ViewerState } from "../src/frontend/state/store.js";
import type { Inspect } from "../src/frontend/scene/inspect.js";
import { TOOL_PARAMS } from "../src/shared/bridge.js";

function fakeInspect(overrides: Partial<Inspect> = {}): Inspect {
  return {
    waitFrames: vi.fn(async () => {}),
    elements: async () => [
      { id: "wall-a", kind: "wall", storey: "ground" },
      { id: "wall-b", kind: "wall", storey: "first" },
      { id: "door-a", kind: "door", storey: "ground" },
    ],
    element: async (id) => (id === "wall-a" ? { element: { id }, kind: "wall", storey: "ground", drawn: true } : null),
    layers: async () => [
      { model: "house", ids: ["wall-a", "door-a"] },
      { model: "house@rev", ids: ["wall-b"] },
    ],
    labels: () => [
      { id: "room-kitchen", lines: ["Kitchen"], y: 1, drawn: true, sprite: true, depthTest: true, kind: "room" },
      {
        id: "furn-sofa",
        lines: ["Sofa"],
        y: 0.5,
        drawn: true,
        sprite: false,
        depthTest: true,
        kind: "furnishing",
      },
    ],
    diff: () => ({
      active: true,
      changes: { categories: [], groups: [] },
      ids: { added: ["wall-new"], changed: ["wall-a", "wall-b"], removed: ["door-old"] },
      parts: { gained: [], lost: [] },
      ghosts: ["door-old"],
      outlines: { added: 1, changed: 2, removed: 1 },
    }),
    constraints: async () => [{ id: "c1" }],
    pick: async (x, y) => (x === 10 && y === 20 ? { id: "wall-a", name: "Wall A" } : null),
    capture: async (maxDimension = 2048) => ({
      png: "aGVsbG8=",
      width: Math.min(800, maxDimension),
      height: 600,
      scaled: maxDimension < 800,
      hidden: false,
    }),
    ...overrides,
  };
}

function fakeApi(onCall?: (name: string, args: unknown[]) => void): ViewerApiLike {
  const noop = async () => {};
  const api: Record<string, unknown> = {
    chooseView: vi.fn(async (view: string) => onCall?.("chooseView", [view])),
    chooseStyle: vi.fn(async (id: string) => onCall?.("chooseStyle", [id])),
    setCamera: vi.fn(async (spec: string, projection?: string) => onCall?.("setCamera", [spec, projection])),
    setStoreys: vi.fn(async (ids: string[]) => onCall?.("setStoreys", [ids])),
    applyStoreyChoice: vi.fn(async (topId: string) => onCall?.("applyStoreyChoice", [topId])),
    chooseModel: vi.fn(async (model: string) => onCall?.("chooseModel", [model])),
    toggleLabels: vi.fn(),
    toggleDiff: vi.fn(async () => {}),
    setChangeCategory: vi.fn(async (status: string, on: boolean) => onCall?.("setChangeCategory", [status, on])),
    flyToChange: vi.fn(async () => {}),
    stepStorey: vi.fn(async () => {}),
    stepRevision: vi.fn(async () => {}),
    applyRevisionChoice: vi.fn(async () => {}),
    checkRevision: vi.fn(async () => {}),
    uncheckRevision: vi.fn(async () => {}),
    reloadModel: vi.fn(async () => {}),
    toggleFurnishingLabels: noop,
    toggleFurniture: vi.fn(async () => {}),
    toggleGround: vi.fn(async () => {}),
    toggleContext: vi.fn(async () => {}),
    toggleContextGroup: vi.fn(async () => {}),
    toggleConstraints: vi.fn(),
    toggleIds: vi.fn(),
    togglePerf: vi.fn(),
    toggleMeasure: vi.fn(async () => {}),
    clearMeasurements: vi.fn(),
    toggleWalk: vi.fn(async () => {}),
    toggleXray: vi.fn(async () => {}),
    toggleOrthographic: vi.fn(async () => {}),
    toggleSun: vi.fn(async () => {}),
    setSun: vi.fn(),
    onCompass: vi.fn(() => () => {}),
    dispose: vi.fn(async () => {}),
    start: vi.fn(async () => {}),
  };
  return api as unknown as ViewerApiLike;
}

function setup(options: { api?: boolean; inspect?: boolean; hidden?: boolean } = {}) {
  let state: ViewerState = { ...initialState, model: "house", style: "plan" };
  const logs = createLogBuffer();
  const page = {
    hidden: () => options.hidden ?? false,
    url: () => "http://localhost:5173/?model=house",
    renderInfo: () => ({ style: "plan", framesDrawn: 4 }),
    hover: () => null,
  };
  const api = options.api === false ? undefined : fakeApi();
  const inspect = options.api === false || options.inspect === false ? undefined : fakeInspect();
  const deps: HandleDeps = {
    store: { getSnapshot: () => state },
    ...(api ? { api } : {}),
    ...(inspect ? { inspect } : {}),
    logs,
    page,
  };
  return {
    deps,
    logs,
    page,
    getState: () => state,
    setState: (patch: Partial<ViewerState>) => {
      state = { ...state, ...patch };
    },
  };
}

async function call(
  deps: HandleDeps,
  method: Parameters<typeof handleRpc>[0]["method"],
  params?: unknown,
  timeoutMs?: number,
) {
  return await handleRpc(
    { method, ...(params !== undefined ? { params } : {}), ...(timeoutMs !== undefined ? { timeoutMs } : {}) },
    deps,
  );
}

describe("bridge dispatcher: viewer_state", () => {
  it("returns the store state, api readiness, page facts", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_state");
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const result = reply.result as Record<string, unknown>;
    expect(result.apiReady).toBe(true);
    expect(result.hidden).toBe(false);
    expect(result.url).toBe("http://localhost:5173/?model=house");
    expect(result.renderInfo).toEqual({ style: "plan", framesDrawn: 4 });
    expect((result.state as ViewerState).model).toBe("house");
  });

  it("reports apiReady false before the viewer exists and still answers", async () => {
    const { deps } = setup({ api: false, inspect: false });
    const reply = await call(deps, "viewer_state");
    expect(reply.ok).toBe(true);
    if (reply.ok) expect((reply.result as Record<string, unknown>).apiReady).toBe(false);
  });
});

describe("bridge dispatcher: viewer_act", () => {
  it("routes an action to the API, waits for frames and returns the fresh state", async () => {
    const { deps } = setup();
    const inspect = deps.inspect!;
    const result = await handleRpc(
      { method: "viewer_act", params: { action: "chooseStyle", args: { id: "ifc" } } },
      deps,
    );
    expect(result.ok).toBe(true);
    expect(deps.api!.chooseStyle).toHaveBeenCalledWith("ifc");
    expect(inspect.waitFrames).toHaveBeenCalled();
  });

  it("maps positional API arguments from named arguments", async () => {
    const { deps } = setup();
    await handleRpc(
      {
        method: "viewer_act",
        params: { action: "setCamera", args: { spec: "1,2,3,4,5,6", projection: "orthographic" } },
      },
      deps,
    );
    expect(deps.api!.setCamera).toHaveBeenCalledWith("1,2,3,4,5,6", "orthographic");
    await handleRpc({ method: "viewer_act", params: { action: "setStoreys", args: { ids: ["ground"] } } }, deps);
    expect(deps.api!.setStoreys).toHaveBeenCalledWith(["ground"]);
  });

  it("fails an unknown action with the list of valid actions", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_act", { action: "explode" });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("unknown-action");
    expect(reply.error.message).toContain("chooseView");
    expect(reply.error.message).toContain("setStoreys");
  });

  it("rejects positional arguments, naming the action's expected arguments", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_act", { action: "setStoreys", args: [["ground"]] });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("bad-args");
    expect(reply.error.message).toContain("setStoreys(ids)");
  });

  it("fails invalid arguments with the schema message", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_act", { action: "chooseView", args: { view: "sideways" } });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("bad-args");
    expect(reply.error.message).toContain("chooseView(view)");
  });

  it("returns not-ready before the API exists", async () => {
    const { deps } = setup({ api: false, inspect: false });
    const reply = await call(deps, "viewer_act", { action: "chooseStyle", args: { id: "ifc" } });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("not-ready");
  });

  it("turns an API throw into a page-error with its stack", async () => {
    const { deps } = setup();
    (deps.api!.setStoreys as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('unknown storey "roof"'));
    const reply = await call(deps, "viewer_act", { action: "setStoreys", args: { ids: ["roof"] } });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("page-error");
    expect(reply.error.message).toContain("unknown storey");
    expect(reply.error.stack).toContain("Error");
  });
});

describe("bridge dispatcher: viewer_query", () => {
  it("lists and filters elements, truncating with a hint", async () => {
    const { deps } = setup();
    const all = await call(deps, "viewer_query", { kind: "elements" });
    expect(all.ok && (all.result as { total: number }).total).toBe(3);
    const walls = await call(deps, "viewer_query", { kind: "elements", elementKind: "wall" });
    expect(walls.ok && (walls.result as { elements: { id: string }[] }).elements.map((e) => e.id)).toEqual([
      "wall-a",
      "wall-b",
    ]);
    const capped = await call(deps, "viewer_query", { kind: "elements", limit: 1 });
    expect(capped.ok).toBe(true);
    if (!capped.ok) return;
    const result = capped.result as { elements: unknown[]; total: number; truncated?: boolean; hint?: string };
    expect(result.elements).toHaveLength(1);
    expect(result.total).toBe(3);
    expect(result.truncated).toBe(true);
    expect(result.hint).toContain("limit");
  });

  it("answers element detail and an error for an unknown id", async () => {
    const { deps } = setup();
    const found = await call(deps, "viewer_query", { kind: "element", id: "wall-a" });
    expect(found.ok && (found.result as { drawn: boolean }).drawn).toBe(true);
    const missing = await call(deps, "viewer_query", { kind: "element", id: "nope" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe("not-found");
  });

  it("picks under a point and returns null for empty space", async () => {
    const { deps } = setup();
    const hit = await call(deps, "viewer_query", { kind: "pick", x: 10, y: 20 });
    expect(hit.ok && hit.result).toEqual({ hit: { id: "wall-a", name: "Wall A" } });
    const none = await call(deps, "viewer_query", { kind: "pick", x: 1, y: 2 });
    expect(none.ok && none.result).toEqual({ hit: null });
  });

  it("lists layers filtered and capped", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_query", { kind: "layers", layer: "house", limit: 1 });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const result = reply.result as { layers: { model: string; ids: string[] }[]; truncated?: boolean };
    expect(result.layers).toEqual([{ model: "house", ids: ["wall-a"] }]);
    expect(result.truncated).toBe(true);
  });

  it("filters labels by kind", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_query", { kind: "labels", labelKind: "furnishing" });
    expect(reply.ok && (reply.result as { labels: { id: string }[] }).labels.map((l) => l.id)).toEqual(["furn-sofa"]);
  });

  it("filters diff ids by status and caps them", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_query", { kind: "diff", status: "changed", limit: 1 });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const result = reply.result as {
      ids: Record<string, string[]>;
      total: number;
      truncated?: boolean;
    };
    expect(result.ids.changed).toEqual(["wall-a"]);
    expect(result.ids.added).toEqual([]);
    expect(result.total).toBe(2);
    expect(result.truncated).toBe(true);
  });

  it("returns constraints", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_query", { kind: "constraints" });
    expect(reply.ok && reply.result).toEqual({ constraints: [{ id: "c1" }] });
  });

  it("fails an unknown kind listing the valid kinds", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_query", { kind: "everything" });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("unknown-query");
    for (const kind of ["elements", "element", "pick", "layers", "labels", "diff", "constraints"])
      expect(reply.error.message).toContain(kind);
  });

  it("returns not-ready before the viewer exists", async () => {
    const { deps } = setup({ api: false, inspect: false });
    const reply = await call(deps, "viewer_query", { kind: "elements" });
    expect(reply.ok).toBe(false);
    if (!reply.ok) expect(reply.error.code).toBe("not-ready");
  });
});

describe("bridge dispatcher: viewer_logs", () => {
  it("returns entries after since, with a limit and clear", async () => {
    const { deps, logs } = setup();
    logs.record("log", ["one"]);
    logs.record("warn", ["two"]);
    logs.record("error", ["three"]);
    const first = await call(deps, "viewer_logs", { since: 1, limit: 1 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const result = first.result as { entries: { text: string }[]; truncated: boolean };
    expect(result.entries.map((e) => e.text)).toEqual(["three"]);
    expect(result.truncated).toBe(true);
    const cleared = await call(deps, "viewer_logs", { clear: true });
    expect(cleared.ok && (cleared.result as { entries: unknown[] }).entries).toHaveLength(3);
    expect(logs.size()).toBe(0);
  });
});

describe("bridge dispatcher: viewer_eval", () => {
  it("runs code with store, api and inspect in scope and returns JSON", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", {
      code: "return { model: store.model, api: api !== undefined, inspect: inspect !== undefined };",
    });
    expect(reply.ok && reply.result).toEqual({ value: { model: "house", api: true, inspect: true } });
  });

  it("awaits promises inside the code", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", { code: "const v = await Promise.resolve(41); return v + 1;" });
    expect(reply.ok && reply.result).toEqual({ value: 42 });
  });

  it("returns a string form for a value JSON cannot serialise", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", { code: "return 10n;" });
    expect(reply.ok && reply.result).toEqual({ value: "10" });
  });

  it("truncates a large result with a marker", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", { code: 'return "x".repeat(20000);' });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    const result = reply.result as { value: string; truncated?: boolean; hint?: string };
    expect(result.truncated).toBe(true);
    expect(result.value.length).toBeLessThan(20000);
    expect(result.hint).toContain("characters");
  });

  it("fails a throw with its message and stack", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", { code: 'throw new Error("nope");' });
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("page-error");
    expect(reply.error.message).toBe("nope");
    expect(reply.error.stack).toContain("nope");
  });

  it("times out a pending promise", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_eval", { code: "await new Promise(() => {});" }, 300);
    expect(reply.ok).toBe(false);
    if (reply.ok) return;
    expect(reply.error.code).toBe("timeout");
  });
});

describe("bridge dispatcher: viewer_screenshot", () => {
  it("returns the PNG, dimensions and scaled flag", async () => {
    const { deps } = setup();
    const reply = await call(deps, "viewer_screenshot", { maxDimension: 400 });
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    expect(reply.result).toEqual({ png: "aGVsbG8=", width: 400, height: 600, scaled: true, hidden: false });
  });

  it("notes a hidden page", async () => {
    const { deps } = setup({ hidden: true });
    deps.inspect!.capture = async () => ({
      png: "aGVsbG8=",
      width: 800,
      height: 600,
      scaled: false,
      hidden: true,
    });
    const reply = await call(deps, "viewer_screenshot");
    expect(reply.ok).toBe(true);
    if (!reply.ok) return;
    expect((reply.result as { note?: string }).note).toContain("hidden");
  });

  it("is not-ready before the viewer exists", async () => {
    const { deps } = setup({ api: false, inspect: false });
    const reply = await call(deps, "viewer_screenshot");
    expect(reply.ok).toBe(false);
    if (!reply.ok) expect(reply.error.code).toBe("not-ready");
  });
});

describe("bridge dispatcher: unknown method", () => {
  it("lists the valid methods", async () => {
    const { deps } = setup();
    const reply = await handleRpc({ method: "viewer_teleport" as never }, deps);
    expect(reply.ok).toBe(false);
    if (!reply.ok) expect(reply.error.message).toContain("viewer_act");
  });
});

describe("shared tool schemas", () => {
  it("accepts the documented query arguments", () => {
    expect(TOOL_PARAMS.viewer_query.safeParse({ kind: "elements", elementKind: "wall" }).success).toBe(true);
    expect(TOOL_PARAMS.viewer_query.safeParse({ kind: "pick", x: 1, y: 2 }).success).toBe(true);
  });
});
