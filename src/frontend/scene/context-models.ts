/**
 * Context models in the viewer (openspec change elm-79-add-context-models): the models a model refers
 * to, loaded beside it and drawn as pale grey, opaque, lit massing.
 *
 * Each is a model of its own, so it is loaded as Diff loads its ghost of the base: through the engine's
 * resident models, under the shown model's group (`contextCopy`), so it stays loaded and greyed while
 * that group is shown and a revision step only places it again. The reference then places it: its plan
 * origin stands at `at`, turned by `rotation`, with its datum `elevation` above the shown model's. Its
 * ground is left out (the shown model's has holes for it), and one grey is put over every item with
 * `highlight`, so steps and railings read as shapes without showing every wall layer.
 *
 * It belongs to no storey and takes no part in framing, the storey selector, Diff or Transparency: the
 * viewer reads the shown model's JSON and units for those. The section sweep's planes are global, so
 * they cut it with everything else.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { GROUND_ELEMENT_ID } from "../../shared/geometry/ground.js";
import { contextGroupId } from "../../shared/geometry/placement.js";
import type { BuildingModel, ContextModel } from "../../shared/schema/schema.js";
import { contextGroupsOf, type ContextGroup } from "../lib/context-groups.js";
import { contextCopy, splitName } from "../lib/revisions.js";
import type { SceneContext } from "./context.js";
import { contextMaterialId, GREY, TONES } from "./context-tones.js";

export interface ContextModels {
  /** Load and place the shown model's context models; models not built are left out and noted. */
  attach(json: BuildingModel | null): Promise<void>;
  /** Take the context models out of the scene (they stay loaded while the shown model's group does). */
  detach(): void;
  /** Draw each group of them or not, as `isDrawn` says of the group's identifier: the **Context** switch and the group checkboxes. */
  setDrawn(isDrawn: (group: string) => boolean): void;
  /** The groups of the loaded context models, once each in the order they first appear. */
  groups(): ContextGroup[];
  /** Whether the shown model refers to any context model that is loaded. */
  available(): boolean;
  /** The loaded context models with their references and the identifiers of their groups, for hover. */
  models(): { model: FragmentsModel; reference: ContextModel; group: string }[];
  /** The placed bounds of each loaded context model's items (its ground left out), in scene metres. */
  boxes(): THREE.Box3[];
  /** The output names of the context models drawn now, for tests. */
  drawn(): string[];
  /** The output names of every context model the shown model refers to, built or not, so a rebuild of one redraws it. */
  referenced(): string[];
}

/** A reference's placement as the matrix that stands a model's own scene frame at it. */
export function placementMatrix(reference: ContextModel): THREE.Matrix4 {
  // Scene metres: x is plan x, z is minus plan y, y is up. A counter-clockwise plan turn is a turn
  // about +y, which carries +x towards −z.
  return new THREE.Matrix4().compose(
    new THREE.Vector3(reference.at.x / 1000, (reference.elevation ?? 0) / 1000, -reference.at.y / 1000),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (reference.rotation * Math.PI) / 180),
    new THREE.Vector3(1, 1, 1),
  );
}

/** How opaque a context item is drawn: solid: the pale greys do the sitting back, and a fade shows the floors and the grid through it. */
export const CONTEXT_OPACITY = 0.6;

export function createContextModels(ctx: SceneContext): ContextModels {
  let loaded: { model: FragmentsModel; reference: ContextModel; group: string }[] = [];
  let placed: THREE.Box3[] = [];
  let isDrawn: (group: string) => boolean = () => true;
  let references: ContextModel[] = [];
  /**
   * Each greyed model's items' bounds in its own frame, its ground left out. A model here already has its
   * greys and hidden ground, which stay with it while it stays loaded, so attaching it again only places
   * it. A rebuilt IFC is loaded as a new model and greyed afresh.
   */
  const greyed = new WeakMap<FragmentsModel, THREE.Box3>();

  function detach() {
    for (const { model } of loaded) model.object.removeFromParent();
    loaded = [];
    placed = [];
    // Until a load attaches again, no model is shown whose picture these are part of.
    references = [];
    ctx.setNote("context", "");
  }

  async function attach(json: BuildingModel | null) {
    detach();
    references = json?.context ?? [];
    if (!references.length) return;
    const group = splitName(ctx.currentName()).model;
    const missing: string[] = [];
    for (const reference of references) {
      const model = await ctx.loadResident(reference.model, group, contextCopy(group, reference.model));
      if (!model) {
        missing.push(reference.model);
        continue;
      }
      const matrix = placementMatrix(reference);
      const own = greyed.get(model) ?? (await grey(model, reference));
      placed.push(own.clone().applyMatrix4(matrix));
      model.object.matrixAutoUpdate = false;
      model.object.matrix.copy(matrix);
      model.object.matrixWorldNeedsUpdate = true;
      const groupId = contextGroupId(reference.group);
      model.object.visible = isDrawn(groupId);
      ctx.scene.add(model.object);
      loaded.push({ model, reference, group: groupId });
    }
    // The note is the context models' own, so a Diff toggle or a Context switch leaves it in place.
    if (missing.length) ctx.setNote("context", ` · context models need building: ${missing.join(", ")}`);
    await ctx.fragments.core.update(true);
  }

  /** Grey a newly loaded context model and hide its ground; its items' bounds in its own frame, kept in `greyed`. */
  async function grey(model: FragmentsModel, reference: ContextModel): Promise<THREE.Box3> {
    await model.resetHighlight();
    const ids: number[] = [];
    const ground: number[] = [];
    const byTone = new Map<number, number[]>();
    for (const [localId, item] of await model.getItems()) {
      const tag = item.data.Tag?.value as string | undefined;
      if (tag === GROUND_ELEMENT_ID) {
        ground.push(localId);
        continue;
      }
      ids.push(localId);
      const tone = TONES[String((item as { category?: string }).category).toUpperCase()] ?? GREY;
      byTone.set(tone, [...(byTone.get(tone) ?? []), localId]);
    }
    // The shown model's ground has the hole for it; this model's own would cover its basement.
    if (ground.length) await model.setVisible(ground, false);
    for (const [tone, toneIds] of byTone)
      await model.highlight(toneIds, {
        color: new THREE.Color(tone),
        renderedFaces: 1,
        opacity: CONTEXT_OPACITY,
        transparent: CONTEXT_OPACITY < 1,
        customId: contextMaterialId(tone, reference.fade),
        // A fading model leaves the ground whole, so its floor slab and paving lie in the ground's own plane: draw them over it.
        // Nor may it hide what is behind it where it has faded: the grid and the ground are drawn after it, and a face that writes
        // depth would cut them out under its silhouette, so the model would fade to a patch of background and not to nothing.
        ...(reference.fade ? { polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false } : {}),
      });
    const itemBoxes = ids.length ? await model.getBoxes(ids) : [];
    const box = new THREE.Box3();
    for (const b of itemBoxes) box.union(b);
    greyed.set(model, box);
    return box;
  }

  return {
    attach,
    detach,
    setDrawn(value) {
      isDrawn = value;
      for (const { model, group } of loaded) model.object.visible = isDrawn(group);
    },
    groups: () => contextGroupsOf(loaded.map((l) => l.reference)),
    available: () => loaded.length > 0,
    boxes: () => placed.filter((b) => !b.isEmpty()),
    models: () => loaded,
    drawn: () => loaded.filter((l) => isDrawn(l.group)).map((l) => l.reference.model),
    referenced: () => references.map((r) => r.model),
  };
}
