/**
 * The scene inspection the MCP bridge's query and capture tools read: elements from the shown
 * model's JSON, which elements the scene draws (the visible items of the shown model and its
 * revision layers), labels, diff state and constraints, picking under a canvas point, and the
 * rendered canvas as a PNG. A module beside the engine created with the `SceneContext`.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import type { DiffStatus } from "../../shared/diff/index.js";
import { DEFAULT_MAX_DIMENSION } from "../../shared/bridge.js";
import type { LabelObjectRow } from "../../shared/viewer-hooks.js";
import { idNodes } from "../../shared/schema/ids.js";
import { ownerOfTag } from "../../shared/geometry/covering.js";
import type { SceneContext } from "./context.js";
import type { Identify, PickHit } from "./identify.js";
import { waitFrames, type FrameClock } from "../lib/frames.js";

export interface ElementInfo {
  id: string;
  kind: string;
  storey: string | null;
}

export interface ElementDetail {
  element: unknown;
  kind: string;
  storey: string | null;
  drawn: boolean;
  diffStatus?: DiffStatus;
}

export interface LayerInfo {
  model: string;
  ids: string[];
}

export interface LabelInfo extends LabelObjectRow {
  kind: "room" | "furnishing";
}

export interface DiffInfo {
  active: boolean;
  changes: unknown;
  ids: Record<DiffStatus, string[]> | null;
  parts: unknown;
  ghosts: string[];
  outlines: unknown;
}

export interface CaptureResult {
  /** base64 PNG, without the data URL prefix. */
  png: string;
  width: number;
  height: number;
  scaled: boolean;
  hidden: boolean;
}

export interface Inspect {
  /** Whether a shown model has finished loading; false while it loads or after a failed load. */
  modelLoaded(): boolean;
  /** Whether a model load is in flight. */
  isLoading(): boolean;
  /** Wait for the picture to be drawn; hidden pages resolve at once (frames are paused there). */
  waitFrames(): Promise<void>;
  elements(): Promise<ElementInfo[]>;
  element(id: string): Promise<ElementDetail | null>;
  layers(): Promise<LayerInfo[]>;
  labels(): LabelInfo[];
  diff(): DiffInfo;
  constraints(): Promise<unknown[]>;
  /** Pick under a point given in CSS pixels from the canvas's top-left. */
  pick(x: number, y: number): Promise<PickHit | null>;
  capture(maxDimension?: number): Promise<CaptureResult>;
}

export interface InspectDeps {
  identify: Identify;
  /** The shown model's resolved constraints, as the labels read them (by shown name). */
  constraints: (name: string) => Promise<unknown[]>;
}

const clock: FrameClock = {
  get hidden() {
    return typeof document !== "undefined" && document.hidden;
  },
  requestAnimationFrame: (callback) => requestAnimationFrame(callback),
  onVisibilityChange: (listener) => {
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  },
};

export function createInspect(ctx: SceneContext, deps: InspectDeps): Inspect {
  /** The element ids of one model's visible items, by the same tag rule as the stacked-layer hook. */
  async function visibleIdsOf(model: FragmentsModel): Promise<string[]> {
    const items = [...(await model.getItems())];
    if (!items.length) return [];
    const visible = await model.getVisible(items.map(([localId]) => localId));
    const ids = new Set<string>();
    items.forEach(([, item], i) => {
      if (!visible[i]) return;
      const tag = (item.data.Tag?.value ?? item.data.Name?.value) as string | undefined;
      const key = ownerOfTag(tag);
      if (key) ids.add(key);
    });
    return [...ids];
  }

  function drawnModels(): FragmentsModel[] {
    const model = ctx.currentModel();
    return model ? [model, ...ctx.layerModels()] : [];
  }

  async function elements(): Promise<ElementInfo[]> {
    const model = ctx.modelJson();
    if (!model) return [];
    return idNodes(model).map((node) => ({
      id: node.element.id,
      kind: node.kind,
      storey: "storey" in node ? node.storey : null,
    }));
  }

  async function element(id: string): Promise<ElementDetail | null> {
    const model = ctx.modelJson();
    let node = model ? idNodes(model).find((n) => n.element.id === id) : undefined;
    let removed = false;
    if (!node) {
      // A removed element lives in the base Diff compares against.
      const diff = ctx.shownDiff();
      if (diff) {
        node = idNodes(diff.base).find((n) => n.element.id === id);
        removed = node !== undefined;
      }
    }
    if (!node) return null;
    let drawn = false;
    if (!removed) {
      for (const layer of drawnModels()) {
        if ((await visibleIdsOf(layer)).includes(id)) {
          drawn = true;
          break;
        }
      }
    }
    const status = ctx.diffStatusOf(id) ?? (removed ? ("removed" as DiffStatus) : undefined);
    return {
      element: node.element,
      kind: node.kind,
      storey: "storey" in node ? node.storey : null,
      drawn,
      ...(status ? { diffStatus: status } : {}),
    };
  }

  async function layers(): Promise<LayerInfo[]> {
    const out: LayerInfo[] = [];
    for (const model of drawnModels()) out.push({ model: model.modelId, ids: await visibleIdsOf(model) });
    return out;
  }

  function labels(): LabelInfo[] {
    const rooms = window.__elmsteadRoomLabelObjects?.() ?? [];
    const furnishings = window.__elmsteadFurnishingLabels?.() ?? [];
    return [
      ...rooms.map((row) => ({ ...row, kind: "room" as const })),
      ...furnishings.map((row) => ({ ...row, kind: "furnishing" as const })),
    ];
  }

  function diff(): DiffInfo {
    return {
      active: ctx.shownDiff() !== null || Boolean(window.__elmsteadDiff),
      changes: ctx.store.getSnapshot().changes,
      ids: window.__elmsteadDiff ?? null,
      parts: window.__elmsteadParts ?? null,
      ghosts: window.__elmsteadGhosts ?? [],
      outlines: window.__elmsteadOutlines ?? null,
    };
  }

  async function constraints(): Promise<unknown[]> {
    const name = ctx.currentName();
    if (!name) return [];
    return await deps.constraints(name);
  }

  async function pick(x: number, y: number): Promise<PickHit | null> {
    const rect = ctx.canvas.getBoundingClientRect();
    return await deps.identify.pickAt(rect.left + x, rect.top + y);
  }

  async function capture(maxDimension = DEFAULT_MAX_DIMENSION): Promise<CaptureResult> {
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) throw new Error("the viewer canvas has no size");
    const hidden = document.hidden;
    const longest = Math.max(width, height);
    const scale = longest > maxDimension ? maxDimension / longest : 1;
    let dataUrl: string;
    let outWidth = width;
    let outHeight = height;
    let scaled = false;
    if (scale < 1) {
      const copy = document.createElement("canvas");
      outWidth = Math.max(1, Math.round(width * scale));
      outHeight = Math.max(1, Math.round(height * scale));
      copy.width = outWidth;
      copy.height = outHeight;
      const context = copy.getContext("2d");
      if (!context) throw new Error("could not create a 2D canvas to scale the screenshot");
      context.drawImage(canvas, 0, 0, outWidth, outHeight);
      dataUrl = copy.toDataURL("image/png");
      scaled = true;
    } else {
      dataUrl = canvas.toDataURL("image/png");
    }
    const comma = dataUrl.indexOf(",");
    return {
      png: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
      width: outWidth,
      height: outHeight,
      scaled,
      hidden,
    };
  }

  return {
    modelLoaded: () => ctx.currentModel() !== null && !ctx.isLoading(),
    isLoading: () => ctx.isLoading(),
    waitFrames: () => waitFrames(clock),
    elements,
    element,
    layers,
    labels,
    diff,
    constraints,
    pick,
    capture,
  };
}
