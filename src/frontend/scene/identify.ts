/**
 * Hover identification: the model id and name of the element under the pointer, in the constraint
 * label's style above everything. It owns the label map, the hover sprite and the single-flight
 * pick queue; the engine only toggles it and resets it per load.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { C } from "../../shared/render/style.js";
import { billboard } from "./billboard.js";
import type { SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";
import { askedFor } from "../lib/switches.js";
import { elementLabel, type ElementLabel } from "./element-label.js";
import { drawnModels, nearestDrawnHit } from "./layer-pick.js";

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
        const ray = { camera: ctx.camera.three, mouse: new THREE.Vector2(next.x, next.y), dom: ctx.canvas };
        const ghost = ctx.ghostModel();
        // A stack draws items from several models, so each is picked, and the nearest drawn hit wins.
        // In Diff mode the removed elements' ghosts are picked too.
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
        if (epoch !== hoverEpoch || ctx.currentModel() !== model || !identifying || ctx.isWalking()) continue;
        const ownHit = nearest?.hit ?? null;
        const ownModel = nearest?.model ?? model;
        const context = contexts.filter((c) => c.hit).sort((a, b) => a.hit!.distance - b.hit!.distance)[0];
        if (context && (!ownHit || context.hit!.distance < ownHit.distance)) {
          const name = `${context.reference.name} (context)`;
          window.__elmsteadHover = { id: context.reference.id, name };
          if (!hoverSprite || hoverSprite.userData.id !== `context:${name}`) {
            disposeHoverSprite();
            hoverSprite = billboard([{ text: name, size: 11, bold: true, dy: 0 }], C.constraint, 11, false);
            hoverSprite.userData.id = `context:${name}`;
            ctx.scene.add(hoverSprite);
          }
          hoverSprite.position.copy(context.hit!.point);
          continue;
        }
        const ghostHit =
          removed && ctx.ghostLabel(removed.localId) !== undefined && (!ownHit || removed.distance < ownHit.distance);
        const hit = ghostHit ? removed : ownHit;
        const label = hit
          ? ghostHit
            ? ctx.ghostLabel(hit.localId)
            : elementLabels.get(ownModel)?.get(hit.localId)
          : undefined;
        if (!hit || !label) {
          hideHover();
          continue;
        }
        const diffStatus = ghostHit ? "removed" : ctx.diffStatusOf(label.id);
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
        hoverSprite.position.copy(hit.point);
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

  return {
    requested: () => askedFor(ctx.params, "ids", ctx.snapshot),
    setIdentifying,
    isIdentifying: () => identifying,
    repick: repickHover,
    hide: hideHover,
    reset,
    labelsFor,
  };
}
