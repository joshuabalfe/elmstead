/**
 * The storey section sweep: a floor choice eases a clipping plane between the two floor levels,
 * fading storeys in and out around it, and retargets while the user keeps stepping. It owns the
 * plane, the per-storey entries and the retarget chain; the engine owns the storey selection and
 * the layers drawn for each storey.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import type { Storey } from "../../shared/schema/schema.js";
import {
  drawnRoofs,
  furnishingIds,
  roofPartIds,
  roofTop,
  roofUnit,
  storeysLowestFirst,
  storeyTop,
} from "../lib/storeys.js";
import { FADE, type SceneContext } from "./context.js";
import { LABEL_LIFT } from "./lifts.js";

export interface StoreyMotion {
  /** Apply the storey selection: instantly by default, or with the section sweep when `animate`. */
  apply(model: FragmentsModel, animate?: boolean): Promise<void>;
  /** Finish any floor change at once, queued behind a retarget already in flight. */
  finish(): Promise<void>;
  /** Forget the storeys last fully shown, at the start of a load. */
  reset(): void;
}

/** How long a floor change takes to ease to its new floor level, in milliseconds. */
const STOREY_EASE_MS = 60;
/** Exponential time constant: about 95% of a floor change is done after STOREY_EASE_MS. */
const STOREY_TAU_MS = STOREY_EASE_MS / 3;

/**
 * A height clear of every model, where the sweep plane rests between floor changes. The plane stays
 * in the renderer at all times, so materials compile with clipping once rather than on a first
 * sweep; between sweeps it clips nothing.
 */
const SWEEP_PARKED = 1_000_000;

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
  const sweepPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), SWEEP_PARKED);
  const sweepPlanes: THREE.Plane[] = [sweepPlane];
  ctx.renderer.three.clippingPlanes = sweepPlanes;

  /**
   * Each storey's items, read once per loaded model so a sweep need not walk the model again, its
   * roof planes' and roof windows' items apart (a storey's roofs are drawn by their own rule, see
   * `drawnRoofs`), and its furnishings' items apart, which the **Show Furniture** switch hides.
   */
  let itemCache: {
    modelId: string;
    byStorey: Map<string, number[]>;
    roofsByStorey: Map<string, number[]>;
    furnishings: Set<number>;
  } | null = null;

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
  async function unitsOf(model: FragmentsModel, ordered: Storey[]): Promise<Unit[]> {
    const { byStorey, roofsByStorey, furnishings } = await itemsOf(model);
    const byId = new Map(ordered.map((s) => [s.id, s]));
    // With furniture hidden, a storey's furnishings are not in its items, so no floor change can
    // show them; `apply` hides them apart below.
    const furniture = ctx.viewState().furniture;
    return [
      ...ordered.map((s) => ({
        id: s.id,
        items: (byStorey.get(s.id) ?? []).filter((id) => furniture || !furnishings.has(id)),
        groups: ctx.storeyLayers().get(s.id) ?? [],
        top: storeyTop(s, byId),
      })),
      ...ordered
        .filter((s) => (s.roofs ?? []).length)
        .map((s) => ({ id: roofUnit(s.id), items: roofsByStorey.get(s.id) ?? [], groups: [], top: roofTop(s) })),
    ];
  }

  /** The units the selection shows: the shown storeys and the roofs drawn with them. */
  function targetOf(ordered: Storey[]): Set<string> {
    const json = ctx.modelJson()!;
    return new Set([
      ...ordered.filter((s) => ctx.isShown(s.id)).map((s) => s.id),
      ...[...drawnRoofs(json, ctx.isShown, ctx.viewState().roof)].map(roofUnit),
    ]);
  }

  async function itemsOf(model: FragmentsModel) {
    if (itemCache?.modelId === model.modelId) return itemCache;
    const byStorey = new Map<string, number[]>();
    const roofsByStorey = new Map<string, number[]>();
    const furnishings = new Set<number>();
    const json = ctx.modelJson();
    if (!json) return { byStorey, roofsByStorey, furnishings };
    const owner = ctx.storeyIndex(json);
    const parts = roofPartIds(json);
    const furnitureIds = furnishingIds(json);
    // Fragments' spatial tree does not surface every storey, so map items by their Tag (elements) or
    // Name (spaces, whose Tag the writer leaves empty) instead of walking it.
    for (const [localId, item] of await model.getItems()) {
      const key = (item.data.Tag?.value ?? item.data.Name?.value) as string | undefined;
      if (key && furnitureIds.has(key)) furnishings.add(localId);
      const storey = key ? owner.get(key) : undefined;
      if (!storey) continue;
      const into = parts.has(key!) ? roofsByStorey : byStorey;
      into.set(storey, [...(into.get(storey) ?? []), localId]);
    }
    itemCache = { modelId: model.modelId, byStorey, roofsByStorey, furnishings };
    return itemCache;
  }

  /** Finish a floor change at once: every transitioning storey at its target, the plane parked. */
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
    sweepPlane.constant = SWEEP_PARKED;
    settledStoreys = new Set(current.target);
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
    // Flush at the clipped state before parking, so the last frame cannot show stale geometry.
    await ctx.fragments.core.update(true);
    sweepPlane.constant = SWEEP_PARKED;
    settledStoreys = new Set(current.target);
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
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      const k = 1 - Math.exp(-dt / STOREY_TAU_MS);
      current.plane += (current.targetPlane - current.plane) * k;
      if (Math.abs(current.targetPlane - current.plane) < 0.0005) current.plane = current.targetPlane;
      sweepPlane.constant = current.plane;
      let moving = current.plane !== current.targetPlane;
      for (const entry of current.entries.values()) {
        entry.opacity += (entry.target - entry.opacity) * k;
        if (Math.abs(entry.target - entry.opacity) < 0.01) entry.opacity = entry.target;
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
  function retarget(model: FragmentsModel, ordered: Storey[], target: Set<string>): Promise<void> {
    chain = chain.then(async () => {
      const units = await unitsOf(model, ordered);
      const highest = (ids: Set<string>) => Math.max(0, ...units.filter((u) => ids.has(u.id)).map((u) => u.top));
      const rest = storeyRestOpacity();
      if (!motion || motion.model !== model) {
        await finishNow();
        const shown = settledStoreys ?? new Set(units.map((u) => u.id));
        const plane = highest(shown) + SWEEP_MARGIN;
        sweepPlane.constant = plane;
        motion = {
          model,
          entries: new Map(),
          target,
          plane,
          targetPlane: highest(target) + SWEEP_MARGIN,
          running: false,
          waiters: [],
        };
        window.__elmsteadStoreySweeps = (window.__elmsteadStoreySweeps ?? 0) + 1;
      } else {
        motion.target = target;
        motion.targetPlane = highest(target) + SWEEP_MARGIN;
      }
      const current = motion;
      const shown = settledStoreys ?? new Set(units.map((u) => u.id));
      for (const unit of units) {
        const entry = current.entries.get(unit.id);
        const inTarget = target.has(unit.id);
        if (entry) {
          entry.target = inTarget ? entry.rest : 0;
          if (!inTarget && !entry.layers) entry.layers = beginLayerFade(entry.groups);
          continue;
        }
        const wasShown = shown.has(unit.id);
        if (inTarget === wasShown) continue;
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
          current.entries.set(unit.id, { id: unit.id, items, groups, layers, opacity: 0, rest, target: rest });
        } else {
          applyLayerFade(layers, 1);
          current.entries.set(unit.id, { id: unit.id, items, groups, layers, opacity: rest, rest, target: 0 });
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
    const ordered = storeysLowestFirst(json);
    const target = targetOf(ordered);
    const sweepNow = animate && !ctx.snapshot && !ctx.viewState().diff && !ctx.prefersReducedMotion();
    if (!sweepNow) {
      await finish();
      for (const unit of await unitsOf(model, ordered))
        if (unit.items.length) await model.setVisible(unit.items, target.has(unit.id));
      // Hidden furniture is left out of the units above, so it would keep its last visibility; hide
      // it outright, whatever storey it is on.
      if (!ctx.viewState().furniture) {
        const { furnishings } = await itemsOf(model);
        if (furnishings.size) await model.setVisible([...furnishings], false);
      }
      for (const [id, groups] of ctx.storeyLayers()) for (const g of groups) g.visible = ctx.isShown(id);
      // Only the topmost shown storey keeps its annotations: a lower floor's plan lies under the
      // floor above it, and a wall raised to carry a roof can lift that plan clear of it.
      ctx.updateAnnotationVisibility();
      await ctx.setDressingStoreyVisibility();
      settledStoreys = target;
      ctx.publishChanges();
      return;
    }
    if (
      !motion &&
      settledStoreys &&
      target.size === settledStoreys.size &&
      [...target].every((id) => settledStoreys!.has(id))
    ) {
      ctx.publishChanges();
      return;
    }
    await retarget(model, ordered, target);
    ctx.publishChanges();
    await motionSettled();
  }

  return {
    apply,
    finish,
    reset: () => {
      settledStoreys = null;
    },
  };
}
