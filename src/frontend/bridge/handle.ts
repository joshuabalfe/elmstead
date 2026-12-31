/**
 * The page's request dispatcher for the MCP bridge: a pure function over a small port (`store`,
 * optional `api` and `inspect`, `logs`, `page`), so the tool semantics are unit tested in Node with
 * fakes. It routes `viewer_act` to the viewer API, shapes and truncates query answers, captures and
 * runs console logs, evaluates code and captures the canvas.
 */
import type { DiffStatus } from "../../shared/diff/index.js";
import type { CameraView } from "../../shared/render/views.js";
import {
  ACTION_NAMES,
  DEFAULT_EVAL_LIMIT,
  DEFAULT_LIST_LIMIT,
  DEFAULT_MAX_DIMENSION,
  DEFAULT_TIMEOUT_MS,
  DIFF_STATUSES,
  QUERY_KINDS,
  RPC_METHODS,
  TOOL_PARAMS,
  actionSchema,
  actionSummary,
  clampTimeout,
  fail,
  isPlainObject,
  ok,
  querySchema,
  type ActionName,
  type QueryKind,
  type RpcFail,
  type RpcMethod,
  type RpcReply,
} from "../../shared/bridge.js";
import type { LogBuffer } from "./console.js";
import type { StyleId } from "../lib/view-style.js";
import type { Inspect } from "../scene/inspect.js";
import type { ViewerState } from "../state/store.js";

/**
 * The viewer API controls the dispatcher calls. Structural, so the Node unit tests need not pull
 * the engine (three.js and its `?url` imports) into the root TypeScript project.
 */
export interface ViewerApiLike {
  chooseModel(model: string): unknown;
  reloadModel(name: string): unknown;
  chooseView(view: CameraView): unknown;
  setCamera(spec: string, projection?: "orthographic" | "perspective"): unknown;
  chooseStyle(id: StyleId): unknown;
  applyRevisionChoice(rev: string | null): unknown;
  checkRevision(rev: string): unknown;
  uncheckRevision(rev: string): unknown;
  stepRevision(direction: 1 | -1): unknown;
  applyStoreyChoice(topId: string): unknown;
  setStoreys(ids: string[]): unknown;
  stepStorey(direction: 1 | -1): unknown;
  toggleLabels(): unknown;
  toggleFurnishingLabels(): unknown;
  toggleFurniture(): unknown;
  toggleGround(): unknown;
  toggleContext(): unknown;
  toggleContextGroup(group: string): unknown;
  toggleConstraints(): unknown;
  toggleIds(): unknown;
  togglePerf(): unknown;
  toggleMeasure(): unknown;
  clearMeasurements(): unknown;
  toggleWalk(): unknown;
  toggleDiff(): unknown;
  toggleXray(): unknown;
  toggleOrthographic(): unknown;
  toggleSun(): unknown;
  setSun(value: number): unknown;
  setChangeCategory(status: DiffStatus, on: boolean): unknown;
  flyToChange(id: string, status: DiffStatus, storey: string): unknown;
}

export interface PagePort {
  hidden(): boolean;
  url(): string;
  renderInfo(): unknown;
  hover(): unknown;
}

export interface HandleDeps {
  store: { getSnapshot(): ViewerState };
  api?: ViewerApiLike;
  inspect?: Inspect;
  logs: LogBuffer;
  page: PagePort;
}

export interface HandleRequest {
  method: RpcMethod;
  params?: unknown;
  timeoutMs?: number;
}

interface ZodLike<T> {
  safeParse(
    value: unknown,
  ):
    | { success: true; data: T }
    | { success: false; error: { issues: readonly { path: readonly PropertyKey[]; message: string }[] } };
}

function parse<T>(schema: ZodLike<T>, value: unknown): { ok: true; value: T } | { ok: false; message: string } {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  const message = parsed.error.issues
    .map((issue) => `${issue.path.length ? `${issue.path.map(String).join(".")}: ` : ""}${issue.message}`)
    .join("; ");
  return { ok: false, message };
}

function errorFrom(error: unknown): RpcReply {
  if (error instanceof Error) return fail("page-error", error.message, error.stack);
  return fail("page-error", String(error));
}

/** Why the viewer cannot take actions or queries yet, or undefined when it is ready. */
function notReady(deps: HandleDeps, options: { recovery?: boolean } = {}): RpcFail | undefined {
  const state = deps.store.getSnapshot();
  const apiReady = deps.api !== undefined && deps.inspect !== undefined;
  if (!apiReady) return fail("not-ready", "the viewer is not ready yet; try again once it has started");
  const inspect = deps.inspect!;
  const loading = inspect.isLoading();
  const loaded = state.ready && inspect.modelLoaded();
  if (loaded) return undefined;
  // A failed start (error recorded) or a failed model switch (still marked ready, no model loaded) can
  // be recovered by loading a model, so let those actions through when no load is in flight.
  const failed = state.error !== null || (state.ready && !loading && !inspect.modelLoaded());
  if (options.recovery && !loading && failed) return undefined;
  const detail = state.status || undefined;
  const reason = state.error
    ? `the viewer failed to start: ${state.error}`
    : loading
      ? detail
        ? `the viewer is loading (${detail}); try again once it has finished`
        : "the viewer is loading; try again once it has finished"
      : detail
        ? `the viewer is not ready yet (${detail}); try again once it has started`
        : "the viewer is not ready yet; try again once it has started";
  return fail("not-ready", reason);
}

function statePayload(deps: HandleDeps): Record<string, unknown> {
  return {
    state: deps.store.getSnapshot(),
    apiReady: deps.api !== undefined,
    hidden: deps.page.hidden(),
    renderInfo: deps.page.renderInfo(),
    hover: deps.page.hover(),
    url: deps.page.url(),
  };
}

function capList<T>(items: readonly T[], limit: number): { items: T[]; truncated: boolean } {
  return { items: items.slice(0, limit), truncated: items.length > limit };
}

/** Cap an optional array field with the same limit, saying whether it was cut. */
function capField(value: unknown, limit: number): { value: unknown; truncated: boolean } {
  if (!Array.isArray(value)) return { value, truncated: false };
  const kept = value.slice(0, limit);
  return { value: kept, truncated: kept.length < value.length };
}

function invoke(api: ViewerApiLike, action: ActionName, args: Record<string, unknown>): unknown {
  switch (action) {
    case "chooseModel":
      return api.chooseModel(args.model as string);
    case "reloadModel":
      return api.reloadModel(args.name as string);
    case "chooseView":
      return api.chooseView(args.view as CameraView);
    case "setCamera":
      return api.setCamera(args.spec as string, args.projection as "orthographic" | "perspective" | undefined);
    case "chooseStyle":
      return api.chooseStyle(args.id as StyleId);
    case "applyRevisionChoice":
      return api.applyRevisionChoice(args.rev as string | null);
    case "checkRevision":
      return api.checkRevision(args.rev as string);
    case "uncheckRevision":
      return api.uncheckRevision(args.rev as string);
    case "stepRevision":
      return api.stepRevision(args.direction as 1 | -1);
    case "applyStoreyChoice":
      return api.applyStoreyChoice(args.topId as string);
    case "setStoreys":
      return api.setStoreys(args.ids as string[]);
    case "stepStorey":
      return api.stepStorey(args.direction as 1 | -1);
    case "toggleLabels":
      return api.toggleLabels();
    case "toggleFurnishingLabels":
      return api.toggleFurnishingLabels();
    case "toggleFurniture":
      return api.toggleFurniture();
    case "toggleGround":
      return api.toggleGround();
    case "toggleContext":
      return api.toggleContext();
    case "toggleContextGroup":
      return api.toggleContextGroup(args.group as string);
    case "toggleConstraints":
      return api.toggleConstraints();
    case "toggleIds":
      return api.toggleIds();
    case "togglePerf":
      return api.togglePerf();
    case "toggleMeasure":
      return api.toggleMeasure();
    case "clearMeasurements":
      return api.clearMeasurements();
    case "toggleWalk":
      return api.toggleWalk();
    case "toggleDiff":
      return api.toggleDiff();
    case "toggleXray":
      return api.toggleXray();
    case "toggleOrthographic":
      return api.toggleOrthographic();
    case "toggleSun":
      return api.toggleSun();
    case "setSun":
      return api.setSun(args.value as number);
    case "setChangeCategory":
      return api.setChangeCategory(args.status as DiffStatus, args.on as boolean);
    case "flyToChange":
      return api.flyToChange(args.id as string, args.status as DiffStatus, args.storey as string);
  }
}

/** The built revisions that can be checked: the revision and every ancestor revision built. */
function builtRevisions(state: ViewerState): string[] {
  const names: string[] = [];
  const walk = (options: ViewerState["revisions"], parentOk: boolean): void => {
    for (const option of options) {
      // The Existing row's own disabled flag depends on the base model; a top-level revision replaces
      // an unbuilt base rather than stacking on it, so it does not inherit that flag.
      const ok = parentOk && (option.value === "" || !option.disabled);
      if (option.value && ok) names.push(option.value);
      walk(option.children, ok);
    }
  };
  walk(state.revisions, true);
  return names;
}

/**
 * Check the names a few actions take against what the viewer currently knows, so a typo fails with
 * the valid names instead of silently doing nothing (or, for a revision, falling back to Existing).
 */
function validateActTarget(action: ActionName, args: Record<string, unknown>, state: ViewerState): RpcFail | undefined {
  switch (action) {
    case "chooseModel": {
      const model = args.model as string;
      if (state.models.includes(model)) return undefined;
      return fail(
        "bad-args",
        `unknown model "${model}"; available models: ${state.models.length ? state.models.join(", ") : "none"}`,
      );
    }
    case "applyRevisionChoice": {
      const built = builtRevisions(state);
      if ((args.rev as string | null) === null) {
        // Showing Existing needs the base IFC built; a revisions-only model has no Existing row.
        if (!state.revisions[0]?.disabled) return undefined;
        return fail(
          "bad-args",
          `Existing is not built for this model; built revisions: ${built.length ? built.join(", ") : "none"}`,
        );
      }
      const rev = args.rev as string;
      if (built.includes(rev)) return undefined;
      return fail(
        "bad-args",
        `unknown or unbuilt revision "${rev}"; built revisions: ${built.length ? built.join(", ") : "none"}`,
      );
    }
    case "checkRevision":
    case "uncheckRevision": {
      const rev = args.rev as string;
      const built = builtRevisions(state);
      if (built.includes(rev)) return undefined;
      return fail(
        "bad-args",
        `unknown or unbuilt revision "${rev}"; built revisions: ${built.length ? built.join(", ") : "none"}`,
      );
    }
    case "applyStoreyChoice": {
      const topId = args.topId as string;
      const valid = state.storeys.map((storey) => storey.value);
      if (valid.includes(topId)) return undefined;
      return fail("bad-args", `unknown storey "${topId}"; valid storeys: ${valid.length ? valid.join(", ") : "none"}`);
    }
    case "toggleContextGroup": {
      const group = args.group as string;
      const valid = state.contextGroups.map((entry) => entry.id);
      if (valid.includes(group)) return undefined;
      return fail(
        "bad-args",
        `unknown context group "${group}"; context groups: ${valid.length ? valid.join(", ") : "none"}`,
      );
    }
    case "toggleDiff": {
      if (state.diffAvailable) return undefined;
      return fail(
        "bad-args",
        "Diff is only available while a revision is shown; choose a revision first with applyRevisionChoice or chooseModel",
      );
    }
    default:
      return undefined;
  }
}

async function handleAct(params: unknown, deps: HandleDeps): Promise<RpcReply> {
  const parsed = parse(TOOL_PARAMS.viewer_act, params ?? {});
  if (!parsed.ok) return fail("bad-args", `invalid arguments for viewer_act: ${parsed.message}`);
  const action = parsed.value.action;
  const schema = actionSchema(action);
  if (!schema) return fail("unknown-action", `unknown action "${action}"; valid actions: ${ACTION_NAMES.join(", ")}`);
  const rawArgs = parsed.value.args;
  if (rawArgs !== undefined && rawArgs !== null && !isPlainObject(rawArgs))
    return fail(
      "bad-args",
      `the arguments of "${action}" must be an object of named arguments: ${actionSummary(action as ActionName)}`,
    );
  const args = parse(schema, rawArgs ?? {});
  if (!args.ok)
    return fail("bad-args", `invalid arguments for ${actionSummary(action as ActionName)}: ${args.message}`);
  if (!deps.api) return fail("not-ready", "the viewer is not ready yet; try again once it has started");
  const actionName = action as ActionName;
  // Actions that start a model load may recover a failed start or failed switch.
  const recovery =
    action === "chooseModel" ||
    action === "reloadModel" ||
    action === "applyRevisionChoice" ||
    action === "checkRevision" ||
    action === "uncheckRevision";
  const notReadyReply = notReady(deps, { recovery });
  if (notReadyReply) return notReadyReply;
  const target = args.value as Record<string, unknown>;
  const invalid = validateActTarget(actionName, target, deps.store.getSnapshot());
  if (invalid) return invalid;
  if (action === "flyToChange") {
    const id = target.id as string;
    const status = target.status as DiffStatus;
    const storey = target.storey as string;
    const state = deps.store.getSnapshot();
    // The element's own storey (from the Diff base for a removed element) is the valid one.
    const element = await deps.inspect!.element(id);
    if (element?.storey && element.storey !== storey)
      return fail("bad-args", `change "${id}" is on storey "${element.storey}", not "${storey}"`);
    if (!element) {
      const validStoreys = state.storeys.map((option) => option.value);
      if (!validStoreys.includes(storey))
        return fail(
          "bad-args",
          `unknown storey "${storey}"; valid storeys: ${validStoreys.length ? validStoreys.join(", ") : "none"}`,
        );
    }
    const diff = deps.inspect!.diff();
    if (!diff.active || !diff.ids)
      return fail(
        "bad-args",
        state.diffAvailable
          ? "Diff is off: turn it on with viewer_act toggleDiff before flyToChange"
          : "Diff is only available while a revision is shown: choose a revision first, then turn Diff on with viewer_act toggleDiff",
      );
    const statusIds = diff.ids[status];
    if (!statusIds.includes(id))
      return fail(
        "bad-args",
        `unknown ${status} change "${id}"; use viewer_query diff to list the ${statusIds.length} ${status} changes`,
      );
  }
  await invoke(deps.api, actionName, target);
  await deps.inspect?.waitFrames();
  return ok(statePayload(deps));
}

async function handleQuery(params: unknown, deps: HandleDeps): Promise<RpcReply> {
  const raw = isPlainObject(params) ? params : {};
  const kind = raw.kind;
  if (typeof kind !== "string")
    return fail("bad-args", `viewer_query needs a "kind"; valid kinds: ${QUERY_KINDS.join(", ")}`);
  if (!(QUERY_KINDS as readonly string[]).includes(kind))
    return fail("unknown-query", `unknown query kind "${kind}"; valid kinds: ${QUERY_KINDS.join(", ")}`);
  const schema = querySchema(kind);
  if (!schema) return fail("unknown-query", `unknown query kind "${kind}"; valid kinds: ${QUERY_KINDS.join(", ")}`);
  const parsed = parse(schema, raw);
  if (!parsed.ok) return fail("bad-args", `invalid arguments for query "${kind}": ${parsed.message}`);
  const notReadyReply = notReady(deps);
  if (notReadyReply) return notReadyReply;
  const inspect = deps.inspect!;
  const args = parsed.value as Record<string, unknown>;
  const limit = typeof args.limit === "number" ? args.limit : DEFAULT_LIST_LIMIT;

  switch (kind as QueryKind) {
    case "elements": {
      const all = await inspect.elements();
      const requestedIds = args.ids as string[] | undefined;
      const filtered = all.filter(
        (e) =>
          (args.elementKind === undefined || e.kind === args.elementKind) &&
          (args.storey === undefined || e.storey === args.storey) &&
          (args.idPrefix === undefined || e.id.startsWith(args.idPrefix as string)) &&
          (requestedIds === undefined || requestedIds.includes(e.id)),
      );
      const capped = capList(filtered, limit);
      return ok({
        elements: capped.items,
        total: filtered.length,
        ...(capped.truncated
          ? { truncated: true, hint: "pass limit, or filter by elementKind, storey, idPrefix or ids" }
          : {}),
      });
    }
    case "element": {
      const id = args.id as string;
      const found = await inspect.element(id);
      if (!found) return fail("not-found", `no element "${id}" in the shown model`);
      return ok(found);
    }
    case "pick": {
      const hit = await inspect.pick(args.x as number, args.y as number);
      return ok({ hit });
    }
    case "layers": {
      const all = await inspect.layers();
      const chosen = args.layer === undefined ? all : all.filter((l) => l.model === args.layer);
      let truncated = false;
      const layers = chosen.map((l) => {
        const capped = capList(l.ids, limit);
        if (capped.truncated) truncated = true;
        return { model: l.model, ids: capped.items };
      });
      const total = chosen.reduce((n, l) => n + l.ids.length, 0);
      return ok({
        layers,
        total,
        ...(truncated ? { truncated: true, hint: "pass layer to narrow to one layer, or limit" } : {}),
      });
    }
    case "labels": {
      const all = inspect.labels().filter((l) => args.labelKind === undefined || l.kind === args.labelKind);
      const capped = capList(all, limit);
      return ok({
        labels: capped.items,
        total: all.length,
        ...(capped.truncated ? { truncated: true, hint: "pass labelKind or limit" } : {}),
      });
    }
    case "diff": {
      const info = inspect.diff();
      if (!info.active || !info.ids) return ok({ ...info });
      const source = info.ids;
      const status = args.status as DiffStatus | undefined;
      const statuses = status === undefined ? DIFF_STATUSES : [status];
      let truncated = false;
      let total = 0;
      const ids: Record<DiffStatus, string[]> = { added: [], changed: [], removed: [] };
      for (const diffStatus of DIFF_STATUSES) {
        if (!statuses.includes(diffStatus)) continue;
        const list = source[diffStatus];
        const capped = capList(list, limit);
        ids[diffStatus] = capped.items;
        total += list.length;
        if (capped.truncated) truncated = true;
      }
      // The changes panel state, changed parts and ghost ids obey the same limit and status filter.
      let changes = info.changes;
      if (isPlainObject(changes) && Array.isArray(changes.groups)) {
        let remaining = limit;
        const groups: unknown[] = [];
        for (const rawGroup of changes.groups) {
          if (!isPlainObject(rawGroup) || !Array.isArray(rawGroup.entries)) {
            groups.push(rawGroup);
            continue;
          }
          const matching = rawGroup.entries.filter(
            (entry) => !isPlainObject(entry) || status === undefined || entry.status === status,
          );
          const kept = matching.slice(0, Math.max(0, remaining));
          if (kept.length < matching.length) truncated = true;
          remaining -= kept.length;
          if (kept.length) groups.push({ ...rawGroup, entries: kept });
        }
        changes = { ...changes, groups };
      }
      let parts = info.parts;
      if (isPlainObject(parts)) {
        const gained = capField(parts.gained, limit);
        const lost = capField(parts.lost, limit);
        parts = { ...parts, gained: gained.value, lost: lost.value };
        if (gained.truncated || lost.truncated) truncated = true;
      }
      const cappedGhosts = capField(info.ghosts, limit);
      if (cappedGhosts.truncated) truncated = true;
      return ok({
        ...info,
        ids,
        changes,
        parts,
        ghosts: cappedGhosts.value,
        total,
        ...(truncated ? { truncated: true, hint: "pass status or limit" } : {}),
      });
    }
    case "constraints":
      return ok({ constraints: await inspect.constraints() });
  }
}

function handleLogs(params: unknown, deps: HandleDeps): RpcReply {
  const parsed = parse(TOOL_PARAMS.viewer_logs, params ?? {});
  if (!parsed.ok) return fail("bad-args", `invalid arguments for viewer_logs: ${parsed.message}`);
  const { since, limit, clear } = parsed.value;
  // Clearing returns everything the buffer holds unless the call narrows it with since or limit, so
  // no entry is ever discarded without being returned.
  const effectiveLimit = clear ? limit : (limit ?? 200);
  const result = deps.logs.query({
    ...(since !== undefined ? { since } : {}),
    ...(effectiveLimit !== undefined ? { limit: effectiveLimit } : {}),
    ...(clear ? { clear } : {}),
  });
  return ok(result);
}

function serializeEval(value: unknown): Record<string, unknown> {
  let json: string | undefined;
  try {
    json = JSON.stringify(value);
  } catch {
    json = undefined;
  }
  if (json === undefined) return { value: String(value) };
  if (json.length > DEFAULT_EVAL_LIMIT)
    return {
      value: json.slice(0, DEFAULT_EVAL_LIMIT),
      truncated: true,
      hint: `the result was ${json.length} characters; return a smaller slice or filter it`,
    };
  try {
    return { value: JSON.parse(json) as unknown };
  } catch {
    return { value: json };
  }
}

type AsyncFn = (...values: unknown[]) => Promise<unknown>;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (...args: string[]) => AsyncFn;

async function handleEval(params: unknown, timeoutMs: number | undefined, deps: HandleDeps): Promise<RpcReply> {
  const parsed = parse(TOOL_PARAMS.viewer_eval, params ?? {});
  if (!parsed.ok) return fail("bad-args", `invalid arguments for viewer_eval: ${parsed.message}`);
  let fn: AsyncFn;
  try {
    fn = new AsyncFunction("store", "api", "inspect", parsed.value.code);
  } catch (e) {
    return errorFrom(e);
  }
  const budget = clampTimeout(timeoutMs ?? DEFAULT_TIMEOUT_MS);
  // The page answers its own timeout slightly before the dev server's, so the responsive case gets
  // the clearer error; a tenth of the budget (at most 250 ms) leaves small timeouts usable.
  const margin = Math.min(250, Math.max(10, Math.floor(budget / 10)));
  const pageBudget = Math.max(1, budget - margin);
  let pending: Promise<unknown>;
  try {
    const snapshot = (() => {
      try {
        return structuredClone(deps.store.getSnapshot());
      } catch {
        return { ...deps.store.getSnapshot() };
      }
    })();
    pending = Promise.resolve(fn(snapshot, deps.api, deps.inspect));
  } catch (e) {
    return errorFrom(e);
  }
  void pending.catch(() => {});
  const timedOut = Symbol("timeout");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<typeof timedOut>((resolve) => {
    timer = setTimeout(() => resolve(timedOut), pageBudget);
  });
  try {
    const outcome = await Promise.race([pending, deadline]);
    if (outcome === timedOut)
      return fail(
        "timeout",
        `viewer_eval did not settle within ${budget} ms; the code may still be running in the page`,
      );
    return ok(serializeEval(outcome));
  } catch (e) {
    return errorFrom(e);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function handleScreenshot(params: unknown, deps: HandleDeps): Promise<RpcReply> {
  const parsed = parse(TOOL_PARAMS.viewer_screenshot, params ?? {});
  if (!parsed.ok) return fail("bad-args", `invalid arguments for viewer_screenshot: ${parsed.message}`);
  const notReadyReply = notReady(deps);
  if (notReadyReply) return notReadyReply;
  const inspect = deps.inspect!;
  await inspect.waitFrames();
  const shot = await inspect.capture(parsed.value.maxDimension ?? DEFAULT_MAX_DIMENSION);
  return ok({
    ...shot,
    ...(shot.hidden
      ? { note: "the page was hidden; the picture is the last drawn frame and may predate later changes" }
      : {}),
  });
}

export async function handleRpc(request: HandleRequest, deps: HandleDeps): Promise<RpcReply> {
  try {
    switch (request.method) {
      case "viewer_state":
        return ok(statePayload(deps));
      case "viewer_act":
        return await handleAct(request.params, deps);
      case "viewer_query":
        return await handleQuery(request.params, deps);
      case "viewer_logs":
        return handleLogs(request.params, deps);
      case "viewer_eval":
        return await handleEval(request.params, request.timeoutMs, deps);
      case "viewer_screenshot":
        return await handleScreenshot(request.params, deps);
      default:
        return fail(
          "unknown-method",
          `unknown method "${String(request.method)}"; valid methods: ${RPC_METHODS.join(", ")}`,
        );
    }
  } catch (e) {
    return errorFrom(e);
  }
}
