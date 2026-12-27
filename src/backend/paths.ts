// Where a model's files live: its name, entry point and constraints file, and a revision's base.
import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

/** The file name without its .ts/.js (or .mts, .cjs, ...) extension. */
const stripExt = (path: string): string => basename(path).replace(/\.[cm]?[jt]s$/, "");

/** A folder is a multi-file model; its entry point is index.ts. */
export const entryPoint = (path: string): string =>
  existsSync(path) && statSync(path).isDirectory() ? join(path, "index.ts") : path;

/** A revision's path, split into its base, its model and its name. */
export interface RevisionPath {
  /**
   * The base's folder, relative to the working directory: the model's, or for a nested revision
   * its parent folder revision's.
   */
  basePath: string;
  /** The model's name, its folder name. */
  model: string;
  /**
   * The revision's name, its file or folder name. A nested revision's is every revision's name from
   * the top down, joined by `@`: `rear-extension@roof-terrace`.
   */
  revision: string;
}

const isModule = (path: string): boolean => /\.[cm]?[jt]s$/.test(path);

/**
 * The revision a path names, or undefined for a model: `<folder>/revisions/<r>.ts`,
 * `<folder>/revisions/<r>/` or `<folder>/revisions/<r>/index.ts`, where `<folder>` is a folder model
 * or, for a nested revision, a folder revision.
 */
export function revisionOf(path: string): RevisionPath | undefined {
  const abs = resolve(path);
  // The revision's own file or folder: index.ts stands for its folder.
  const entry = isModule(abs) && stripExt(abs) === "index" ? dirname(abs) : abs;
  const revisions = dirname(entry);
  if (basename(revisions) !== "revisions") return undefined;
  const base = dirname(revisions);
  if (!existsSync(join(base, "index.ts"))) return undefined;
  // A folder revision has an index.ts; a folder under revisions/ without one holds helpers.
  const asFolder = !isModule(abs) || entry !== abs;
  if (asFolder && !existsSync(join(entry, "index.ts"))) return undefined;
  const own = asFolder ? basename(entry) : stripExt(abs);
  // A base that is itself a revision makes this one nested: carry its model and name.
  const parent = revisionOf(base);
  return {
    basePath: relative(process.cwd(), base) || ".",
    model: parent ? parent.model : basename(base),
    revision: parent ? `${parent.revision}@${own}` : own,
  };
}

/**
 * Output name for a model: the file name without extension, or the folder name for a
 * multi-file model (`models/elmstead/index.ts` or just `models/elmstead`). A revision is named
 * `<model>@<revision>`, and a nested revision `<model>@<revision>@<nested>`.
 */
export function modelName(path: string): string {
  const rev = revisionOf(path);
  if (rev) return `${rev.model}@${rev.revision}`;
  const name = stripExt(path);
  return name === "index" ? basename(dirname(resolve(path))) : name;
}

/**
 * Where a model's constraints live: `constraints.ts` in a folder model (given as the folder or its
 * index.ts), `<name>.constraints.ts` beside a single-file model.
 */
export function constraintsPath(modelPath: string): string {
  const entry = entryPoint(modelPath);
  const name = stripExt(entry);
  return join(dirname(entry), name === "index" ? "constraints.ts" : `${name}.constraints.ts`);
}

/**
 * The revisions of a folder model or folder revision, as paths: each `revisions/<r>.ts` and each
 * `revisions/<r>/` with an index.ts, in name order. A `<r>.constraints.ts` file and a folder without
 * an index.ts (shared helpers) are not revisions, and a path with no `revisions/` folder has none.
 */
export function revisionsOf(path: string): string[] {
  // Only a folder, or a folder's index.ts, owns revisions: a file revision or single-file model has none.
  const isFolder = existsSync(path) && statSync(path).isDirectory();
  if (!isFolder && !(isModule(path) && stripExt(path) === "index")) return [];
  const owner = resolve(isFolder ? path : dirname(path));
  const dir = join(owner, "revisions");
  if (!existsSync(join(owner, "index.ts")) || !existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .flatMap((entry) => {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) return existsSync(join(full, "index.ts")) ? [full] : [];
      return isModule(entry) && !entry.endsWith(".constraints.ts") ? [full] : [];
    })
    .map((full) => relative(process.cwd(), full));
}
