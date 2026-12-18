/**
 * Picking on a stack of layers. Each applied revision is its own model, and hides the items a later
 * layer wins, so a pick must look at every model and ignore what is hidden.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import type { SceneContext } from "./context.js";

type Ray = Parameters<FragmentsModel["raycast"]>[0];
type Hit = NonNullable<Awaited<ReturnType<FragmentsModel["raycast"]>>>;

/** The models that draw something: the shown one first, then the layers beneath it. */
export function drawnModels(ctx: SceneContext): FragmentsModel[] {
  const model = ctx.currentModel();
  return model ? [model, ...ctx.layerModels()] : [];
}

/** The nearest hit on `model` that is drawn: a layer's hidden items are not hit. */
export async function drawnHit(model: FragmentsModel, ray: Ray): Promise<Hit | null> {
  const hit = await model.raycast(ray);
  if (!hit) return null;
  const [visible] = await model.getVisible([hit.localId]);
  return visible ? hit : null;
}

/** The nearest of the drawn hits over every model, and the model it is on. */
export async function nearestDrawnHit(
  models: FragmentsModel[],
  ray: Ray,
): Promise<{ hit: Hit; model: FragmentsModel } | null> {
  const hits = await Promise.all(models.map((m) => drawnHit(m, ray)));
  let best: { hit: Hit; model: FragmentsModel } | null = null;
  for (const [i, hit] of hits.entries()) {
    if (hit && (!best || hit.distance < best.hit.distance)) best = { hit, model: models[i]! };
  }
  return best;
}
