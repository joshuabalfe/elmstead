/**
 * The two routes that look at the test files, for scripts/test-scope.ts:
 *   - `resolveRelated`: which tests import a changed file, using vitest's own import graph;
 *   - `buildReferenceIndex` / `scanReferences`: which tests name a path as a string, for what an
 *     import cannot show (a model loaded by path, a viewer served by Vite).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix, relative, resolve, sep } from "node:path";

const toPosix = (path: string): string => path.split(sep).join("/");

/**
 * For each path, the test files vitest says are affected by a change to it, across every project.
 * One vitest instance serves all paths: it builds the module graph on the first lookup and reuses it.
 * Paths that no longer exist are skipped, since the graph cannot resolve them.
 *
 * This is vitest's public Node API (`createVitest`, `getRelevantTestSpecifications`) with the
 * documented `related` option set per lookup. `vitest related` runs the tests and `vitest list` has
 * no `--related`, so neither can be used to list without running. tests/test-routes.test.ts pins the
 * behaviour against the pinned vitest.
 */
export async function resolveRelated(
  paths: readonly string[],
  root: string = process.cwd(),
): Promise<Map<string, string[]>> {
  const found = new Map<string, string[]>();
  const existing = paths.filter((path) => existsSync(resolve(root, path)));
  for (const path of paths) if (!existing.includes(path)) found.set(path, []);
  if (existing.length === 0) return found;

  const { createVitest } = await import("vitest/node");
  const vitest = await createVitest({ root, watch: false, run: false });
  try {
    for (const path of existing) {
      vitest.config.related = [resolve(root, path)];
      const specs = await vitest.getRelevantTestSpecifications();
      found.set(path, [...new Set(specs.map((spec) => toPosix(relative(root, spec.moduleId))))].sort());
    }
  } finally {
    await vitest.close();
  }
  return found;
}

const SPECIFIERS = [
  /\b(?:import|export)\b[^;'"]*?\bfrom\s*["'][^"']+["']/g,
  /\bimport\s*["'][^"']+["']/g,
  /\b(?:import|require)\s*\(\s*["'][^"']+["']\s*\)/g,
];
const IMPORT_SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']*)["']/g;
const STRING_LITERAL = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const PATH_LIKE = /^[\w.@~-]+(?:\/[\w.@~-]+)+$/;

/**
 * The repo paths a source file names as strings: literals of two or more segments, with a leading
 * `./` and a trailing `/` removed. Comments, import and export specifiers, `import()` and
 * `require()` are removed first: an import is the import graph's business, and counting it would
 * make every test name `src/shared`. A template literal with `${}` is skipped.
 */
export function stringPaths(source: string): string[] {
  let code = source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|\s)\/\/.*$/gm, "$1");
  for (const pattern of SPECIFIERS) code = code.replace(pattern, " ");
  const found = new Set<string>();
  for (const match of code.matchAll(STRING_LITERAL)) {
    const text = match[2] ?? "";
    if (match[1] === "`" && text.includes("${")) continue;
    const path = text.replace(/^\.\//, "").replace(/\/+$/, "");
    if (PATH_LIKE.test(path)) found.add(path);
  }
  return [...found];
}

/** The files a source file imports with a relative specifier, as repo paths of existing sources. */
function relativeImports(from: string, source: string, known: ReadonlySet<string>): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(IMPORT_SPECIFIER)) {
    const target = posix.join(posix.dirname(from), match[1] ?? "").replace(/\.[cm]?js$/, ".ts");
    if (known.has(target)) found.push(target);
  }
  return found;
}

/**
 * From the contents of the test and support files (repo path to text), the index that
 * `selectGroups` reads: a path a file names as a string, to the test files that name it, where a
 * support file stands for every test that imports it, directly or through another support file.
 */
export function buildReferenceIndex(files: ReadonlyMap<string, string>): Map<string, string[]> {
  const known = new Set(files.keys());
  const importers = new Map<string, Set<string>>();
  for (const [file, source] of files) {
    for (const target of relativeImports(file, source, known)) {
      if (!importers.has(target)) importers.set(target, new Set());
      importers.get(target)?.add(file);
    }
  }
  const testsFor = (file: string): string[] => {
    const seen = new Set<string>();
    const stack = [file];
    for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(...(importers.get(next) ?? []));
    }
    return [...seen].filter((path) => path.endsWith(".test.ts"));
  };

  const index = new Map<string, Set<string>>();
  for (const [file, source] of files) {
    const tests = testsFor(file);
    if (tests.length === 0) continue;
    for (const path of stringPaths(source)) {
      if (!index.has(path)) index.set(path, new Set());
      for (const test of tests) index.get(path)?.add(test);
    }
  }
  return new Map([...index].map(([path, tests]) => [path, [...tests].sort()]));
}

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(dir, entry.name);
    return entry.isDirectory() ? (entry.name === "fixtures" ? [] : walk(path)) : [path];
  });

/** Read every test and support file under `tests/` once and index the paths they name. */
export function scanReferences(root: string = process.cwd()): Map<string, string[]> {
  const files = new Map<string, string>();
  for (const file of walk(resolve(root, "tests")).map((path) => toPosix(relative(root, path)))) {
    if (file.endsWith(".ts")) files.set(file, readFileSync(resolve(root, file), "utf8"));
  }
  return buildReferenceIndex(files);
}
