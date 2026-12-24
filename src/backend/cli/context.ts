/**
 * Context models (openspec change elm-79-add-context-models): finding the models a model refers to
 * by output name, so `build` can build them first.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Issue } from "../checks/issue.js";
import { modelName } from "../paths.js";
import { placedGround, type GroundContext, type PlanContext } from "../../shared/geometry/placement.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { loadModel } from "./load.js";

/** How deep under `models/` a model folder may be, as `models/examples/example-cottage` is. */
const DEPTH = 3;

/** Every model folder under `root`: a folder with an `index.ts` that is not a revision. */
export function modelFolders(root = "models", depth = DEPTH): string[] {
  if (depth === 0 || !existsSync(root)) return [];
  return readdirSync(root)
    .filter((entry) => entry !== "revisions" && statSync(join(root, entry)).isDirectory())
    .flatMap((entry) => {
      const path = join(root, entry);
      return [...(existsSync(join(path, "index.ts")) ? [path] : []), ...modelFolders(path, depth - 1)];
    });
}

/** The folder of the one model with this output name, or the ERROR that says why there is not one. */
export function findModel(
  reference: { id: string; model: string },
  folders: readonly string[] = modelFolders(),
): { path: string } | { issue: Issue } {
  if (reference.model.includes("@"))
    return {
      issue: {
        level: "ERROR",
        id: reference.id,
        message: `${reference.model}: a context model's revision is not supported yet`,
      },
    };
  const matches = folders.filter((f) => modelName(f) === reference.model);
  if (matches.length === 1) return { path: matches[0]! };
  return {
    issue: {
      level: "ERROR",
      id: reference.id,
      message: matches.length
        ? `${matches.length} models under models/ are named ${reference.model}: ${matches.join(", ")}`
        : `no model under models/ is named ${reference.model}`,
    },
  };
}

/** The references of a model, each with where its folder is or why it has none. */
export function referencedModels(
  model: BuildingModel,
): { id: string; name: string; found: { path: string } | { issue: Issue } }[] {
  const folders = modelFolders();
  return (model.context ?? []).map((c) => ({ id: c.id, name: c.model, found: findModel(c, folders) }));
}

/** Each context model a model refers to that can be found and loaded; one that cannot adds nothing (`buildContext` reports it). */
export async function loadedContext(model: BuildingModel): Promise<PlanContext[]> {
  const out: PlanContext[] = [];
  const folders = modelFolders();
  for (const reference of model.context ?? []) {
    const found = findModel(reference, folders);
    if ("issue" in found) continue;
    const loaded = await loadModel(found.path);
    if (loaded.ok) out.push({ reference, model: loaded.value.model });
  }
  return out;
}

/**
 * What a model's context models add to its ground, from each one's own loaded model, placed by its
 * reference. A model that cannot be found or loaded adds nothing: building it is `buildContext`'s job.
 */
export async function contextGround(model: BuildingModel): Promise<GroundContext[]> {
  return (await loadedContext(model)).map(({ reference, model: loaded }) => placedGround(reference, loaded));
}
