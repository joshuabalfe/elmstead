/**
 * Which IFC draws each item when revisions are stacked, apart from the scene so it can be tested without
 * a browser. The last applied revision is drawn whole from its own IFC and the revisions and Existing
 * beneath it from theirs; each model then shows only the items it owns and hides the rest. An item is
 * owned by the last layer that redraws its element (or the host of an opening it changes), by Existing
 * when none does, and by nothing when a layer removes it.
 */
import { composeRevisions, ownersOf } from "../../shared/diff/patch.js";
import { GROUND_ELEMENT_ID, GROUND_INFILL_ELEMENT_ID } from "../../shared/geometry/ground.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { splitName } from "./revisions.js";

/** One applied revision that is drawn as a layer: its IFC's full name and its building. */
export interface LayerInput {
  name: string;
  json: BuildingModel;
}

export interface LayerPlan {
  /** Existing with every layer's patch applied: what the plan drawing, labels and storeys read. */
  model: BuildingModel;
  /** Ids two layers cannot both have, with the revisions' names below the model, in order, and the fields. */
  clashes: { id: string; layers: string[]; fields: string[]; winner: string }[];
  /**
   * The elements whose merged picture is in no layer's IFC, so a composed IFC draws them. Until
   * `drawMergedFrom` names a model that has it, the last layer that redraws such an element draws it whole.
   */
  merged: ReadonlySet<string>;
  /** Say which model holds the composed picture, or null where there is none, as after a failed fetch. */
  drawMergedFrom(modelId: string | null): void;
  /**
   * The model that draws an item, from its Tag (or Name, for spaces): a layer's or Existing's full name, or
   * null when no model draws it.
   */
  ownerOf(key: string): string | null;
}

/** The revision part of a full name, `elmstead@a@b` → `a@b`. */
const revisionOf = (name: string): string => splitName(name).revision ?? name;

/**
 * Plan the stack: `base` is Existing's building, named `baseName`, and `layers` the revisions drawn as
 * layers in the order they were applied, the last of them drawn whole.
 */
export function planLayers(base: BuildingModel, baseName: string, layers: readonly LayerInput[]): LayerPlan {
  const composition = composeRevisions(
    base,
    layers.map((l) => ({ name: l.name, model: l.json })),
  );
  // A stair's flights and a roof's planes are redrawn with their stair or roof. Every model has its own ids
  // for them, so each one's owners are known.
  const children = new Map<string, string>();
  for (const m of [base, ...layers.map((l) => l.json)])
    for (const [child, owner] of ownersOf(m)) children.set(child, owner);
  const primary = layers.at(-1)?.name ?? baseName;
  let mergedFrom: string | null = null;
  return {
    model: composition.model,
    clashes: composition.clashes.map((c) => ({
      id: c.id,
      layers: c.layers.map(revisionOf),
      fields: c.fields,
      winner: revisionOf(c.winner),
    })),
    merged: composition.merged,
    drawMergedFrom(modelId) {
      mergedFrom = modelId;
    },
    ownerOf(key) {
      // The ground belongs to no element: it is the last applied layer's, which cuts it round its footprint.
      if (key === GROUND_ELEMENT_ID || key === GROUND_INFILL_ELEMENT_ID) return primary;
      const element = children.get(key) ?? key;
      if (mergedFrom && composition.merged.has(element)) return mergedFrom;
      return composition.owners.has(element) ? composition.owners.get(element)! : baseName;
    },
  };
}
