import type { DiffStatus } from "../../shared/diff/index.js";
import type { CameraView } from "../../shared/render/views.js";
import type { StyleId } from "../lib/view-style.js";

export interface ModelOption {
  value: string;
  text: string;
  disabled?: boolean;
}

/**
 * A row of the revision tree: `value` is the revision's full name below the model ("" for
 * Existing), `text` its own name, and `children` its nested revisions (for Existing, the top-level
 * revisions). A disabled row is not built.
 */
export interface RevisionOption extends ModelOption {
  children: RevisionOption[];
}

export interface StoreyOption {
  value: string;
  text: string;
}

export interface MeasurementRow {
  id: number;
  summary: string;
}

export interface ViewLabel {
  view: CameraView;
  label: string;
  title: string;
}

export interface ChangeCategory {
  status: DiffStatus;
  count: number;
  checked: boolean;
  fill: string;
  accent: string;
}

export interface ChangeEntry {
  id: string;
  status: DiffStatus;
  label: string;
  color: string;
}

export interface ChangeGroup {
  storeyId: string;
  storeyName: string;
  entries: ChangeEntry[];
}

export interface ChangesState {
  categories: ChangeCategory[];
  groups: ChangeGroup[];
}

export interface ViewerState {
  /** The status line: the model being loaded or shown, or an error. */
  status: string;
  /** Every model in the output directory, for the model picker. */
  models: string[];
  /** The chosen base model. */
  model: string;
  /** The shown model's revision tree: an Existing row, with the revisions nested beneath it. */
  revisions: RevisionOption[];
  /** The shown revision, or null for Existing. */
  revision: string | null;
  /** True when no revision is checked, so the revision shortcut is ignored. */
  revisionDisabled: boolean;
  /** The checked revisions in the order they were checked, by their names below the model. */
  checked: string[];
  /** How many of the checked revisions are applied. */
  step: number;
  /** The ids two applied revisions both redraw, differently, with the revisions' names in order. */
  clashes: { id: string; layers: string[]; fields: string[]; winner: string }[];
  /** The model's storeys, lowest first. */
  storeys: StoreyOption[];
  /** True for a single-storey model, where the storey selector is disabled. */
  storeyDisabled: boolean;
  /** The highest storey shown, as an index into `storeys` (lowest first). */
  storeyIndex: number;
  /** True when `?storeys=` names a set no single floor describes. */
  storeyCustom: boolean;
  /** The camera snaps' labels and tooltips, with Top. */
  viewLabels: ViewLabel[];
  labels: boolean;
  /** The furnishing labels' own switch, separate from `labels`. */
  furnishingLabels: boolean;
  /** Whether furnishing geometry is drawn; furnishing labels follow it. */
  furniture: boolean;
  /** Whether the ground mesh, the translucent slab at the building's ground level, is drawn. */
  ground: boolean;
  /** Whether the context models, the neighbours drawn as grey massing, are drawn: on while any group is. */
  context: boolean;
  /** The groups of the shown model's context models, each with whether it is drawn; the checkboxes show when there is more than one. */
  contextGroups: { id: string; name: string; on: boolean }[];
  /** Whether the shown model has a context model loaded, so the Context switch has something to switch. */
  contextAvailable: boolean;
  /** The sun's position on its south-east to south-west arc, 0..1; null when the sun is off. */
  sun: number | null;
  /** The viewer's style: plan, ifc, blueprint, drawing-wash or drawing-shade. */
  style: StyleId;
  constraints: boolean;
  ids: boolean;
  /** Whether the renderer's debug panel (frames a second, and why) is shown. */
  perf: boolean;
  measuring: boolean;
  /** True while a pending point or a measurement can be cleared. */
  canClear: boolean;
  walking: boolean;
  /** The click-to-look prompt while walk mode lacks pointer lock. */
  walkHint: boolean;
  /** The measure-mode hint. */
  measureHint: boolean;
  diff: boolean;
  /** True for a revision, where Diff is offered. */
  diffAvailable: boolean;
  xray: boolean;
  /** True while the camera is orthographic: the Orthographic switch reads it. */
  orthographic: boolean;
  measurements: MeasurementRow[];
  /** The changes panel while Diff is on; null otherwise. */
  changes: ChangesState | null;
  ready: boolean;
  error: string | null;
}

export const initialState: ViewerState = {
  status: "",
  models: [],
  model: "",
  revisions: [],
  revision: null,
  revisionDisabled: true,
  checked: [],
  step: 0,
  clashes: [],
  storeys: [],
  storeyDisabled: true,
  storeyIndex: 0,
  storeyCustom: false,
  viewLabels: [],
  labels: true,
  furnishingLabels: true,
  furniture: true,
  ground: true,
  context: true,
  contextGroups: [],
  contextAvailable: false,
  sun: null,
  style: "plan",
  constraints: false,
  ids: false,
  perf: false,
  measuring: false,
  canClear: false,
  walking: false,
  walkHint: false,
  measureHint: false,
  diff: false,
  diffAvailable: false,
  xray: false,
  orthographic: false,
  measurements: [],
  changes: null,
  ready: false,
  error: null,
};

/** The viewer's discrete UI state, read by React with useSyncExternalStore. */
export class ViewerStore {
  private state: ViewerState;
  private listeners = new Set<() => void>();

  constructor(initial: ViewerState = initialState) {
    this.state = initial;
  }

  getSnapshot = (): ViewerState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(patch: Partial<ViewerState>): void {
    let changed = false;
    for (const key of Object.keys(patch) as (keyof ViewerState)[]) {
      if (patch[key] !== this.state[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}

/**
 * A view of `store` whose writes are dropped once `stopped()` is true; reads and subscriptions are
 * the store's own. A disposed viewer's late tasks write through this, so they cannot change the
 * state the next viewer shares.
 */
export function guardedStore(store: ViewerStore, stopped: () => boolean): ViewerStore {
  const guarded = Object.create(store) as ViewerStore; // getSnapshot and subscribe are bound to `store`
  guarded.set = (patch) => {
    if (!stopped()) store.set(patch);
  };
  return guarded;
}
