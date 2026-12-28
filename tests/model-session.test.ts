/**
 * The model session's ordering rules, against fake ports that log every call: what showing a model,
 * choosing or stepping a revision, and a rebuilt IFC do, and in what order. The viewer's own tests
 * (viewer-revisions, viewer-hot-reload) check that the real scene follows.
 */
import { describe, expect, it } from "vitest";
import {
  createModelSession,
  type LoadOptions,
  type RevisionState,
  type SessionPorts,
} from "../src/frontend/lib/model-session.js";
import { createFrameHold, createTaskQueue } from "../src/frontend/lib/sequencing.js";

const later = <T = void>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

const NAMES = ["alpha", "alpha@v1", "alpha@v1@v2", "alpha@w", "beta", "gamma@only"];

function setup(options: { names?: string[]; snapshot?: boolean } = {}) {
  const log: string[] = [];
  const published: RevisionState[] = [];
  const loads: LoadOptions[] = [];
  let names = options.names ?? NAMES;
  let walking = false;
  let diff = false;
  let context: string[] = [];
  const hooks: Partial<Record<keyof SessionPorts, ((...args: never[]) => Promise<void> | void) | undefined>> = {};
  const ports: SessionPorts = {
    listModels: async () => {
      log.push("listModels");
      await hooks.listModels?.();
      return names;
    },
    load: async (name, opts) => {
      log.push(`load ${name}${opts.keepView ? " keepView" : ""}`);
      loads.push(opts);
      await hooks.load?.(name as never);
    },
    disposeResident: async (name) => {
      log.push(`dispose ${name}`);
      await hooks.disposeResident?.(name as never);
    },
    contextNames: () => context,
    exitWalk: async () => {
      log.push("exitWalk");
      await hooks.exitWalk?.();
    },
    isWalking: () => walking,
    finishStoreyMotion: async () => void log.push("finishStoreyMotion"),
    forgetDiff: (name) => log.push(`forgetDiff ${name}`),
    clearGhost: async () => void log.push("clearGhost"),
    diffOn: () => diff,
    publish: (state) => {
      log.push("publish");
      published.push(state);
    },
    setModelParam: (name) => log.push(`param ${name}`),
    setStackParams: ({ revisions, step }) => log.push(`stack ${revisions ?? "-"} ${step ?? "-"}`),
    setStatus: (status) => log.push(`status ${status}`),
    announce: (kind) => log.push(`announce ${kind}`),
    logError: (message) => log.push(`error ${message}`),
  };
  const queue = createTaskQueue();
  const frames = createFrameHold((on) => log.push(on ? "draw" : "pause"));
  const session = createModelSession({ snapshot: options.snapshot ?? false, queue, frames, ports });
  return {
    session,
    log,
    published,
    loads,
    hooks,
    setNames: (next: string[]) => (names = next),
    setWalking: (on: boolean) => (walking = on),
    setDiff: (on: boolean) => (diff = on),
    setContext: (names: string[]) => (context = names),
    /** The log since the last call, for asserting one step at a time. */
    since: (() => {
      let from = 0;
      return () => {
        const out = log.slice(from);
        from = log.length;
        return out;
      };
    })(),
  };
}

/** A session that has shown `name` and been told startup is over. */
async function started(name = "alpha", options: Parameters<typeof setup>[0] = {}) {
  const t = setup(options);
  await t.session.open(options.names ?? NAMES, name);
  t.session.releaseStartupNotices();
  t.since();
  return t;
}

describe("open", () => {
  it("shows the first model when none is asked for", async () => {
    const t = setup();
    await t.session.open(NAMES, null);
    expect(t.session.currentName()).toBe("alpha");
    expect(t.log).toContain("load alpha");
  });

  it("opens a model built only as revisions on its first revision, when asked for by its base name", async () => {
    const t = setup();
    await t.session.open(NAMES, "gamma");
    expect(t.session.currentName()).toBe("gamma@only");
    expect(t.log).toContain("load gamma@only");
  });

  it("loads any other name as asked, so a missing model fails loudly instead of showing another", async () => {
    const t = setup();
    await t.session.open(NAMES, "nowhere");
    expect(t.session.currentName()).toBe("nowhere");
    expect(t.log).toContain("load nowhere");
  });

  it("fails with a clear message, and loads nothing, when no IFC is built", async () => {
    const t = setup();
    await expect(t.session.open([], null)).rejects.toThrow("no IFC files in out/");
    expect(t.log).toEqual([]);
  });
});

describe("show", () => {
  it("publishes the picker and tree, writes ?model=, then loads, in that order", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha@v1");
    expect(t.log).toEqual(["publish", "param alpha", "stack v1 -", "load alpha@v1"]);
    expect(t.published[0]).toMatchObject({ model: "alpha", revision: "v1", revisionDisabled: false });
    expect(t.published[0]!.models).toEqual(["alpha", "beta", "gamma"]);
  });

  it("nests the revisions under an Existing row, with an unbuilt parent kept but disabled", async () => {
    const t = setup({ names: ["alpha", "alpha@p@child"] });
    await t.session.open(["alpha", "alpha@p@child"], "alpha");
    const [existing] = t.published[0]!.revisions;
    expect(existing).toMatchObject({ value: "", text: "Existing" });
    expect(existing!.disabled).toBe(false);
    const parent = existing!.children[0]!;
    expect(parent).toMatchObject({ value: "p", text: "p", disabled: true });
    expect(parent.children.map((c) => c.value)).toEqual(["p@child"]);
  });

  it("disables Existing for a model whose base is not built", async () => {
    const t = setup();
    await t.session.open(NAMES, "gamma@only");
    expect(t.published[0]!.revisions[0]!.disabled).toBe(true);
  });

  it("disables the revision shortcut for a model with nothing to step to", async () => {
    const t = setup();
    await t.session.open(NAMES, "beta");
    expect(t.published[0]!.revisionDisabled).toBe(true);
  });
});

describe("chooseModel", () => {
  it("leaves walk mode, then shows the model's default name", async () => {
    const t = await started();
    await t.session.chooseModel("gamma");
    expect(t.since()).toEqual(["exitWalk", "publish", "param gamma", "stack only -", "load gamma@only"]);
  });

  it("leaves walk mode but shows nothing for an unknown model", async () => {
    const t = await started();
    await t.session.chooseModel("nowhere");
    expect(t.since()).toEqual(["exitWalk"]);
  });
});

describe("applyRevisionChoice", () => {
  it("leaves walk mode, finishes the floor change, then swaps the revision with drawing paused", async () => {
    const t = await started();
    await t.session.applyRevisionChoice("v1");
    expect(t.since()).toEqual([
      "exitWalk",
      "finishStoreyMotion",
      "pause",
      "publish",
      "param alpha",
      "stack v1 -",
      "load alpha@v1 keepView",
      "draw",
      "announce revision",
    ]);
  });

  it("goes back to Existing with a null revision", async () => {
    const t = await started("alpha@v1");
    await t.session.applyRevisionChoice(null);
    expect(t.session.currentName()).toBe("alpha");
  });

  it("starts drawing again, and does not announce, when the load fails", async () => {
    const t = await started();
    t.hooks.load = async () => {
      throw new Error("no ifc");
    };
    await expect(t.session.applyRevisionChoice("v1")).rejects.toThrow("no ifc");
    expect(t.log.at(-1)).toBe("draw");
    expect(t.log).not.toContain("announce revision");
  });
});

describe("stepRevision", () => {
  /** Alpha with `w` then `v1` checked, so the stack is [w, v1] and both are applied. */
  async function stacked() {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1");
    t.since();
    return t;
  }

  it("lifts and applies the checked revisions in the order they were checked", async () => {
    const t = await stacked();
    const shown: string[] = [];
    for (const direction of [-1, -1, 1, 1] as const) {
      await t.session.stepRevision(direction);
      shown.push(t.session.currentName());
    }
    expect(shown).toEqual(["alpha@w", "alpha", "alpha@w", "alpha@v1"]);
  });

  it("stops at both ends rather than wrapping", async () => {
    const t = await stacked();
    await t.session.stepRevision(1);
    expect(t.since()).toEqual([]);
    await t.session.stepRevision(-1);
    await t.session.stepRevision(-1);
    t.since();
    await t.session.stepRevision(-1);
    expect(t.session.currentName()).toBe("alpha");
    expect(t.since()).toEqual([]);
  });

  it("does nothing when no revision is checked", async () => {
    const t = await started();
    await t.session.stepRevision(1);
    expect(t.since()).toEqual([]);
  });

  it("does nothing in a snapshot or in walk mode", async () => {
    const snap = await started("alpha@v1", { snapshot: true });
    await snap.session.stepRevision(-1);
    expect(snap.since()).toEqual([]);

    const walking = await stacked();
    walking.setWalking(true);
    await walking.session.stepRevision(-1);
    expect(walking.since()).toEqual([]);
  });

  it("keeps the step in the URL while it is not every checked revision", async () => {
    const t = await stacked();
    await t.session.stepRevision(-1);
    expect(t.since()).toContain("stack w,v1 1");
    await t.session.stepRevision(1);
    expect(t.since()).toContain("stack w,v1 -");
  });

  it("drops a key press while a step is loading, rather than queueing it", async () => {
    const t = await stacked();
    const loading = later();
    t.hooks.load = () => loading.promise;
    const first = t.session.stepRevision(-1);
    await Promise.resolve();
    await t.session.stepRevision(-1);
    loading.resolve();
    await first;
    expect(t.session.currentName()).toBe("alpha@w");
    expect(t.since().filter((l) => l.startsWith("load "))).toEqual(["load alpha@w keepView"]);
  });

  it("takes key presses again after a step that failed", async () => {
    const t = await stacked();
    t.hooks.load = async () => {
      throw new Error("no ifc");
    };
    await expect(t.session.stepRevision(-1)).rejects.toThrow("no ifc");
    t.hooks.load = undefined;
    await t.session.stepRevision(-1);
    expect(t.since().filter((l) => l.startsWith("load "))).toHaveLength(2);
  });
});

describe("the stack of checked revisions", () => {
  it("draws the last applied revision whole and passes the layers beneath it", async () => {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1");
    expect(t.session.currentName()).toBe("alpha@v1");
    expect(t.loads.at(-1)).toMatchObject({ keepView: true, layers: ["alpha@w", "alpha@v1"] });
    expect(t.published.at(-1)).toMatchObject({ checked: ["w", "v1"], step: 2, revision: "v1" });
  });

  it("checks the revisions above a nested one first, and draws only the nested revision's IFC", async () => {
    const t = await started();
    await t.session.checkRevision("v1@v2");
    expect(t.published.at(-1)!.checked).toEqual(["v1", "v1@v2"]);
    expect(t.session.currentName()).toBe("alpha@v1@v2");
    expect(t.loads.at(-1)!.layers).toEqual(["alpha@v1@v2"]);
  });

  it("unchecks the revisions nested beneath one, and lowers the step by those that were applied", async () => {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1@v2");
    await t.session.uncheckRevision("v1");
    expect(t.published.at(-1)).toMatchObject({ checked: ["w"], step: 1, revision: "w" });
    expect(t.log).toContain("stack w -");
  });

  it("does nothing for a revision that is already checked, not checked, or not built", async () => {
    const t = await started("alpha@v1");
    t.since();
    await t.session.checkRevision("v1");
    await t.session.uncheckRevision("w");
    await t.session.checkRevision("nowhere");
    expect(t.since()).toEqual([]);
  });

  it("shows one revision at a time while Existing is not built", async () => {
    const t = setup({ names: ["delta@a", "delta@b", "delta@b@c"] });
    await t.session.open(["delta@a", "delta@b", "delta@b@c"], "delta");
    expect(t.published.at(-1)!.checked).toEqual(["a"]);
    await t.session.checkRevision("b");
    expect(t.published.at(-1)).toMatchObject({ checked: ["b"], step: 1 });
    expect(t.loads.at(-1)!.layers).toEqual(["delta@b"]);
    // A nested revision still brings its parent, as one chain.
    await t.session.checkRevision("b@c");
    expect(t.published.at(-1)!.checked).toEqual(["b", "b@c"]);
    // Nothing is stepped: Existing cannot be drawn alone.
    t.since();
    await t.session.stepRevision(-1);
    expect(t.since()).toEqual([]);
  });

  it("cuts a link's stack to its last revision while Existing is not built", async () => {
    const t = setup({ names: ["delta@a", "delta@b"] });
    await t.session.open(["delta@a", "delta@b"], "delta", { revisions: "a,b", step: null });
    expect(t.published.at(-1)!.checked).toEqual(["b"]);
  });

  it("returns to Existing, clearing the stack, from applyRevisionChoice(null)", async () => {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1");
    await t.session.applyRevisionChoice(null);
    expect(t.published.at(-1)).toMatchObject({ checked: [], step: 0, revision: null, revisionDisabled: true });
    expect(t.session.currentName()).toBe("alpha");
  });

  it("opens the stack ?revisions= and ?step= ask for", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha", { revisions: "w,v1", step: "1" });
    expect(t.session.currentName()).toBe("alpha@w");
    expect(t.log).toContain("stack w,v1 1");
    expect(t.loads[0]!.layers).toEqual(["alpha@w"]);
  });

  it("opens the old ?model=alpha@v1@v2 form as that revision with its parent checked, and writes the new form", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha@v1@v2");
    expect(t.log).toContain("param alpha");
    expect(t.log).toContain("stack v1,v1@v2 -");
  });

  it("leaves out revisions that are not built, and reports them", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha", { revisions: "w,ghost", step: null });
    expect(t.session.currentName()).toBe("alpha@w");
    expect(t.loads[0]!.dropped).toEqual(["ghost"]);
  });

  it("loads an old link to a revision that is not built as asked, so it fails loudly", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha@ghost");
    expect(t.log).toContain("load alpha@ghost");
  });

  it("reloads the whole picture when a layer beneath the shown revision is rebuilt", async () => {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1");
    t.since();
    await t.session.reloadModel("alpha@w");
    expect(t.since()).toEqual([
      "finishStoreyMotion",
      "listModels",
      "publish",
      "forgetDiff alpha@w",
      "exitWalk",
      "pause",
      "clearGhost",
      "dispose alpha@w",
      "publish",
      "param alpha",
      "stack w,v1 -",
      "load alpha@v1 keepView",
      "draw",
      "announce reload",
    ]);
  });

  it("reloads the whole picture when the base beneath a stack is rebuilt", async () => {
    const t = await started();
    await t.session.checkRevision("w");
    await t.session.checkRevision("v1");
    t.since();
    await t.session.reloadModel("alpha");
    expect(t.since()).toContain("load alpha@v1 keepView");
  });
});

describe("reloadModel", () => {
  it("swaps the rebuilt shown model into the same view, with drawing paused", async () => {
    const t = await started("alpha@v1");
    await t.session.reloadModel("alpha@v1");
    expect(t.since()).toEqual([
      "finishStoreyMotion",
      "listModels",
      "publish",
      "forgetDiff alpha@v1",
      "exitWalk",
      "pause",
      "dispose alpha@v1",
      "publish",
      "param alpha",
      "stack v1 -",
      "load alpha@v1 keepView",
      "draw",
      "announce reload",
    ]);
  });

  it("refreshes the picker and tree from the new list of models", async () => {
    const t = await started();
    t.setNames([...NAMES, "alpha@fresh"]);
    await t.session.reloadModel("alpha@fresh");
    const tree = t.published.at(-1)!.revisions[0]!.children.map((c) => c.value);
    expect(tree).toContain("fresh");
  });

  it("keeps the picker and still reloads the scene when the list of models cannot be read", async () => {
    const t = await started();
    t.hooks.listModels = async () => {
      throw new Error("offline");
    };
    await t.session.reloadModel("alpha");
    expect(t.log).toContain("load alpha keepView");
    expect(t.log).toContain("announce reload");
    expect(t.log.some((l) => l.startsWith("error"))).toBe(false);
  });

  it("reloads the whole picture when a context model of the shown model is rebuilt", async () => {
    const t = await started("alpha@v1");
    t.setContext(["beta"]);
    await t.session.reloadModel("beta");
    expect(t.since()).toEqual([
      "finishStoreyMotion",
      "listModels",
      "publish",
      "forgetDiff beta",
      "exitWalk",
      "pause",
      "clearGhost",
      "dispose beta",
      "publish",
      "param alpha",
      "stack v1 -",
      "load alpha@v1 keepView",
      "draw",
      "announce reload",
    ]);
  });

  it("only releases a model that is not shown, and does not reload the scene", async () => {
    const t = await started();
    await t.session.reloadModel("beta");
    expect(t.since()).toEqual(["finishStoreyMotion", "listModels", "publish", "forgetDiff beta", "dispose beta"]);
  });

  it("reloads the shown revision when its base is rebuilt with Diff on", async () => {
    const t = await started("alpha@v1");
    t.setDiff(true);
    await t.session.reloadModel("alpha");
    expect(t.since()).toEqual([
      "finishStoreyMotion",
      "listModels",
      "publish",
      "forgetDiff alpha",
      "pause",
      "clearGhost",
      "dispose alpha",
      "publish",
      "param alpha",
      "stack v1 -",
      "load alpha@v1 keepView",
      "draw",
      "announce reload",
    ]);
  });

  it("reloads a nested revision when its model is rebuilt with Diff on, which compares it with Existing", async () => {
    const t = await started("alpha@v1@v2");
    t.setDiff(true);
    await t.session.reloadModel("alpha");
    expect(t.log).toContain("load alpha@v1@v2 keepView");
  });

  it("only releases the base when Diff is off, or when the revision shown is not built on it", async () => {
    const off = await started("alpha@v1");
    await off.session.reloadModel("alpha");
    const afterOff = off.since();
    expect(afterOff).toContain("dispose alpha");
    expect(afterOff.some((l) => l.startsWith("load"))).toBe(false);

    const existing = await started("alpha");
    existing.setDiff(true);
    await existing.session.reloadModel("alpha@v1");
    expect(existing.since().some((l) => l.startsWith("load") || l === "clearGhost")).toBe(false);
  });

  it("releases the rebuilt model without loading it when the model changed while walk mode ended", async () => {
    const t = await started();
    t.hooks.exitWalk = async () => {
      t.hooks.exitWalk = undefined;
      await t.session.show("beta");
    };
    t.since();
    await t.session.reloadModel("alpha");
    const after = t.log.slice(t.log.indexOf("load beta") + 1);
    expect(after).toEqual(["dispose alpha"]);
    expect(t.log).not.toContain("announce reload");
  });

  it("does not announce a reload when the model changed while it was loading", async () => {
    const t = await started();
    t.hooks.disposeResident = async () => {
      t.hooks.disposeResident = undefined;
      await t.session.show("beta");
    };
    await t.session.reloadModel("alpha");
    expect(t.log).not.toContain("announce reload");
    expect(t.session.currentName()).toBe("beta");
  });

  it("reports a failed reload in the status line and the console, and carries on with the next", async () => {
    const t = await started();
    t.hooks.load = async () => {
      t.hooks.load = undefined;
      throw new Error("not an ifc");
    };
    await t.session.reloadModel("alpha");
    expect(t.log).toContain("status could not reload alpha.ifc: not an ifc");
    expect(t.log).toContain("error could not reload alpha.ifc: not an ifc");
    await t.session.reloadModel("alpha");
    expect(t.log.filter((l) => l === "announce reload")).toHaveLength(1);
  });

  it("runs rebuilds one after another, never interleaved", async () => {
    const t = await started();
    const releasing = later();
    t.hooks.disposeResident = (name) => (name === "beta" ? releasing.promise : undefined);
    const first = t.session.reloadModel("beta");
    const second = t.session.reloadModel("alpha");
    await new Promise((r) => setTimeout(r, 0));
    expect(t.log).toContain("dispose beta");
    expect(t.log).not.toContain("forgetDiff alpha");
    releasing.resolve();
    await Promise.all([first, second]);
    expect(t.log.indexOf("forgetDiff alpha")).toBeGreaterThan(t.log.indexOf("dispose beta"));
  });
});

describe("startup", () => {
  it("holds a rebuild announced before the first model is shown, and carries it out when released", async () => {
    const t = setup();
    await t.session.reloadModel("alpha");
    expect(t.log).toEqual([]);
    await t.session.open(NAMES, "alpha");
    t.since();
    await t.session.settleStartup();
    expect(t.since()).toContain("load alpha keepView");
    expect(t.log).toContain("announce reload");
  });

  it("carries out a held rebuild once, however often it was announced", async () => {
    const t = setup();
    await t.session.reloadModel("alpha");
    await t.session.reloadModel("alpha");
    await t.session.reloadModel("alpha");
    await t.session.open(NAMES, "alpha");
    await t.session.settleStartup();
    expect(t.log.filter((l) => l === "announce reload")).toHaveLength(1);
  });

  it("settles at once when no rebuild was announced", async () => {
    const t = setup();
    await t.session.open(NAMES, "alpha");
    t.since();
    await t.session.settleStartup();
    expect(t.since()).toEqual([]);
  });

  it("waits for a rebuild announced while it waits for the held one", async () => {
    const t = setup();
    await t.session.reloadModel("alpha");
    await t.session.open(NAMES, "alpha");
    const loading = later();
    t.hooks.load = () => loading.promise;
    let settled = false;
    const settling = t.session.settleStartup().then(() => (settled = true));
    await new Promise((r) => setTimeout(r, 0));
    void t.session.reloadModel("beta"); // announced meanwhile; now started, so it queues behind the first
    loading.resolve();
    await settling;
    expect(settled).toBe(true);
    expect(t.log).toContain("dispose beta");
  });

  it("reloads at once after a start that found nothing, once startup is released", async () => {
    const t = setup();
    t.session.releaseStartupNotices();
    await t.session.reloadModel("alpha");
    expect(t.log).toContain("finishStoreyMotion");
  });
});
