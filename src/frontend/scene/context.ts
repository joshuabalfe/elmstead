/**
 * The engine state and services the scene modules share: types plus the one shared constant (FADE).
 * A module imports this without
 * importing the engine, so there are no cycles. Mutable state is read through accessors, because a
 * value captured at construction would go stale, the bug class the load epochs guard against. The
 * window.__elmstead* hooks the modules publish are declared in shared/viewer-hooks.ts.
 */
import type { FragmentsManager, OrthoPerspectiveCamera } from "@thatopen/components";
import type { FragmentsModel } from "@thatopen/fragments";
import type * as THREE from "three";
import type { DiffStatus } from "../../shared/diff/index.js";
import type { Parts } from "../../shared/diff/parts.js";
import type { BuildingModel, ContextModel } from "../../shared/schema/schema.js";
import type { Point3 } from "../../shared/viewer-hooks.js";
import type { StatusById } from "../lib/diff.js";
import type { NoteSource } from "../lib/status-notes.js";
import type { ViewerStore } from "../state/store.js";
import type { ElementLabel } from "./element-label.js";
import type { StyledRenderer } from "./post.js";
import type { HiddenUnit } from "./sun.js";

/** Opacity of what Transparency fades. */
export const FADE = 0.35;

export type { LabelObjectRow } from "../../shared/viewer-hooks.js";

export interface SceneContext {
  readonly params: URLSearchParams;
  readonly snapshot: boolean;
  readonly store: ViewerStore;
  readonly scene: THREE.Scene;
  readonly camera: OrthoPerspectiveCamera;
  /** The active camera's position in scene metres: the viewer's ground follows it. */
  cameraPose(): Point3;
  /** How many scene metres one CSS pixel spans at the camera's target. */
  metresPerPixel(): number;
  readonly renderer: StyledRenderer;
  readonly fragments: FragmentsManager;
  readonly canvas: HTMLCanvasElement;
  /** Aborted when the viewer is disposed: pass it to every DOM addEventListener as `{ signal }`. */
  readonly signal: AbortSignal;
  prefersReducedMotion(): boolean;
  /** The label, plan and constraint groups drawn for each storey. */
  storeyLayers(): Map<string, THREE.Group[]>;
  /** Show or hide the plan's floor-fill and wall-top layers, as plan style does. */
  setPlanVisible(on: boolean): void;
  /** The one material every constraint span shares, which the sweep must not fade. */
  constraintLineMaterial(): THREE.Material;
  /** The loaded Fragments model; null while none is shown. */
  currentModel(): FragmentsModel | null;
  /** Whether a model load is in flight (from the start of a load until it settles or fails). */
  isLoading(): boolean;
  /** The shown name, `model` or `model@revision`, for the status line. */
  currentName(): string;
  /** The shown model's JSON; null when it has none. */
  modelJson(): BuildingModel | null;
  /** The view toggles, Diff, Transparency and furniture, the sun's position, and whether the storey selector is on its Roof notch. */
  viewState(): {
    diff: boolean;
    xray: boolean;
    furniture: boolean;
    ground: boolean;
    context: boolean;
    /** The identifiers of the context groups hidden by their checkboxes, while Context is on. */
    contextOff: ReadonlySet<string>;
    sun: number | null;
    roof: boolean;
  };
  /** Whether a storey is in the `?storeys=` selection (every storey when absent). */
  isShown(storey: string): boolean;
  /**
   * Hand the settled storey selection's hidden units to the sun, so their silhouettes stay in the
   * shadow map. Resolves once the shadow-only proxies exist (or at once with the sun off).
   */
  updateStoreyShadows(model: FragmentsModel, hidden: readonly HiddenUnit[]): Promise<void>;
  /** The shown storeys' plan extent, for framing walk mode and the compass. */
  shownBox(): THREE.Box3;
  /** The lowest shown floor's elevation in scene metres; null without model JSON. */
  lowestElevation(): number | null;
  /** The base model drawn as removed-element ghosts while Diff is on; null otherwise. */
  ghostModel(): FragmentsModel | null;
  /** The context models loaded beside the shown one, with their references, for hover. */
  contextModels(): { model: FragmentsModel; reference: ContextModel }[];
  /**
   * The items of a model that a stack of revisions draws from another model, so the storey sweep must never
   * show them; empty when revisions are not stacked.
   */
  layerHidden(model: FragmentsModel): ReadonlySet<number>;
  /** The models beneath the shown one when revisions are stacked, Existing last; empty otherwise. */
  layerModels(): readonly FragmentsModel[];
  /** The model id and name of a ghost item, for hover. */
  ghostLabel(localId: number): ElementLabel | undefined;
  /** The shown diff's status for an element id, while Diff is on. */
  diffStatusOf(id: string): DiffStatus | undefined;
  /** The revision's diff and base while Diff is on; null otherwise. */
  shownDiff(): {
    baseName: string;
    base: BuildingModel;
    status: StatusById;
    parts: Parts;
    removedShown: boolean;
  } | null;
  /** Each element id's storey in a model, from its JSON. */
  storeyIndex(model: BuildingModel): Map<string, string>;
  /** Load a model for dressing, keeping it resident; null when its IFC is not built. */
  loadResident(name: string, group: string, as?: string): Promise<FragmentsModel | null>;
  /** The plan's floor-fill and wall-top layers, which Transparency fades. */
  planLayers(): THREE.Group;
  /** Set the status line's note from one source (Diff, the context models): an empty note clears it, and the others are kept. */
  setNote(source: NoteSource, text: string): void;
  /** Hide/show diff outlines and ghosts with their storeys, for an instant selection. */
  setDressingStoreyVisibility(): Promise<void>;
  /** Refresh the changes panel from the current diff and storey selection. */
  publishChanges(): void;
  hideHover(): void;
  isWalking(): boolean;
  setMeasuring(on: boolean): void;
  clearMeasurements(): void;
  updateCompass(): void;
  /** Whether the Roof notch is chosen: the roof over the topmost storey is drawn. */
  roofNotch(): boolean;
  /**
   * Show each storey's plan labels, dimensions and constraints only while no shown storey lies above it,
   * and hide its room and furnishing labels while its roof is drawn or first-person mode is on.
   */
  updateAnnotationVisibility(): void;
  /** Refresh the compass, the labels' visibility and hover after walk mode restores the camera. */
  onWalkExit(): void;
  /** Leave walk mode, restoring the saved camera. */
  exitWalk(): Promise<void>;
}
