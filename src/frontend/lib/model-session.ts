/**
 * Which model and revision the viewer shows, and what a rebuilt IFC does to it, apart from the
 * scene so the ordering rules can be tested without a browser. The scene work (loading, disposing,
 * leaving walk mode, clearing Diff's ghosts) is done through `SessionPorts`.
 */
import type { RevisionOption, ViewerState } from "../state/store.js";
import type { FrameHold, TaskQueue } from "./sequencing.js";
import { builtRevisions, groupModels, joinName, splitName, type ModelGroup, type RevisionNode } from "./revisions.js";
import {
  applied,
  check,
  effectiveLayers,
  emptyStack,
  parseStack,
  primaryOf,
  stackParams,
  stepStack,
  uncheck,
  type Stack,
} from "./revision-stack.js";

/** What the model picker and revision tree show. */
export type RevisionState = Pick<
  ViewerState,
  "models" | "model" | "revisions" | "revision" | "revisionDisabled" | "checked" | "step"
>;

/** What a load needs besides the name of the revision it draws whole. */
export interface LoadOptions {
  /** Keep the camera and projection. */
  keepView?: boolean;
  /**
   * The full names of the applied revisions that are drawn as layers, in order, when there are more than
   * one. Empty or one: the named IFC is the whole picture.
   */
  layers?: string[];
  /** Revisions the URL asked for that are not built, for the status line. */
  dropped?: string[];
}

/** What the session needs from the viewer. */
export interface SessionPorts {
  /** The names of every IFC in out/. */
  listModels(): Promise<string[]>;
  /** Load and draw `name`, the last applied revision, with the layers beneath it. */
  load(name: string, opts: LoadOptions): Promise<void>;
  /** Release a loaded model, so the next view of it fetches it again. */
  disposeResident(name: string): Promise<void>;
  /** The output names of the context models the shown model refers to: part of its picture. */
  contextNames(): string[];
  exitWalk(): Promise<void>;
  isWalking(): boolean;
  /** Let a floor change in flight finish. */
  finishStoreyMotion(): Promise<void>;
  /** Forget what was kept of `name`, which has been rebuilt: the Diff computed against it, and its constraints. */
  forgetDiff(name: string): void;
  /** Remove the ghosts Diff drew from the shown model's base. */
  clearGhost(): Promise<void>;
  /** Whether Diff is on. */
  diffOn(): boolean;
  publish(state: RevisionState): void;
  /** Write the shown model, without its revisions, to `?model=`. */
  setModelParam(name: string): void;
  /** Write the stack to `?revisions=` and `?step=`; a null removes the parameter. */
  setStackParams(params: { revisions: string | null; step: string | null }): void;
  setStatus(status: string): void;
  /** Tell tests a revision choice or a rebuilt model has been drawn. */
  announce(kind: "revision" | "reload"): void;
  /** Report a failure to the console. */
  logError(message: string): void;
}

/** Raised for a reload name that is not a known output, so callers see the bad name. */
class UnknownOutputError extends Error {}

export interface ModelSession {
  /** The full name of the IFC drawn whole: `model`, or `model@revision` for the last applied revision. */
  currentName(): string;
  /** Every model in out/, with its revisions. */
  groups(): ReadonlyMap<string, ModelGroup>;
  /** Show `name`, a model or one of its revisions alone, setting the model picker, revision tree and URL. */
  show(name: string, opts?: { keepView?: boolean }): Promise<void>;
  chooseModel(model: string): Promise<void>;
  /** Show one revision alone, or Existing for null: clears the stack, then checks it. */
  applyRevisionChoice(rev: string | null): Promise<void>;
  /** Check a revision and apply it, with the revisions above it. */
  checkRevision(rev: string): Promise<void>;
  /** Uncheck a revision and the revisions nested beneath it. */
  uncheckRevision(rev: string): Promise<void>;
  /** Apply the next checked revision (1) or lift the last applied (-1). */
  stepRevision(direction: 1 | -1): Promise<void>;
  /** A rebuilt IFC: held until startup has shown the first model, then carried out in turn. */
  reloadModel(name: string): Promise<void>;
  /** Show the model `?model=` asks for, or the first one built, with the stack `?revisions=` and `?step=` ask for. */
  open(
    names: string[],
    requested: string | null,
    stack?: { revisions: string | null; step: string | null },
  ): Promise<void>;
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
  /** The checked revisions and how many are applied. */
  let stack: Stack = emptyStack;
  /** The last applied revision, drawn whole, or null for the existing building (the base). */
  let revision: string | null = null;
  /** The full name drawn whole: `model` or `model@revision`. */
  let currentName = "";
  /** The shown base model, without a revision. */
  let currentBaseModel = "";
  /** Whether a first model has been shown, and the rebuilt models announced before it had. */
  let started = false;
  const startupNotices = new Set<string>();
  /** True while a revision step is loading, so a key press in that time is dropped rather than queued. */
  let switching = false;

  const groupOf = (model: string): ModelGroup => groups.get(model) ?? { base: true, revisions: [] };
  /** The applied revisions drawn as layers of their own, by full name: what a load needs besides its own IFC. */
  const layerNames = () => effectiveLayers(applied(stack)).map((r) => joinName(currentBaseModel, r));
  /**
   * Every IFC the picture is made of: the one drawn whole, the layers and base beneath it when stacked,
   * and the context models around it.
   */
  const pictureNames = () => {
    const layers = layerNames();
    const drawn = layers.length > 1 ? [currentName, ...layers, currentBaseModel] : [currentName];
    return [...drawn, ...ports.contextNames()];
  };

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
      revisionDisabled: stack.checked.length === 0,
      checked: [...stack.checked],
      step: stack.step,
    });
  }

  /** Draw the model with the current stack: its last applied revision whole, and the layers beneath it. */
  async function showStack(opts: LoadOptions = {}) {
    revision = primaryOf(stack);
    currentName = joinName(currentBaseModel, revision);
    publishRevisionState(currentBaseModel, groupOf(currentBaseModel));
    ports.setModelParam(currentBaseModel);
    ports.setStackParams(stackParams(stack));
    await ports.load(currentName, { ...opts, layers: layerNames() });
  }

  /** A model's stack when nothing is checked and Existing is not built: its first built revision, alone. */
  function defaultStack(group: ModelGroup): Stack {
    const first = builtRevisions(group)[0];
    return group.base || first === undefined ? emptyStack : check(emptyStack, group, first);
  }

  async function show(name: string, opts: { keepView?: boolean } = {}) {
    const { model, revision: rev } = splitName(name);
    currentBaseModel = model;
    const group = groupOf(model);
    const next = rev === null ? emptyStack : check(emptyStack, group, rev);
    if (rev !== null && next === emptyStack) {
      // Not built: load it as asked, so it fails loudly rather than showing another model.
      stack = emptyStack;
      revision = rev;
      currentName = name;
      publishRevisionState(model, group);
      ports.setModelParam(model);
      ports.setStackParams({ revisions: rev, step: null });
      await ports.load(name, opts);
      return;
    }
    stack = next;
    await showStack(opts);
  }

  async function chooseModel(model: string): Promise<void> {
    await ports.exitWalk();
    const group = groups.get(model);
    if (!group) return;
    currentBaseModel = model;
    stack = defaultStack(group);
    await showStack();
  }

  /**
   * Choose a revision of the shown model, keeping the view, then tell tests it has been drawn. The
   * renderer is paused while the revision loads, so the canvas keeps showing the previous revision
   * (the drawing buffer is preserved) until the new one is complete: no blank frames while it
   * converts, and no half-styled ones while its plan style, storeys and overlays are applied.
   */
  async function setStack(next: Stack): Promise<void> {
    await ports.exitWalk(); // as a model change does; the view it restores is the one kept
    await ports.finishStoreyMotion();
    stack = next;
    await frames.during(() => showStack({ keepView: true }));
    ports.announce("revision");
  }

  async function applyRevisionChoice(rev: string | null): Promise<void> {
    await setStack(rev === null ? emptyStack : check(emptyStack, groupOf(currentBaseModel), rev));
  }

  async function checkRevision(rev: string): Promise<void> {
    const group = groupOf(currentBaseModel);
    // Without Existing there is nothing to stack on: a revision replaces the one shown, as a radio row does.
    const next = check(group.base ? stack : emptyStack, group, rev);
    if (!group.base && next === emptyStack) return; // not built: nothing to replace the shown revision with
    if (next !== stack && next.checked.join() !== stack.checked.join()) await setStack(next);
  }

  async function uncheckRevision(rev: string): Promise<void> {
    const next = uncheck(stack, rev);
    if (next.checked.length !== stack.checked.length) await setStack(next);
  }

  async function stepRevision(direction: 1 | -1): Promise<void> {
    if (snapshot || ports.isWalking() || switching || !groupOf(currentBaseModel).base) return;
    const next = stepStack(stack, direction);
    if (next === undefined) return;
    switching = true;
    try {
      await setStack(next);
    } finally {
      switching = false;
    }
  }

  function releaseStartupNotices(): void {
    started = true;
    for (const name of startupNotices) void reloadModel(name).catch(() => {});
    startupNotices.clear();
  }

  /** Every output name a rebuild notice can name: built models, their built revisions, and the context models. */
  function knownOutputNames(): string[] {
    const names = new Set<string>();
    for (const [model, group] of groups) {
      if (group.base) names.add(model);
      for (const rev of builtRevisions(group)) names.add(joinName(model, rev));
    }
    for (const context of ports.contextNames()) names.add(context);
    return [...names].sort();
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
    const task = queue.enqueue(async () => {
      await ports.finishStoreyMotion();
      try {
        groups = groupModels(await ports.listModels());
        const known = knownOutputNames();
        if (!known.includes(name))
          throw new UnknownOutputError(
            `unknown model or revision "${name}"; known outputs: ${known.length ? known.join(", ") : "none"}`,
          );
        publishRevisionState(currentBaseModel, groupOf(currentBaseModel));
      } catch (error) {
        if (error instanceof UnknownOutputError) throw error;
        // Keep the current picker and tree; the scene reload below still matters.
      }
      ports.forgetDiff(name);
      const shown = currentName;
      // A layered picture is made of several IFCs: a rebuilt one anywhere in it redraws the whole.
      const inPicture = pictureNames().includes(name);
      if (name !== shown && inPicture) {
        await ports.exitWalk();
        if (currentName !== shown) {
          await ports.disposeResident(name);
          return;
        }
        await frames.during(async () => {
          // The ghosts are drawn from a copy of Existing that is about to go.
          await ports.clearGhost();
          await ports.disposeResident(name);
          if (currentName === shown) await showStack({ keepView: true });
        });
        if (currentName === shown) ports.announce("reload");
        return;
      }
      if (name !== shown) {
        // The shown revision's base: Diff compares every revision with its model.
        if (ports.diffOn() && revision !== null && name === currentBaseModel) {
          await frames.during(async () => {
            await ports.clearGhost();
            await ports.disposeResident(name);
            if (currentName === shown) await showStack({ keepView: true });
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
        if (currentName === name) await showStack({ keepView: true });
      });
      if (currentName === name) ports.announce("reload");
    });
    return task.catch((error: unknown) => {
      if (error instanceof UnknownOutputError) throw error;
      const message = `could not reload ${name}.ifc: ${error instanceof Error ? error.message : String(error)}`;
      ports.logError(message);
      ports.setStatus(message);
    });
  }

  async function open(
    names: string[],
    requestedParam: string | null,
    urlStack: { revisions: string | null; step: string | null } = { revisions: null, step: null },
  ): Promise<void> {
    if (!names.length) throw new Error("no IFC files in out/ — run npm run build <model> first");
    groups = groupModels(names);
    // No ?model= opens the first model. A model asked for by its base name opens its first revision
    // when only revisions are built. Any other name is loaded as asked, so a missing one fails loudly
    // rather than showing (or snapshotting) some other model.
    const requested = requestedParam ?? [...groups][0]![0];
    const { model, revision: asked } = splitName(requested);
    const group = groups.get(model);
    if (!group) return show(requested);
    const parsed = parseStack(group, { model: requested, revisions: urlStack.revisions, step: urlStack.step });
    if (urlStack.revisions === null && asked !== null && parsed.dropped.length) return show(requested);
    currentBaseModel = model;
    const last = parsed.stack.checked.at(-1);
    // Without Existing a link's stack is cut to its last revision, the one shown whole.
    stack = !group.base && last !== undefined ? check(emptyStack, group, last) : parsed.stack;
    if (!stack.checked.length) stack = defaultStack(group);
    await showStack({ dropped: parsed.dropped });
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
    checkRevision,
    uncheckRevision,
    stepRevision,
    reloadModel,
    open,
    settleStartup,
    releaseStartupNotices,
  };
}
