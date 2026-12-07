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

const IMPORT_SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)["'](\.[^"']*)["']/g;
const PATH_LIKE = /^[\w.@~-]+(?:\/[\w.@~-]+)+$/;
/** After one of these a `/` starts a regular expression; after anything else it divides. */
const REGEX_AFTER = new Set([
  "",
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "&",
  "|",
  "?",
  "{",
  "}",
  ";",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
  "~",
  "^",
]);
const REGEX_AFTER_WORD = new Set([
  "return",
  "typeof",
  "case",
  "in",
  "of",
  "void",
  "delete",
  "throw",
  "else",
  "do",
  "yield",
  "await",
]);

/** The end of a quoted string or template starting at `start` (the quote), and its text. */
function readString(src: string, start: number): { end: number; text: string; dynamic: boolean } {
  const quote = src[start];
  let text = "";
  let dynamic = false;
  let i = start + 1;
  while (i < src.length && src[i] !== quote) {
    if (src[i] === "\\") {
      text += src.slice(i, i + 2);
      i += 2;
    } else if (quote === "`" && src[i] === "$" && src[i + 1] === "{") {
      dynamic = true;
      for (let depth = 1, j = i + 2; ; j++) {
        if (src[j] === "{") depth++;
        else if (src[j] === "}" && --depth === 0) {
          i = j + 1;
          break;
        }
        if (j >= src.length) return { end: src.length, text, dynamic };
      }
    } else if (quote !== "`" && src[i] === "\n") {
      break;
    } else {
      text += src[i];
      i++;
    }
  }
  return { end: i + 1, text, dynamic };
}

/** The end of a regular expression literal starting at `start` (the slash), flags included. */
function readRegex(src: string, start: number): number {
  let inClass = false;
  let i = start + 1;
  for (; i < src.length && src[i] !== "\n"; i++) {
    if (src[i] === "\\") i++;
    else if (src[i] === "[") inClass = true;
    else if (src[i] === "]") inClass = false;
    else if (src[i] === "/" && !inClass) break;
  }
  i++;
  while (/[a-z]/.test(src[i] ?? "")) i++;
  return i;
}

/**
 * The repo paths a source file names as strings: literals of two or more segments, with a leading
 * `./` and a trailing `/` removed. A scanner, not a regular expression, so a quote inside a regex
 * literal or a `//` inside a string cannot hide the literal after it: a missed path selects fewer
 * tests than it should. Comments, import and export specifiers, `import()` and `require()` are not
 * paths: an import is the import graph's business, and counting it would make every test name
 * `src/shared`. A template literal with `${}` is skipped.
 */
export function stringPaths(source: string): string[] {
  const found = new Set<string>();
  let prev = "";
  let beforePrev = "";
  const token = (value: string): void => {
    beforePrev = prev;
    prev = value;
  };
  for (let i = 0; i < source.length;) {
    const char = source[i] ?? "";
    const next = source[i + 1];
    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i++;
    } else if (char === "/" && next === "*") {
      const close = source.indexOf("*/", i + 2);
      i = close < 0 ? source.length : close + 2;
    } else if (char === '"' || char === "'" || char === "`") {
      const { end, text, dynamic } = readString(source, i);
      const isImport =
        prev === "from" || prev === "import" || (prev === "(" && (beforePrev === "import" || beforePrev === "require"));
      const path = text.replace(/^\.\//, "").replace(/\/+$/, "");
      if (!dynamic && !isImport && PATH_LIKE.test(path)) found.add(path);
      token("string");
      i = end;
    } else if (char === "/" && (REGEX_AFTER.has(prev) || REGEX_AFTER_WORD.has(prev))) {
      i = readRegex(source, i);
      token("regex");
    } else if (/\s/.test(char)) {
      i++;
    } else if (/[\w$]/.test(char)) {
      let end = i;
      while (/[\w$]/.test(source[end] ?? "")) end++;
      token(source.slice(i, end));
      i = end;
    } else {
      token(char);
      i++;
    }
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
