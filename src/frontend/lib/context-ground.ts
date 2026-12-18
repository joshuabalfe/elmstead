/** What a model's context models add to its ground, fetched from their built JSON (see geometry/placement.ts). */
import { placedGround, type GroundContext } from "../../shared/geometry/placement.js";
import type { BuildingModel } from "../../shared/schema/schema.js";

/** One entry for each context model whose JSON is built; a model that is not built adds nothing. */
export async function fetchContextGround(model: BuildingModel | null): Promise<GroundContext[]> {
  const out: GroundContext[] = [];
  for (const reference of model?.context ?? []) {
    const res = await fetch(`/out/${reference.model}.building.json`);
    if (res.ok) out.push(placedGround(reference, (await res.json()) as BuildingModel));
  }
  return out;
}
