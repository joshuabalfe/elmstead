/**
 * Which model and revision the viewer shows, and what a rebuilt IFC does to it, apart from the
 * scene so the ordering rules can be tested without a browser. The scene work (loading, disposing,
 * leaving walk mode, clearing Diff's ghosts) is done through `SessionPorts`.
 */
import type { RevisionOption, ViewerState } from "../state/store.js";
import type { FrameHold, TaskQueue } from "./sequencing.js";
import {
  builtRevisions,
  defaultName,
  groupModels,
  joinName,
  parentName,
  splitName,
  stepRevision as nextRevision,
  type ModelGroup,
  type RevisionNode,
} from "./revisions.js";

/** What the model picker and revision tree show. */
export type RevisionState = Pick<ViewerState, "models" | "model" | "revisions" | "revision" | "revisionDisabled">;

/** What the session needs from the viewer. */
export interface SessionPorts {
  /** The names of every IFC in out/. */
  listModels(): Promise<string[]>;
  /** Load and draw `name`; `keepView` keeps the camera and projection. */
  load(name: string, opts: { keepView?: boolean }): Promise<void>;
  /** Release a loaded model, so the next view of it fetches it again. */
  disposeResident(name: string): Promise<void>;
  exitWalk(): Promise<void>;
  isWalking(): boolean;
  /** Let a floor change in flight finish. */
  finishStoreyMotion(): Promise<void>;
  /** Forget the Diff computed against `name`, which has been rebuilt. */
  forgetDiff(name: string): void;
  /** Remove the ghosts Diff drew from the shown model's base. */
  clearGhost(): Promise<void>;
  /** Whether Diff is on. */
  diffOn(): boolean;
  publish(state: RevisionState): void;
  /** Write the shown name to `?model=`. */
  setModelParam(name: string): void;
  setStatus(status: string): void;
  /** Tell tests a revision choice or a rebuilt model has been drawn. */
  announce(kind: "revision" | "reload"): void;
  /** Report a failure to the console. */
  logError(message: string): void;
}

export interface ModelSession {
  /** The full shown name: `model` or `model@revision`. */
  currentName(): string;
  /** Every model in out/, with its revisions. */
  groups(): ReadonlyMap<string, ModelGroup>;
  /** Show `name`, a model or one of its revisions, setting the model picker and revision tree and `?model=`. */
  show(name: string, opts?: { keepView?: boolean }): Promise<void>;
  chooseModel(model: string): Promise<void>;
  applyRevisionChoice(rev: string | null): Promise<void>;
  stepRevision(direction: 1 | -1): Promise<void>;
  /** A rebuilt IFC: held until startup has shown the first model, then carried out in turn. */
  reloadModel(name: string): Promise<void>;
  /** Show the model `?model=` asks for, or the first one built. */
  open(names: string[], requested: string | null): Promise<void>;
  /** Carry out the rebuilds announced during startup, and wait for them and any announced meanwhile. */
  settleStartup(): Promise<void>;
  /** Start taking rebuild notices as they come, and carry out the ones held. */
  releaseStartupNotices(): void;
}

export function createModelSession(deps: {
  snapshot: boolean;
  queue: TaskQueue;
  frames: FrameHold;
  ports: SessionPorts;
}): ModelSession {
  const { snapshot, queue, frames, ports } = deps;
  let groups = new Map<string, ModelGroup>();
  /** The revision shown, or null for the existing building (the base). */
  let revision: string | null = null;
  /** The full shown name: `model` or `model@revision`. */
  let currentName = "";
  /** The shown base model, without a revision. */
  let currentBaseModel = "";
  /** Whether a first model has been shown, and the rebuilt models announced before it had. */
  let started = false;
  const startupNotices = new Set<string>();
  /** True while a revision step is loading, so a key press in that time is dropped rather than queued. */
  let switching = false;

  const groupOf = (model: string): ModelGroup => groups.get(model) ?? { base: true, revisions: [] };
  /** Whether a model has no built revision to step to: the revision shortcut's disabled state. */
  const nothingToStep = (group: ModelGroup) => builtRevisions(group).length === 0;

  /**
   * Reflect the shown model's states in the store: one Existing row with the revisions nested
   * beneath it. Existing, and a parent revision, is disabled when it is not built.
   */
  function publishRevisionState(modelName: string, group: ModelGroup) {
    const row = (n: RevisionNode): RevisionOption => ({
      value: n.revision,
      text: n.name,
      ...(n.built ? {} : { disabled: true }),
      children: n.children.map(row),
    });
    ports.publish({
      models: [...groups.keys()],
      model: modelName,
      revisions: [{ value: "", text: "Existing", disabled: !group.base, children: group.revisions.map(row) }],
      revision,
      revisionDisabled: nothingToStep(group),
    });
  }

  async function show(name: string, opts: { keepView?: boolean } = {}) {
    const { model, revision: rev } = splitName(name);
    revision = rev;
    currentName = name;
    currentBaseModel = model;
    publishRevisionState(model, groupOf(model));
    ports.setModelParam(name);
    await ports.load(name, opts);
  }

  async function chooseModel(model: string): Promise<void> {
    await ports.exitWalk();
    const group = groups.get(model);
    if (group) await show(defaultName(model, group));
  }

  /**
   * Choose a revision of the shown model, keeping the view, then tell tests it has been drawn. The
   * renderer is paused while the revision loads, so the canvas keeps showing the previous revision
   * (the drawing buffer is preserved) until the new one is complete: no blank frames while it
   * converts, and no half-styled ones while its plan style, storeys and overlays are applied.
   */
  async function applyRevisionChoice(rev: string | null): Promise<void> {
    await ports.exitWalk(); // as a model change does; the view it restores is the one kept
    await ports.finishStoreyMotion();
    await frames.during(() => show(joinName(currentBaseModel, rev), { keepView: true }));
    ports.announce("revision");
  }

  async function stepRevision(direction: 1 | -1): Promise<void> {
    const group = groups.get(currentBaseModel);
    if (snapshot || ports.isWalking() || !group || nothingToStep(group) || switching) return;
    const next = nextRevision(group, revision, direction);
    if (next === undefined) return;
    switching = true;
    try {
      await applyRevisionChoice(next);
    } finally {
      switching = false;
    }
  }

  function releaseStartupNotices(): void {
    started = true;
    for (const name of startupNotices) void reloadModel(name);
    startupNotices.clear();
  }

  /**
   * A rebuilt IFC: refresh the model picker and revision tree, release the stale copy and, when it is the shown model or the
   * base behind its Diff, swap the new model into the same view.
   */
  async function reloadModel(name: string): Promise<void> {
    // A notice that arrives while the first model is still loading is held; start() carries it out
    // before it reports ready, so the page never reports ready while a second load is running.
    if (!started) {
      startupNotices.add(name);
      return;
    }
    return queue.enqueue(
      async () => {
        await ports.finishStoreyMotion();
        try {
          groups = groupModels(await ports.listModels());
          publishRevisionState(currentBaseModel, groupOf(currentBaseModel));
        } catch {
          // Keep the current picker and tree; the scene reload below still matters.
        }
        ports.forgetDiff(name);
        const shown = currentName;
        if (name !== shown) {
          // The shown revision's base: the model, or a nested revision's parent.
          if (ports.diffOn() && revision !== null && name === parentName(shown)) {
            await frames.during(async () => {
              await ports.clearGhost();
              await ports.disposeResident(name);
              if (currentName === shown) await show(shown, { keepView: true });
            });
            if (currentName === shown) ports.announce("reload");
          } else {
            await ports.disposeResident(name);
          }
          return;
        }
        await ports.exitWalk();
        if (currentName !== name) {
          await ports.disposeResident(name);
          return;
        }
        await frames.during(async () => {
          await ports.disposeResident(name);
          if (currentName === name) await show(name, { keepView: true });
        });
        if (currentName === name) ports.announce("reload");
      },
      (error: unknown) => {
        const message = `could not reload ${name}.ifc: ${error instanceof Error ? error.message : String(error)}`;
        ports.logError(message);
        ports.setStatus(message);
      },
    );
  }

  async function open(names: string[], requestedParam: string | null): Promise<void> {
    if (!names.length) throw new Error("no IFC files in out/ — run npm run build <model> first");
    groups = groupModels(names);
    // No ?model= opens the first model. A model asked for by its base name opens its first revision
    // when only revisions are built. Any other name is loaded as asked, so a missing one fails loudly
    // rather than showing (or snapshotting) some other model.
    const requested = requestedParam ?? defaultName(...[...groups][0]!);
    const group = groups.get(requested);
    await show(group && !names.includes(requested) ? defaultName(requested, group) : requested);
  }

  async function settleStartup(): Promise<void> {
    // Rebuilds announced while the first model was loading are carried out now, and ready waits
    // for them, and for any announced meanwhile: each one runs on the queue.
    releaseStartupNotices();
    await queue.idle();
  }

  return {
    currentName: () => currentName,
    groups: () => groups,
    show,
    chooseModel,
    applyRevisionChoice,
    stepRevision,
    reloadModel,
    open,
    settleStartup,
    releaseStartupNotices,
  };
}
