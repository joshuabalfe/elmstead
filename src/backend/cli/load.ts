import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { schemaIssue, type Issue } from "../checks/issue.js";
import { entryPoint, modelName, revisionOf } from "../paths.js";
import { RevisionError } from "../../shared/schema/ids.js";
import { BuildingModelSchema, type BuildingModel } from "../../shared/schema/schema.js";

export interface LoadedModel {
  /** Model name, e.g. "example-cottage", or the folder name for a multi-file model. Used for out/<name>.* */
  name: string;
  model: BuildingModel;
  /**
   * For a revision: its base, loaded from the folder its `revisions/` sits in, and the base's output
   * name. A nested revision's base is its parent revision.
   */
  base?: { path: string; name: string; model: BuildingModel };
}

export type LoadResult = { ok: true; value: LoadedModel } | { ok: false; issues: Issue[] };

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Evaluate a model file, round-trip it through JSON, and validate it against the schema. */
export async function loadModel(path: string): Promise<LoadResult> {
  const rev = revisionOf(path);
  // A nested revision's name is every revision's from the top down; each must be kebab-case.
  const badName = rev?.revision.split("@").find((name) => !KEBAB.test(name));
  if (badName !== undefined) {
    return {
      ok: false,
      issues: [
        {
          level: "ERROR",
          id: path,
          message: `revision name "${badName}" must be lower-case kebab-case, e.g. rear-extension`,
        },
      ],
    };
  }
  // A revision's base loads first, so a broken parent is reported as such, not as this revision's
  // import failing.
  let base: LoadedModel | undefined;
  if (rev) {
    const loaded = await loadModel(rev.basePath);
    if (!loaded.ok)
      return {
        ok: false,
        issues: [
          ...loaded.issues,
          { level: "ERROR", id: path, message: `the revision's base, ${rev.basePath}, did not validate` },
        ],
      };
    base = loaded.value;
  }
  let exported: unknown;
  try {
    const mod = (await import(pathToFileURL(resolve(entryPoint(path))).href)) as { default?: unknown };
    exported = mod.default;
  } catch (e) {
    // A revision edit names the id it could not apply; report it there, like every other model error.
    // An error the revision's own code threw, in an update's function, is its cause: keep its stack,
    // which says where in the file the bug is.
    if (e instanceof RevisionError) {
      const where = e.cause instanceof Error && e.cause.stack ? `\n${e.cause.stack}` : "";
      return { ok: false, issues: [{ level: "ERROR", id: e.id, message: `revision: ${e.message}${where}` }] };
    }
    return {
      ok: false,
      issues: [
        {
          level: "ERROR",
          id: path,
          message: `model threw while evaluating: ${e instanceof Error ? (e.stack ?? e.message) : e}`,
        },
      ],
    };
  }
  if (exported === undefined) {
    return { ok: false, issues: [{ level: "ERROR", id: path, message: "model has no default export" }] };
  }
  // The JSON round-trip makes sure what we validate is exactly what gets written.
  let json: unknown;
  try {
    json = JSON.parse(JSON.stringify(exported));
  } catch (e) {
    return {
      ok: false,
      issues: [
        { level: "ERROR", id: path, message: `model cannot be written as JSON: ${e instanceof Error ? e.message : e}` },
      ],
    };
  }
  const parsed = BuildingModelSchema.safeParse(json);
  if (!parsed.success) return { ok: false, issues: parsed.error.issues.map((i) => schemaIssue(json, i)) };
  if (!rev || !base) return { ok: true, value: { name: modelName(path), model: parsed.data } };
  const issues = storeyMismatches(base.model, parsed.data, base.name);
  if (issues.length) return { ok: false, issues };
  return {
    ok: true,
    value: {
      name: modelName(path),
      model: parsed.data,
      base: { path: rev.basePath, name: base.name, model: base.model },
    },
  };
}

/** A revision keeps its base's storeys: one ERROR per storey it lacks or adds. */
function storeyMismatches(base: BuildingModel, revision: BuildingModel, baseName: string): Issue[] {
  const baseIds = new Set(base.storeys.map((s) => s.id));
  const revIds = new Set(revision.storeys.map((s) => s.id));
  return [
    ...[...baseIds]
      .filter((id) => !revIds.has(id))
      .map((id): Issue => ({
        level: "ERROR",
        id,
        message: `storey of ${baseName} is missing from the revision; a revision keeps its base's storeys`,
      })),
    ...[...revIds]
      .filter((id) => !baseIds.has(id))
      .map((id): Issue => ({
        level: "ERROR",
        id,
        message: `storey is not in ${baseName}; a revision keeps its base's storeys`,
      })),
  ];
}
