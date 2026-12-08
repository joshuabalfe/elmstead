/** Every model under models/ and every revision under it, found on disk, for the tests that check them all. */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { revisionOf } from "../../src/backend/paths.js";

const MODELS = "models";

const subdirs = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => join(dir, e.name))
    .sort();

/** Every folder model: the highest folders under models/ with an index.ts, as `watch` finds them. */
function modelRoots(dir: string): string[] {
  return subdirs(dir).flatMap((d) => (existsSync(join(d, "index.ts")) ? [d] : modelRoots(d)));
}

/** Every revision under a model or folder revision, nested ones after their parent. */
function revisionsOf(owner: string): string[] {
  const dir = join(owner, "revisions");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .map((name) => join(dir, name))
    .filter((path) => !path.endsWith(".constraints.ts") && revisionOf(path) !== undefined)
    .flatMap((path) => (path.endsWith(".ts") ? [path] : [path, ...revisionsOf(path)]));
}

/** Every model and revision path, each model before its revisions. */
export const modelTargets = (): string[] => modelRoots(MODELS).flatMap((root) => [root, ...revisionsOf(root)]);

/** The folder models are found in. */
export const MODELS_DIR = MODELS;
