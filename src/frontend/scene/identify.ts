/**
 * Hover identification: the model id and name of the element under the pointer, in the constraint
 * label's style above everything. It owns the label map, the hover sprite and the single-flight
 * pick queue; the engine only toggles it and resets it per load.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import type { DiffStatus } from "../../shared/diff/index.js";
import { C } from "../../shared/render/style.js";
import { billboard } from "./billboard.js";
import type { SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";
import { askedFor } from "../lib/switches.js";
import { elementLabel, type ElementLabel } from "./element-label.js";
import { drawnModels, nearestDrawnHit } from "./layer-pick.js";

/** What a pick under a point reports, the same answer hover labels. */
export interface PickHit {
  id: string;
  name: string | null;
  status?: DiffStatus;
  context?: true;
}

export interface Identify {
  /** Whether `?ids=1` asks for identification at startup (snapshots never identify). */
  requested(): boolean;
  setIdentifying(on: boolean): void;
  isIdentifying(): boolean;
  /** Re-pick the stationary pointer's position after a load, storey choice or walk exit. */
  repick(): void;
  hide(): void;
  /** A new load: bump the epoch, hide the label and forget the previous model's item ids. */
  reset(): void;
  /** Record each item's model id and name, for the model just loaded. */
  labelsFor(model: FragmentsModel): Promise<void>;
  /** The element under a point in viewport client pixels, without changing the hover state; null when none. */
  pickAt(clientX: number, clientY: number): Promise<PickHit | null>;
}

export function createIdentify(ctx: SceneContext): Identify {
  let hoverSprite: THREE.Sprite | null = null;
  let identifying = false;
  /** Model id and name per fragments item of each model drawn, rebuilt on every load; Tags exist even without model JSON. */
  const elementLabels = new Map<FragmentsModel, Map<number, ElementLabel>>();
  let hoverQueued: { x: number; y: number } | null = null;
  let hoverPicking = false;
  let hoverEpoch = 0;
  let lastPointer: { x: number; y: number } | null = null;
  window.__elmsteadHover = null;

  /** A load, storey choice or walk exit can finish under a stationary cursor; re-pick its position. */
  function repickHover() {
    if (identifying && !ctx.snapshot && !ctx.isWalking() && lastPointer) {
      hoverQueued = { ...lastPointer };
      void runHoverPicks();
    }
  }

  function disposeHoverSprite() {
    if (!hoverSprite) return;
    ctx.scene.remove(hoverSprite);
    disposeTree(hoverSprite);
    hoverSprite = null;
  }

  function hideHover() {
    disposeHoverSprite();
    window.__elmsteadHover = null;
  }

  function setIdentifying(on: boolean) {
    identifying = on;
    ctx.store.set({ ids: on });
    if (!on) hideHover();
  }

  type Spot =
    | { kind: "context"; id: string; name: string; point: THREE.Vector3 }
    | { kind: "element"; label: ElementLabel; status?: DiffStatus; point: THREE.Vector3 };

  /**
   * The element under a point in viewport client pixels: the shown model and the revision layers
   * beneath it (stacked revisions draw items from several models, so the nearest drawn hit wins),
   * the removed elements' ghosts in Diff mode, and the drawn context models. Used by both hover and
   * the MCP bridge's pick query.
   */
  async function spotAt(model: FragmentsModel, clientX: number, clientY: number): Promise<Spot | null> {
    const ray = { camera: ctx.camera.three, mouse: new THREE.Vector2(clientX, clientY), dom: ctx.canvas };
    const ghost = ctx.ghostModel();
    const [nearest, removed, contexts] = await Promise.all([
      nearestDrawnHit(drawnModels(ctx), ray),
      ghost ? ghost.raycast(ray) : Promise.resolve(null),
      // The models this one refers to are picked as well, and the nearest of every hit wins.
      // Only those drawn: the Context switch and a group's checkbox hide a model, and it is not named then.
      Promise.all(
        ctx
          .contextModels()
          .filter(({ model: m }) => m.object.visible)
          .map(async ({ model: m, reference }) => ({ hit: await m.raycast(ray), reference })),
      ),
    ]);
    const ownHit = nearest?.hit ?? null;
    const ownModel = nearest?.model ?? model;
    const context = contexts.filter((c) => c.hit).sort((a, b) => a.hit!.distance - b.hit!.distance)[0];
    if (context && (!ownHit || context.hit!.distance < ownHit.distance)) {
      const name = `${context.reference.name} (context)`;
      return { kind: "context", id: context.reference.id, name, point: context.hit!.point };
    }
    const ghostHit =
      removed && ctx.ghostLabel(removed.localId) !== undefined && (!ownHit || removed.distance < ownHit.distance);
    const hit = ghostHit ? removed : ownHit;
    const label = hit
      ? ghostHit
        ? ctx.ghostLabel(hit.localId)
        : elementLabels.get(ownModel)?.get(hit.localId)
      : undefined;
    if (!hit || !label) return null;
    const diffStatus = ghostHit ? "removed" : ctx.diffStatusOf(label.id);
    return { kind: "element", label, ...(diffStatus ? { status: diffStatus } : {}), point: hit.point };
  }

  /** Resolve hover picks one at a time; a move during a pick waits for it, like the measure queue. */
  async function runHoverPicks() {
    if (hoverPicking) return;
    hoverPicking = true;
    try {
      while (hoverQueued) {
        const next = hoverQueued;
        hoverQueued = null;
        const epoch = hoverEpoch;
        const model = ctx.currentModel();
        if (!identifying || ctx.snapshot || ctx.isWalking() || !model) continue;
        const spot = await spotAt(model, next.x, next.y);
        if (epoch !== hoverEpoch || ctx.currentModel() !== model || !identifying || ctx.isWalking()) continue;
        if (!spot) {
          hideHover();
          continue;
        }
        if (spot.kind === "context") {
          window.__elmsteadHover = { id: spot.id, name: spot.name };
          if (!hoverSprite || hoverSprite.userData.id !== `context:${spot.name}`) {
            disposeHoverSprite();
            hoverSprite = billboard([{ text: spot.name, size: 11, bold: true, dy: 0 }], C.constraint, 11, false);
            hoverSprite.userData.id = `context:${spot.name}`;
            ctx.scene.add(hoverSprite);
          }
          hoverSprite.position.copy(spot.point);
          continue;
        }
        const label = spot.label;
        const diffStatus = spot.status;
        window.__elmsteadHover = { id: label.id, name: label.name, ...(diffStatus ? { status: diffStatus } : {}) };
        // Constraint-label styling, but depth-untested like the measurement readout: on top of everything.
        const key = `${label.id}${diffStatus ?? ""}`;
        if (!hoverSprite || hoverSprite.userData.id !== key) {
          disposeHoverSprite();
          const first = diffStatus ? `${label.id} · ${diffStatus}` : label.id;
          const texts = label.name ? [first, label.name] : [first];
          hoverSprite = billboard(
            texts.map((text, i) => ({ text, size: 11, bold: true, dy: (i - (texts.length - 1) / 2) * 14 })),
            C.constraint,
            11,
            false,
          );
          hoverSprite.userData.id = key;
          ctx.scene.add(hoverSprite);
        }
        hoverSprite.position.copy(spot.point);
      }
    } catch (e) {
      console.error("hover pick failed", e);
    } finally {
      hoverPicking = false;
      if (hoverQueued) void runHoverPicks();
    }
  }

  ctx.canvas.addEventListener(
    "pointermove",
    (e) => {
      lastPointer = { x: e.clientX, y: e.clientY };
      // Walk mode keeps pointermove firing when pointer lock is refused, so gate on it here too.
      if (!identifying || ctx.snapshot || ctx.isWalking() || e.buttons !== 0) {
        hideHover();
        return;
      }
      hoverQueued = { x: e.clientX, y: e.clientY };
      void runHoverPicks();
    },
    { signal: ctx.signal },
  );
  ctx.canvas.addEventListener("pointerleave", hideHover, { signal: ctx.signal });

  function reset() {
    hoverEpoch++;
    hideHover();
    elementLabels.clear();
  }

  async function labelsFor(model: FragmentsModel) {
    const labels = new Map<number, ElementLabel>();
    for (const [localId, item] of await model.getItems()) {
      const label = elementLabel(item.data);
      if (label) labels.set(localId, label);
    }
    elementLabels.set(model, labels);
  }

  /** Pick under a point in viewport client pixels, without touching the hover label or the Ids toggle. */
  async function pickAt(clientX: number, clientY: number): Promise<PickHit | null> {
    const model = ctx.currentModel();
    if (!model) return null;
    const spot = await spotAt(model, clientX, clientY);
    if (!spot) return null;
    if (spot.kind === "context") return { id: spot.id, name: spot.name, context: true };
    return { id: spot.label.id, name: spot.label.name, ...(spot.status ? { status: spot.status } : {}) };
  }

  return {
    requested: () => askedFor(ctx.params, "ids", ctx.snapshot),
    setIdentifying,
    isIdentifying: () => identifying,
    repick: repickHover,
    hide: hideHover,
    reset,
    labelsFor,
    pickAt,
  };
}
