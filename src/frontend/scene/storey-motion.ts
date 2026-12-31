/**
 * The storey section sweep: a floor choice eases a clipping plane between the two floor levels,
 * fading storeys in and out around it, and retargets while the user keeps stepping. It owns the
 * plane, the per-storey entries and the retarget chain; the engine owns the storey selection and
 * the layers drawn for each storey.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import {
  assignItems,
  easeFactor,
  easeToward,
  planTransitions,
  sameSet,
  shouldSweep,
  sweepHeight,
  sweepUnits,
  targetUnits,
} from "../lib/sweep.js";
import { GROUND_ELEMENT_ID, groundInfillGroup, isGroundInfillId } from "../../shared/geometry/ground.js";
import { groupDrawn } from "../lib/context-groups.js";
import { furnishingIds, roofPartIds } from "../lib/storeys.js";
import { FADE, type SceneContext } from "./context.js";
import { LABEL_LIFT } from "./lifts.js";
import { ownerOfTag } from "../../shared/geometry/covering.js";

export interface StoreyMotion {
  /** Apply the storey selection: instantly by default, or with the section sweep when `animate`. */
  apply(model: FragmentsModel, animate?: boolean): Promise<void>;
  /** Finish any floor change at once, queued behind a retarget already in flight. */
  finish(): Promise<void>;
  /** Forget the storeys last fully shown, at the start of a load. */
  reset(): void;
  /** Whether the IFC's ground element is in the model and shown now. */
  groundDrawn(model: FragmentsModel): Promise<boolean>;
  /** Set the ground and its context infill visible or not, as the Ground and Context switches say. */
  applyGround(model: FragmentsModel): Promise<void>;
  /** Each piece of the ground's context infill by the group it is for (null: the plain piece), and whether it is shown now. */
  infillDrawn(model: FragmentsModel): Promise<{ group: string | null; shown: boolean }[]>;
}

/** How long a floor change takes to ease to its new floor level, in milliseconds. */
const STOREY_EASE_MS = 60;
/** Exponential time constant: about 95% of a floor change is done after STOREY_EASE_MS. */
const STOREY_TAU_MS = STOREY_EASE_MS / 3;

/**
 * A height clear of every model, where the section plane rests before any selection is applied. The
 * plane stays in the renderer at all times, so materials compile with clipping once rather than on a
 * first sweep. Once a selection is applied it rests at the top of the shown units, so an element
 * that runs past them, such as a downpipe, is cut at that floor rather than drawn all the way up.
 */
const SWEEP_CLEAR = 1_000_000;

/**
 * A sweep height that keeps a floor's drawings: clear of its wall tops and labels. The next
 * storey's floor structure starts just above it, so a thin sliver can show at the cut.
 */
const SWEEP_MARGIN = (LABEL_LIFT + 2) / 1000;

interface StoreyLayerFade {
  materials: {
    material: THREE.Material;
    opacity: number;
    transparent: boolean;
    depthWrite: boolean;
  }[];
}

/** One storey crossing the section plane: its items, overlay groups and current fade. */
interface StoreyMotionEntry {
  id: string;
  items: number[];
  groups: THREE.Group[];
  layers: StoreyLayerFade | null;
  opacity: number;
  /** The opacity the storey rests at when shown: 1, or the see-through opacity under Transparency. */
  rest: number;
  target: number;
}

/** A storey, or one storey's roofs, as a floor change shows and hides it. */
interface Unit {
  id: string;
  items: number[];
  groups: THREE.Group[];
  /** The height (scene m) the section plane must clear to show it. */
  top: number;
}

/** A floor change in flight: every transitioning storey and the plane easing to its new level. */
interface Motion {
  model: FragmentsModel;
  entries: Map<string, StoreyMotionEntry>;
  target: Set<string>;
  plane: number;
  targetPlane: number;
  running: boolean;
  waiters: (() => void)[];
}

export function createStoreyMotion(ctx: SceneContext): StoreyMotion {
  /**
   * The section plane a floor change sweeps: it clips everything above its height. The renderer
   * holds this one array by reference, so moving the plane is picked up in place.
   */
  const sweepPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), SWEEP_CLEAR);
  const sweepPlanes: THREE.Plane[] = [sweepPlane];
  ctx.renderer.three.clippingPlanes = sweepPlanes;
  window.__elmsteadSectionPlane = () => sweepPlane.constant;

  /**
   * Each storey's items, read once per loaded model so a sweep need not walk the model again, its
   * roof planes' and roof windows' items apart (a storey's roofs are drawn by their own rule, see
   * `drawnRoofs`), and its furnishings' items apart, which the **Furniture** switch hides.
   */
  const itemCaches = new Map<string, ItemCache>();
  type ItemCache = {
    modelId: string;
    byStorey: Map<string, number[]>;
    roofsByStorey: Map<string, number[]>;
    furnishings: Set<number>;
    /** The IFC's ground element, which no storey owns and the **Ground** switch hides. */
    ground: Set<number>;
    /**
     * The ground the context models' holes cut out, by the context group each piece is for (null: the one piece of a
     * model with one group or none): a piece is shown only while its group is off, to fill the holes.
     */
    infill: Map<string | null, Set<number>>;
  };

  /** The storeys last fully shown; null until the first model's storeys have been applied. */
  let settledStoreys: Set<string> | null = null;

  let motion: Motion | null = null;
  /** Retargets run in order, so two quick choices cannot both create the same storey's entry. */
  let chain: Promise<void> = Promise.resolve();

  /**
   * Make a storey's overlay layers fadeable, remembering their resting states. The constraint spans
   * share one material across storeys, so they are left alone and pop with their storey instead.
   */
  function beginLayerFade(groups: THREE.Group[]): StoreyLayerFade {
    const seen = new Set<THREE.Material>();
    const materials: StoreyLayerFade["materials"] = [];
    for (const group of groups) {
      group.traverse((object) => {
        const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (!material) return;
        for (const m of Array.isArray(material) ? material : [material]) {
          if (m === ctx.constraintLineMaterial() || seen.has(m)) continue;
          seen.add(m);
          materials.push({ material: m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });
          if (!m.transparent) {
            m.transparent = true;
            m.needsUpdate = true;
          }
          if (m.depthWrite) {
            m.depthWrite = false;
            m.needsUpdate = true;
          }
        }
      });
    }
    return { materials };
  }

  function applyLayerFade(layers: StoreyLayerFade, t: number): void {
    for (const { material, opacity } of layers.materials) material.opacity = opacity * t;
  }

  function endLayerFade(layers: StoreyLayerFade): void {
    for (const { material, opacity, transparent, depthWrite } of layers.materials) {
      material.opacity = opacity;
      material.transparent = transparent;
      material.depthWrite = depthWrite;
      material.needsUpdate = true;
    }
  }

  /**
   * What a floor change shows and hides: each storey, and each storey's roofs apart from it, keyed
   * `roof:<storey>`, because a roof's visibility can change while its storey stays shown (an
   * outrigger's roof appearing as the floor above is chosen). Each unit has its items, its overlay
   * groups and the height the section plane must clear to show it.
   */
  async function unitsOf(model: FragmentsModel): Promise<Unit[]> {
    const { byStorey, roofsByStorey, furnishings } = await itemsOf(model);
    // With furniture hidden, a storey's furnishings are not in its items, so no floor change can
    // show them; `apply` hides them apart below.
    const furniture = ctx.viewState().furniture;
    return sweepUnits(ctx.modelJson()!).map((u) => ({
      id: u.id,
      items: u.roof
        ? (roofsByStorey.get(u.storey) ?? [])
        : (byStorey.get(u.storey) ?? []).filter((id) => furniture || !furnishings.has(id)),
      groups: u.roof ? [] : (ctx.storeyLayers().get(u.storey) ?? []),
      top: u.top,
    }));
  }

  /**
   * Keep the sun's shadow-only casters in step with the settled selection: a hidden unit is still
   * in the building, so its silhouette stays in the shadow map while it is not drawn.
   */
  async function updateSunShadows(model: FragmentsModel): Promise<void> {
    const target = settledStoreys;
    if (!target || !ctx.modelJson()) return;
    // Every layer of a stack hides its own storeys, and each hidden one keeps its shadow.
    for (const m of [model, ...ctx.layerModels()]) {
      const units = await unitsOf(m);
      await ctx.updateStoreyShadows(
        m,
        units.filter((u) => !target.has(u.id) && u.items.length > 0).map((u) => ({ id: u.id, items: u.items })),
      );
    }
  }

  /** The ground's visibility: the switch decides, and each piece of its infill shows only while its context group is off. */
  async function applyGround(model: FragmentsModel) {
    const { ground, infill } = await itemsOf(model);
    const view = ctx.viewState();
    if (ground.size) await model.setVisible([...ground], view.ground);
    for (const [group, items] of infill) {
      // The plain piece fills the holes of every group, so it shows only while none is drawn.
      const filled = group === null ? !view.context : !groupDrawn(view, group);
      if (items.size) await model.setVisible([...items], view.ground && filled);
    }
  }

  /** The infill items of a model by the group each piece is for: one entry for each piece the IFC has. */
  function infillByGroup(keyed: readonly (readonly [number, string | undefined])[]) {
    const infill = new Map<string | null, Set<number>>();
    for (const [localId, key] of keyed) {
      if (key === undefined || !isGroundInfillId(key)) continue;
      const group = groundInfillGroup(key);
      infill.set(group, (infill.get(group) ?? new Set<number>()).add(localId));
    }
    return infill;
  }

  async function itemsOf(model: FragmentsModel) {
    const cached = itemCaches.get(model.modelId);
    if (cached) return cached;
    const json = ctx.modelJson();
    if (!json)
      return {
        byStorey: new Map<string, number[]>(),
        roofsByStorey: new Map<string, number[]>(),
        furnishings: new Set<number>(),
        ground: new Set<number>(),
        infill: new Map<string | null, Set<number>>(),
      };
    // Fragments' spatial tree does not surface every storey, so map items by their Tag (elements) or
    // Name (spaces, whose Tag the writer leaves empty) instead of walking it.
    const dormerIds = new Set(json.storeys.flatMap((s) => (s.dormers ?? []).map((d) => d.id)));
    // A dormer's roof slab is the one part that belongs to the roof unit; its walls and window are
    // storey elements, so they stay with the storey.
    const roofItemIds = new Set<number>();
    // What a stack of revisions draws from another model is never the sweep's to show.
    const elsewhere = ctx.layerHidden(model);
    const keyed = [...(await model.getItems())]
      .filter(([localId]) => !elsewhere.has(localId))
      .map(([localId, item]) => {
        // A wall's covering has a Tag of its own and goes with its wall's storey.
        const tag = ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string | undefined);
        if (tag && dormerIds.has(tag) && item.data.Name?.value?.endsWith(" roof")) roofItemIds.add(localId);
        return [localId, tag] as const;
      });
    // Every other roof part follows its roof; a dormer id itself is split by the item above.
    const roofParts = new Set([...roofPartIds(json)].filter((id) => !dormerIds.has(id)));
    const items: ItemCache = {
      modelId: model.modelId,
      ...assignItems(keyed, ctx.storeyIndex(json), roofParts, furnishingIds(json), roofItemIds),
      ground: new Set(keyed.filter(([, key]) => key === GROUND_ELEMENT_ID).map(([localId]) => localId)),
      infill: infillByGroup(keyed),
    };
    itemCaches.set(model.modelId, items);
    return items;
  }

  /**
   * The storey selection for the models beneath a stack's last revision, which show their own items: at
   * once, without the sweep's fade (the section plane still cuts them as it cuts the shown model).
   */
  async function applyLayers(target: ReadonlySet<string>): Promise<void> {
    for (const layer of ctx.layerModels()) {
      for (const unit of await unitsOf(layer))
        if (unit.items.length) await layer.setVisible(unit.items, target.has(unit.id));
      if (!ctx.viewState().furniture) {
        const { furnishings } = await itemsOf(layer);
        if (furnishings.size) await layer.setVisible([...furnishings], false);
      }
    }
  }

  /** Finish a floor change at once: every transitioning storey at its target, the plane at the target's top. */
  async function finishNow(): Promise<void> {
    const current = motion;
    if (!current) return;
    motion = null;
    for (const entry of current.entries.values()) {
      if (entry.target > 0) {
        if (entry.items.length) {
          if (entry.rest === 1) await current.model.resetOpacity(entry.items);
          else await current.model.setOpacity(entry.items, entry.rest);
        }
        if (entry.layers) endLayerFade(entry.layers);
      } else {
        if (entry.items.length) {
          await current.model.setVisible(entry.items, false);
          await current.model.resetOpacity(entry.items);
        }
        if (entry.layers) endLayerFade(entry.layers);
        for (const group of entry.groups) group.visible = false;
      }
    }
    await ctx.fragments.core.update(true);
    sweepPlane.constant = current.targetPlane;
    settledStoreys = new Set(current.target);
    await updateSunShadows(current.model);
    ctx.updateAnnotationVisibility();
    await ctx.fragments.core.update(true);
    for (const resolve of current.waiters.splice(0)) resolve();
  }

  /** Finish any floor change at once, queued behind a retarget already in flight. */
  function finish(): Promise<void> {
    chain = chain.then(finishNow);
    return chain;
  }

  /** Resolves once the running floor change has settled, even if another target arrives first. */
  function motionSettled(): Promise<void> {
    const current = motion;
    if (!current) return Promise.resolve();
    return new Promise((resolve) => current.waiters.push(resolve));
  }

  /**
   * The opacity a shown storey rests at. Transparency fades every element, so entering and leaving
   * storeys sweep between 0 and that opacity rather than 0 and 1.
   */
  function storeyRestOpacity(): number {
    return ctx.viewState().xray ? FADE : 1;
  }

  /** Hide and restore each storey the motion has finished with; park the plane when none is left. */
  async function settle(current: Motion): Promise<void> {
    if (motion !== current) return;
    for (const [id, entry] of [...current.entries]) {
      if (entry.target === 0 && entry.opacity === 0) {
        if (entry.items.length) {
          await current.model.setVisible(entry.items, false);
          await current.model.resetOpacity(entry.items);
        }
        if (entry.layers) endLayerFade(entry.layers);
        for (const group of entry.groups) group.visible = false;
        current.entries.delete(id);
      } else if (entry.target > 0 && entry.opacity === entry.target) {
        if (entry.items.length) {
          if (entry.rest === 1) await current.model.resetOpacity(entry.items);
          else await current.model.setOpacity(entry.items, entry.rest);
        }
        if (entry.layers) endLayerFade(entry.layers);
        entry.layers = null;
        current.entries.delete(id);
      }
    }
    if (motion !== current) return;
    if (current.entries.size > 0) {
      start(current);
      return;
    }
    // Flush at the clipped state before resting the plane at the target's top, so the last frame
    // cannot show stale geometry.
    await ctx.fragments.core.update(true);
    sweepPlane.constant = current.targetPlane;
    settledStoreys = new Set(current.target);
    await updateSunShadows(current.model);
    ctx.updateAnnotationVisibility();
    motion = null;
    await ctx.fragments.core.update(true);
    for (const resolve of current.waiters.splice(0)) resolve();
  }

  /** Ease every transitioning storey and the plane toward its target; settle when all arrive. */
  function start(current: Motion): void {
    if (current.running) return;
    current.running = true;
    let last = performance.now();
    const tick = (now: number) => {
      if (motion !== current) return;
      const k = easeFactor(now - last, STOREY_TAU_MS);
      last = now;
      current.plane = easeToward(current.plane, current.targetPlane, k, 0.0005);
      sweepPlane.constant = current.plane;
      let moving = current.plane !== current.targetPlane;
      for (const entry of current.entries.values()) {
        entry.opacity = easeToward(entry.opacity, entry.target, k, 0.01);
        if (entry.layers) applyLayerFade(entry.layers, entry.opacity / entry.rest);
        if (entry.items.length) void current.model.setOpacity(entry.items, entry.opacity);
        if (entry.opacity !== entry.target) moving = true;
      }
      ctx.fragments.core.update();
      if (moving) {
        requestAnimationFrame(tick);
        return;
      }
      current.running = false;
      chain = chain.then(() => settle(current));
    };
    requestAnimationFrame(tick);
  }

  /** Point the running floor change at `target`, creating or flipping storeys and roofs as needed. */
  function retarget(model: FragmentsModel, target: Set<string>): Promise<void> {
    chain = chain.then(async () => {
      const units = await unitsOf(model);
      const highest = (ids: Set<string>) => sweepHeight(units, ids, SWEEP_MARGIN);
      const rest = storeyRestOpacity();
      if (!motion || motion.model !== model) {
        await finishNow();
        const shown = settledStoreys ?? new Set(units.map((u) => u.id));
        const plane = highest(shown);
        sweepPlane.constant = plane;
        motion = {
          model,
          entries: new Map(),
          target,
          plane,
          targetPlane: highest(target),
          running: false,
          waiters: [],
        };
        if (!ctx.signal.aborted) window.__elmsteadStoreySweeps = (window.__elmsteadStoreySweeps ?? 0) + 1;
      } else {
        motion.target = target;
        motion.targetPlane = highest(target);
      }
      const current = motion;
      const shown = settledStoreys ?? new Set(units.map((u) => u.id));
      const unitsById = new Map(units.map((u) => [u.id, u]));
      const plan = planTransitions(
        units.map((u) => u.id),
        new Set(current.entries.keys()),
        shown,
        target,
      );
      for (const { id, inTarget, moving } of plan) {
        const unit = unitsById.get(id)!;
        if (moving) {
          const entry = current.entries.get(id)!;
          entry.target = inTarget ? entry.rest : 0;
          if (!inTarget && !entry.layers) entry.layers = beginLayerFade(entry.groups);
          continue;
        }
        const { groups, items } = unit;
        const layers = beginLayerFade(groups);
        if (inTarget) {
          applyLayerFade(layers, 0);
          for (const group of groups) group.visible = true;
          if (items.length) {
            // Fade it while still hidden, so showing it cannot flash at full opacity first.
            await model.setOpacity(items, 0);
            await model.setVisible(items, true);
          }
          current.entries.set(id, { id, items, groups, layers, opacity: 0, rest, target: rest });
        } else {
          applyLayerFade(layers, 1);
          current.entries.set(id, { id, items, groups, layers, opacity: rest, rest, target: 0 });
        }
      }
      ctx.updateAnnotationVisibility();
      start(current);
    });
    return chain;
  }

  /**
   * Show exactly the selected storeys through fragments: each item is visible when the storey its Tag
   * — or its Name, for spaces — belongs to is. Items that name no model element are left alone; they
   * carry no geometry. Storey layers follow the same selection, so labels, floors and constraints
   * travel with their storey; with furniture hidden, the furnishings stay hidden whichever storey is
   * shown. A floor choice sweeps a section plane between the two floor levels,
   * fading the storeys at Transparency's opacity when it is on; snapshots, Diff and reduced motion
   * apply the choice at once, as does a model's first application.
   */
  async function apply(model: FragmentsModel, animate = false) {
    const json = ctx.modelJson();
    if (!json) return;
    const target = targetUnits(json, ctx.isShown, ctx.viewState().roof);
    await applyLayers(target);
    const sweepNow = shouldSweep({
      animate,
      snapshot: ctx.snapshot,
      diff: ctx.viewState().diff,
      reducedMotion: ctx.prefersReducedMotion(),
    });
    if (!sweepNow) {
      await finish();
      const units = await unitsOf(model);
      for (const unit of units) if (unit.items.length) await model.setVisible(unit.items, target.has(unit.id));
      // Hidden furniture is left out of the units above, so it would keep its last visibility; hide
      // it outright, whatever storey it is on.
      if (!ctx.viewState().furniture) {
        const { furnishings } = await itemsOf(model);
        if (furnishings.size) await model.setVisible([...furnishings], false);
      }
      // The ground belongs to no storey, so a floor change leaves it be; the switch decides.
      await applyGround(model);
      for (const [id, groups] of ctx.storeyLayers()) for (const g of groups) g.visible = ctx.isShown(id);
      // Only the topmost shown storey keeps its annotations: a lower floor's plan lies under the
      // floor above it, and a wall raised to carry a roof can lift that plan clear of it.
      ctx.updateAnnotationVisibility();
      await ctx.setDressingStoreyVisibility();
      // Rest the section plane at the top of the shown units, so an element that runs past them (a
      // downpipe) is cut at that floor; with nothing shown, leave the plane clear of everything.
      sweepPlane.constant = units.some((u) => target.has(u.id))
        ? sweepHeight(units, target, SWEEP_MARGIN)
        : SWEEP_CLEAR;
      settledStoreys = target;
      await updateSunShadows(model);
      ctx.publishChanges();
      return;
    }
    if (!motion && settledStoreys && sameSet(target, settledStoreys)) {
      ctx.publishChanges();
      return;
    }
    await retarget(model, target);
    ctx.publishChanges();
    await motionSettled();
  }

  // A hidden tab pauses animation frames, which would strand a running sweep until the tab returns:
  // finish the floor change at once when the page is hidden.
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) void finish();
    },
    { signal: ctx.signal },
  );

  return {
    apply,
    finish,
    reset: () => {
      settledStoreys = null;
      // Which items a model keeps changes with the stack, so what was read of each is read again.
      itemCaches.clear();
    },
    applyGround,
    infillDrawn: async (model) => {
      const { infill } = await itemsOf(model);
      return Promise.all(
        [...infill].map(async ([group, items]) => ({
          group,
          shown: (await model.getVisible([...items])).some(Boolean),
        })),
      );
    },
    groundDrawn: async (model) => {
      const { ground } = await itemsOf(model);
      return ground.size > 0 && (await model.getVisible([...ground])).some(Boolean);
    },
  };
}
