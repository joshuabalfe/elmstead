/**
 * Diff mode's state: the shown revision's diff against its base, each listed id's status for the
 * categories the changes panel shows, the panel's own state, and the status-line note for what
 * could not be drawn. The dresser draws it and the labels build its plan layers.
 */
import type { DiffStatus, ModelDiff } from "../../shared/diff/index.js";
import { diffModels } from "../../shared/diff/index.js";
import { changedParts, type Parts } from "../../shared/diff/parts.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { changesState } from "../lib/changes.js";
import { statusById, type StatusById } from "../lib/diff.js";
import { splitName } from "../lib/revisions.js";
import type { SceneContext } from "./context.js";

export interface ShownDiff {
  baseName: string;
  base: BuildingModel;
  diff: ModelDiff;
  status: StatusById;
  /** Each changed element's gained and lost plan regions, drawn instead of the whole element. */
  parts: Parts;
  /** Whether the changes panel shows the removed category: a lost part is drawn as a removed ghost. */
  removedShown: boolean;
}

export interface DiffMode {
  /** The shown revision's diff and base while Diff is on; null otherwise. */
  shown(): ShownDiff | null;
  /** The shown diff's status for an element id. */
  statusOf(id: string): DiffStatus | undefined;
  /** The status-line note for what Diff could not draw. */
  note(): string;
  setNote(note: string): void;
  /**
   * Work out the diff of `name` against its model, Existing, and publish the changes panel. A nested
   * revision, and a stack of revisions (`json` is then the composed building), are compared with Existing too.
   */
  refresh(name: string, json: BuildingModel | null): Promise<void>;
  /** Republish the changes panel from the current diff and storey selection. */
  publish(): void;
  setCategory(status: DiffStatus, on: boolean): void;
  /** Drop a rebuilt base's cached JSON so the next refresh fetches it again. */
  forget(name: string): void;
}

export function createDiffMode(ctx: SceneContext): DiffMode {
  /** The shown revision's diff while Diff mode is on: its base, the diff, and each listed id's status. */
  let shown: ShownDiff | null = null;
  /** Each base model's JSON once fetched, for diffing its revisions. */
  const baseJson = new Map<string, BuildingModel | null>();
  /** Which diff categories the changes panel shows. */
  const categories: Record<DiffStatus, boolean> = { added: true, changed: true, removed: true };
  /** Status-line note for what Diff could not draw. */
  let note = "";
  /**
   * The last diff and changed parts worked out, with the revision name and the two JSON objects they
   * came from. A toggle or a category change reuses them; a load or a rebuild fetches new JSON objects,
   * and `forget` drops the base's, so either works them out again.
   */
  let memo: { name: string; json: BuildingModel; base: BuildingModel; diff: ModelDiff; parts: Parts } | null = null;
  window.__elmsteadDiff = null;

  function setNote(next: string) {
    note = next;
  }

  /**
   * The changes panel's state, while Diff mode is on: each category's count with a checkbox to show
   * or hide it, then every change of the shown storeys, by storey, each framing its element when
   * clicked.
   */
  function publish() {
    if (!shown || ctx.snapshot) {
      ctx.store.set({ changes: null });
      return;
    }
    const { diff, base } = shown;
    const storeys = ctx.modelJson()?.storeys ?? base.storeys;
    ctx.store.set({ changes: changesState(diff, categories, storeys, ctx.isShown) });
  }

  /**
   * The diff of revision `name` against its model (Existing, whatever its depth), while
   * Diff mode is on: fetched and computed, with each listed id's status for the categories the panel
   * shows. Null on a base model or with Diff off.
   */
  async function refresh(name: string, json: BuildingModel | null) {
    const { revision: rev } = splitName(name);
    const baseName = splitName(name).model;
    note = "";
    if (!ctx.viewState().diff || rev === null || !json) {
      shown = null;
    } else {
      if (!baseJson.has(baseName)) {
        const res = await fetch(`/out/${baseName}.building.json`);
        baseJson.set(baseName, res.ok ? ((await res.json()) as BuildingModel) : null);
      }
      const base = baseJson.get(baseName) ?? null;
      if (!base) {
        shown = null;
        note = ` · Diff needs ${baseName} built`;
      } else {
        if (memo?.name !== name || memo.json !== json || memo.base !== base)
          memo = { name, json, base, diff: diffModels(base, json), parts: changedParts(base, json) };
        const { diff, parts } = memo;
        shown = {
          baseName,
          base,
          diff,
          // The statuses follow the categories the panel shows, so they are worked out every time.
          status: statusById(diff, categories, { base, revision: json }),
          parts,
          removedShown: categories.removed,
        };
      }
    }
    window.__elmsteadDiff = shown
      ? {
          added: shown.diff.added.map((e) => e.id),
          changed: shown.diff.changed.map((e) => e.id),
          removed: shown.diff.removed.map((e) => e.id),
        }
      : null;
    publish();
  }

  return {
    shown: () => shown,
    statusOf: (id) => shown?.status.get(id),
    note: () => note,
    setNote,
    refresh,
    publish,
    setCategory: (status, on) => {
      categories[status] = on;
    },
    forget: (name) => {
      baseJson.delete(name);
      memo = null;
    },
  };
}
