/**
 * Diff dressing: the highlights, outlines and ghosts a revision shows against its base, and the
 * Transparency fade of the plan drawing. The diff itself is computed by the engine; this module
 * draws it and owns everything it adds to the scene.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import type { DiffStatus } from "../../shared/diff/index.js";
import { DIFF_COLOURS, type StatusById } from "../lib/diff.js";
import { GHOST_COPY, splitName } from "../lib/revisions.js";
import { furnishingIds, unitIndex, unitShown } from "../lib/storeys.js";
import { FADE, type SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";
import { elementLabel, type ElementLabel } from "./element-label.js";
import { ownerOfTag } from "../../shared/geometry/covering.js";
import { drawParts } from "./part-overlay.js";

export interface Dresser {
  /** Reset the shown model and draw the current Diff and Transparency state. */
  dress(model: FragmentsModel, name: string): Promise<void>;
  /**
   * Fade or restore what the last dressing of `model` left uncoloured, and the plan drawing, as
   * Transparency now says, keeping the Diff's highlights, outlines and ghosts. A model not dressed
   * last is dressed in full.
   */
  refade(model: FragmentsModel, name: string): Promise<void>;
  /** Remove every outline, ghost and fade from the last dressing. */
  undress(model: FragmentsModel): Promise<void>;
  /** Remove the dressing, or just the ghost base when no model is shown. */
  clearGhost(model: FragmentsModel | null): Promise<void>;
  fadePlan(on: boolean): void;
  ghostModel(): FragmentsModel | null;
  ghostLabel(localId: number): ElementLabel | undefined;
  /** Show each outline and ghost with its storey, for an instant storey choice. */
  setStoreyVisibility(): Promise<void>;
}

export function createDresser(ctx: SceneContext): Dresser {
  /**
   * The diff outlines, one group per unit so they hide with it: per storey, and per storey's roofs
   * (`roof:<storey>`), which the Roof notch shows apart from their storey.
   */
  const diffOutlines = new Map<string, THREE.Group>();
  /**
   * The clipped copies that draw an element's gained and lost parts, by unit, so they hide with it. Each
   * group is a child of the model that owns it (the shown model, or the base's ghost copy).
   */
  const partGroups = new Map<string, THREE.Group[]>();
  /** The base model drawn as removed-element ghosts, while it is. */
  let ghostModel: FragmentsModel | null = null;
  /** Ghost item ids by unit (storey, or a storey's roofs), so the ghosts hide with it. */
  let ghostItems = new Map<string, number[]>();
  /** Model id per ghost item, for hover. */
  const ghostLabels = new Map<number, ElementLabel>();
  /** The model the last dressing finished on, and what it coloured in each model of the stack. */
  let dressed: { model: FragmentsModel; coloured: Map<FragmentsModel, Set<number>> } | null = null;
  window.__elmsteadOutlines = { added: 0, changed: 0, removed: 0 };
  window.__elmsteadGhosts = [];
  window.__elmsteadParts = { gained: [], lost: [] };

  /**
   * Whether a unit's dressing is drawn: with its storey, or for a storey's roofs by the Roof notch's
   * rule. The rule reads the shown model's storeys, so a removed roof's ghost follows it too.
   */
  const shown = (unit: string): boolean => {
    const json = ctx.modelJson();
    return json ? unitShown(json, unit, ctx.isShown, ctx.viewState().roof) : ctx.isShown(unit);
  };

  const outlineMaterials: Record<DiffStatus, THREE.LineBasicMaterial> = {
    added: new THREE.LineBasicMaterial({ color: DIFF_COLOURS.added.accent }),
    changed: new THREE.LineBasicMaterial({ color: DIFF_COLOURS.changed.accent }),
    removed: new THREE.LineBasicMaterial({ color: DIFF_COLOURS.removed.accent }),
  };

  /** The diff's colours, as three.js hex strings, so Transparency can leave the diff's drawing solid. */
  const DIFF_HEX = new Set(
    Object.values(DIFF_COLOURS).flatMap((c) => [c.fill, c.accent, c.floor].map((h) => h.slice(1).toLowerCase())),
  );

  /** Every outline, ghost and fade from the last dressing removed, and the ghost model out of the scene. */
  async function undress(model: FragmentsModel) {
    dressed = null;
    await model.resetHighlight();
    await model.resetOpacity(undefined);
    for (const g of diffOutlines.values()) {
      g.removeFromParent();
      disposeTree(g, new Set(Object.values(outlineMaterials)));
    }
    diffOutlines.clear();
    for (const groups of partGroups.values())
      for (const g of groups) {
        g.removeFromParent();
        disposeTree(g);
      }
    partGroups.clear();
    window.__elmsteadParts = { gained: [], lost: [] };
    window.__elmsteadOutlines = { added: 0, changed: 0, removed: 0 };
    window.__elmsteadGhosts = [];
    if (ghostModel && ghostModel !== model) ctx.scene.remove(ghostModel.object);
    ghostModel = null;
    ghostItems = new Map();
    ghostLabels.clear();
  }

  /**
   * Outlines round items in a status's accent. Fragments draws every item of one material as one mesh
   * and drops its CPU copy of the geometry once it is on the GPU, so the outlines are built from
   * `getItemsGeometry`, each item's own positions, indices and transform.
   */
  async function outline(model: FragmentsModel, byStorey: Map<string, number[]>, status: DiffStatus) {
    for (const [storey, ids] of byStorey) {
      if (!ids.length) continue;
      let group = diffOutlines.get(storey);
      if (!group) {
        group = new THREE.Group();
        group.visible = shown(storey);
        diffOutlines.set(storey, group);
      }
      for (const meshes of await model.getItemsGeometry(ids)) {
        for (const m of meshes) {
          if (!m.positions || !m.indices) continue;
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(m.positions), 3));
          g.setIndex(new THREE.BufferAttribute(m.indices, 1));
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), outlineMaterials[status]);
          g.dispose();
          edges.applyMatrix4(m.transform);
          group.add(edges);
          window.__elmsteadOutlines![status]++;
        }
      }
      model.object.add(group);
    }
  }

  /**
   * The elements whose gained and lost parts are drawn instead of the whole element: the changed ones
   * with a part, on the shown model alone. A stack keeps whole-element colouring.
   */
  function partKeys(): Set<string> {
    const diff = ctx.shownDiff();
    if (!diff || ctx.layerModels().length) return new Set();
    return new Set(Object.keys(diff.parts).filter((id) => diff.status.get(id) === "changed"));
  }

  /** The Fragments items of the elements `keys` in a model, by element id (a wall's covering is the wall). */
  async function itemsOf(model: FragmentsModel, keys: ReadonlySet<string>): Promise<Map<string, number[]>> {
    const out = new Map<string, number[]>();
    for (const [localId, item] of await model.getItems()) {
      const key = ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string | undefined);
      if (key && keys.has(key)) out.set(key, [...(out.get(key) ?? []), localId]);
    }
    return out;
  }

  /** Draw each element's region of one kind, clipped from `model`, with its unit's visibility. */
  async function dressParts(
    model: FragmentsModel,
    items: Map<string, number[]>,
    which: "gained" | "lost",
    unitOf: (id: string) => string | undefined,
  ) {
    const diff = ctx.shownDiff();
    if (!diff) return;
    for (const [key, ids] of items) {
      const regions = diff.parts[key]?.[which] ?? [];
      const unit = unitOf(key);
      if (!regions.length || !unit) continue;
      const { group } = await drawParts(model, ids, regions, which === "gained" ? "changed" : "removed", model.object);
      group.visible = shown(unit);
      partGroups.set(unit, [...(partGroups.get(unit) ?? []), group]);
      window.__elmsteadParts![which] = [...window.__elmsteadParts![which], key].sort();
    }
  }

  /**
   * Fragments items by status and storey, from their Tag (Name for spaces), for the ids in `status`.
   * An id in `skip` takes no part in the dressing: it is left with the plain items, which the ghost
   * model hides, so a hidden furnishing shows neither a highlight, an outline nor a ghost.
   */
  async function itemsByStatus(
    model: FragmentsModel,
    status: StatusById,
    storeyOf: (id: string) => string | undefined,
    skip?: ReadonlySet<string>,
    /** Items to leave out altogether: what a stack draws from another model. */
    elsewhere?: ReadonlySet<number>,
  ) {
    const out: Record<DiffStatus, Map<string, number[]>> = { added: new Map(), changed: new Map(), removed: new Map() };
    const plain: number[] = [];
    for (const [localId, item] of await model.getItems()) {
      if (elsewhere?.has(localId)) continue;
      // A wall's covering is the wall for Diff: it is highlighted, ghosted and shown with it.
      const key = ownerOfTag((item.data.Tag?.value ?? item.data.Name?.value) as string | undefined);
      if (!key) continue;
      const s = status.get(key);
      const storey = storeyOf(key);
      if (skip?.has(key) || !s || !storey) {
        plain.push(localId);
        continue;
      }
      out[s].set(storey, [...(out[s].get(storey) ?? []), localId]);
    }
    return { byStatus: out, plain };
  }

  /** The removed elements, drawn from the base model in the removed fill, see-through and outlined. */
  async function dressGhosts(model: FragmentsModel) {
    const diff = ctx.shownDiff();
    if (!diff) return;
    const removed = new Map([...diff.status].filter(([, s]) => s === "removed"));
    // A lost part is a removed ghost, so it follows the removed category.
    const lost = diff.removedShown ? partKeys() : new Set<string>();
    for (const id of [...lost]) if (!diff.parts[id]?.lost.length) lost.delete(id);
    if (!removed.size && !lost.size) return;
    const group = splitName(diff.baseName).model;
    let ghost = await ctx.loadResident(diff.baseName, group);
    // Existing is one of a stack's layers, drawn for what it still owns: the ghosts of what the stack
    // removed come from a second copy of it, drawn whole.
    if (ghost && ctx.layerModels().includes(ghost))
      ghost = await ctx.loadResident(diff.baseName, group, `${diff.baseName}${GHOST_COPY}`);
    if (!ghost) {
      ctx.setNote("diff", ` · removed elements need ${diff.baseName} built`);
      return;
    }
    if (ghost === model) return;
    await ghost.resetHighlight();
    await ghost.resetOpacity(undefined);
    const there = unitIndex(diff.base, ctx.storeyIndex(diff.base));
    const skipped = ctx.viewState().furniture ? undefined : furnishingIds(diff.base);
    const { byStatus, plain } = await itemsByStatus(ghost, removed, (id) => there.get(id), skipped);
    if (plain.length) await ghost.setVisible(plain, false);
    ghostItems = byStatus.removed;
    const ids = [...ghostItems.values()].flat();
    for (const [unit, unitIds] of ghostItems) await ghost.setVisible(unitIds, shown(unit));
    if (ids.length)
      await ghost.highlight(ids, {
        color: new THREE.Color(DIFF_COLOURS.removed.fill),
        renderedFaces: 1,
        opacity: 0.5,
        transparent: true,
        customId: "diff-removed",
      });
    for (const [localId, item] of await ghost.getItems()) {
      const label = elementLabel(item.data);
      if (label && ids.includes(localId)) ghostLabels.set(localId, label);
    }
    window.__elmsteadGhosts = [...new Set([...ghostLabels.values()].map((l) => l.id))].sort();
    ctx.scene.add(ghost.object);
    ghostModel = ghost;
    await outline(ghost, ghostItems, "removed");
    if (lost.size) await dressParts(ghost, await itemsOf(ghost, lost), "lost", (id) => there.get(id));
  }

  /**
   * Transparency on the plan drawing: every plan-style layer's materials faded, or back as they were.
   * The diff's own colours stay solid, as the changes do in 3D.
   */
  function fadePlan(on: boolean) {
    ctx.planLayers().traverse((o) => {
      const material = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        const colour = (m as THREE.MeshBasicMaterial).color;
        if (colour && DIFF_HEX.has(colour.getHexString())) continue;
        const was = (m.userData.unfaded ??= { opacity: m.opacity, transparent: m.transparent }) as {
          opacity: number;
          transparent: boolean;
        };
        m.opacity = on ? was.opacity * FADE : was.opacity;
        m.transparent = on || was.transparent;
        m.needsUpdate = true;
      }
    });
  }

  /**
   * The shown model drawn as Diff and Transparency now require: reset first, so a kept revision never
   * keeps an earlier session's colours; then the diff's highlights, outlines and ghosts; then
   * Transparency, on the IFC and on the plan drawing.
   */
  async function dress(model: FragmentsModel, name: string) {
    await undress(model);
    // The models beneath a stack's last revision start clean too, before anything is coloured: resetting
    // their opacity afterwards would take the fill out of the highlights they were just given.
    for (const layer of ctx.layerModels()) {
      await layer.resetHighlight();
      await layer.resetOpacity(undefined);
    }
    const isRevision = splitName(name).revision !== null;
    const view = ctx.viewState();
    ctx.store.set({ diffAvailable: isRevision, diff: view.diff && isRevision, xray: view.xray });
    /** What each model of the stack has coloured, so Transparency leaves it solid. */
    const coloured = new Map<FragmentsModel, Set<number>>();
    const diff = ctx.shownDiff();
    const json = ctx.modelJson();
    if (diff && json) {
      const here = unitIndex(json, ctx.storeyIndex(json));
      const skipped = view.furniture ? undefined : furnishingIds(json);
      // A stack's changes are drawn by the model that owns each element, so every model is dressed.
      for (const target of [model, ...ctx.layerModels()]) {
        const mine = new Set<number>();
        coloured.set(target, mine);
        const { byStatus } = await itemsByStatus(
          target,
          diff.status,
          (id) => here.get(id),
          skipped,
          ctx.layerHidden(target),
        );
        // An element with parts stays plain: its gained part is drawn over it below, its lost part from the base.
        const wholes = target === model ? partKeys() : new Set<string>();
        const parted = wholes.size ? await itemsOf(target, wholes) : new Map<string, number[]>();
        const partedIds = new Set([...parted.values()].flat());
        if (partedIds.size)
          for (const [storey, ids] of byStatus.changed)
            byStatus.changed.set(
              storey,
              ids.filter((i) => !partedIds.has(i)),
            );
        // Glazing keeps its transparency: windows are highlighted apart, see-through.
        const windows = new Set<number>();
        for (const [localId, item] of await target.getItems())
          if (String((item as { category?: string }).category) === "IFCWINDOW") windows.add(localId);
        for (const status of ["added", "changed"] as const) {
          const ids = [...byStatus[status].values()].flat();
          if (!ids.length) continue;
          const solid = ids.filter((id) => !windows.has(id));
          const glazed = ids.filter((id) => windows.has(id));
          if (solid.length)
            await target.highlight(solid, {
              color: new THREE.Color(DIFF_COLOURS[status].fill),
              renderedFaces: 1,
              opacity: 1,
              transparent: false,
              customId: `diff-${status}`,
            });
          if (glazed.length)
            await target.highlight(glazed, {
              color: new THREE.Color(DIFF_COLOURS[status].fill),
              renderedFaces: 1,
              opacity: 0.5,
              transparent: true,
              customId: `diff-${status}-glazing`,
            });
          for (const id of ids) mine.add(id);
          await outline(target, byStatus[status], status);
        }
        if (parted.size) await dressParts(target, parted, "gained", (id) => here.get(id));
      }
      await dressGhosts(model);
    }
    await fade(model, coloured, view.xray ? "fade" : "leave");
    dressed = { model, coloured };
  }

  /**
   * Transparency on what the dressing left uncoloured: the shown model's items and those of the models
   * beneath a stack faded (`fade`), or given back their own opacity (`reset`), and the plan drawing with
   * them. Only the uncoloured items are touched: resetting a highlighted item's opacity takes the fill out
   * of its highlight. A fresh dressing has reset every item already, so with Transparency off it asks to
   * `leave` them.
   */
  async function fade(
    model: FragmentsModel,
    coloured: ReadonlyMap<FragmentsModel, Set<number>>,
    items: "fade" | "reset" | "leave",
  ) {
    if (items !== "leave") {
      for (const target of [model, ...ctx.layerModels()]) {
        const plain = [...(await target.getItems()).keys()].filter((id) => !coloured.get(target)?.has(id));
        if (!plain.length) continue;
        if (items === "fade") await target.setOpacity(plain, FADE);
        else await target.resetOpacity(plain);
      }
    }
    fadePlan(items === "fade");
    await ctx.fragments.core.update(true);
  }

  async function refade(model: FragmentsModel, name: string) {
    if (dressed?.model !== model) return dress(model, name);
    const { xray } = ctx.viewState();
    ctx.store.set({ xray });
    await fade(model, dressed.coloured, xray ? "fade" : "reset");
  }

  async function clearGhost(model: FragmentsModel | null) {
    if (model) {
      await undress(model);
      return;
    }
    if (ghostModel) ghostModel.object.removeFromParent();
    ghostModel = null;
    ghostItems = new Map();
    ghostLabels.clear();
  }

  async function setStoreyVisibility() {
    for (const [unit, group] of diffOutlines) group.visible = shown(unit);
    for (const [unit, groups] of partGroups) for (const g of groups) g.visible = shown(unit);
    const ghost = ghostModel;
    if (ghost) for (const [unit, ids] of ghostItems) await ghost.setVisible(ids, shown(unit));
  }

  return {
    dress,
    refade,
    undress,
    clearGhost,
    fadePlan,
    ghostModel: () => ghostModel,
    ghostLabel: (localId) => ghostLabels.get(localId),
    setStoreyVisibility,
  };
}
