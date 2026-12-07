/**
 * The two routes that look at the test files, for scripts/test-scope.ts:
 *   - `resolveRelated`: which tests import a changed file, using vitest's own import graph;
 *   - `buildReferenceIndex` / `scanReferences`: which tests name a path as a string, for what an
 *     import cannot show (a model loaded by path, a viewer served by Vite).
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { isAbsolute, posix, relative, resolve, sep } from "node:path";

const toPosix = (path: string): string => path.split(sep).join("/");

/**
 * For each path, the test files vitest says are affected by a change to it, across every project.
 * One vitest instance serves all paths: it builds the module graph on the first lookup and reuses it.
 * Paths that no longer exist are skipped, since the graph cannot resolve them.
 *
 * This is vitest's public Node API (`createVitest`, `getRelevantTestSpecifications`). `related` is a
 * documented input option; setting it on the resolved config between lookups is not documented, and
 * works because vitest 5.1.1 reads it on every call. `vitest related` runs the tests and `vitest
 * list` has no `--related`, so neither can list without running. tests/test-routes.test.ts pins this
 * behaviour, so a vitest upgrade that caches `related` fails there and not silently here. The lookups
 * run one after another because they share that one config.
 */
export async function resolveRelated(
  paths: readonly string[],
  root: string = process.cwd(),
): Promise<Map<string, string[]>> {
  const found = new Map<string, string[]>();
  const existing = new Set(paths.filter((path) => existsSync(resolve(root, path))));
  for (const path of paths) if (!existing.has(path)) found.set(path, []);
  if (existing.size === 0) return found;

  const { createVitest } = await import("vitest/node");
  const vitest = await createVitest({ root, watch: false, run: false });
  try {
    for (const path of existing) {
      vitest.config.related = [resolve(root, path)];
      const specs = await vitest.getRelevantTestSpecifications();
      // A spec's id is a virtual id when it is not a file on disk; only files under root are tests here.
      const files = specs
        .map((spec) => relative(root, spec.moduleId))
        .filter((file) => !file.startsWith("..") && !isAbsolute(file));
      found.set(path, [...new Set(files.map(toPosix))].sort());
    }
  } finally {
    await vitest.close();
  }
  return found;
}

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
/** The same, for the words after which a `/` starts a regular expression. A heuristic, not a parser. */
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

interface StringToken {
  /** Where scanning resumes. */
  readonly end: number;
  readonly text: string;
  /** For a template with `${}`: the text before the first one. Otherwise undefined. */
  readonly staticPrefix: string | undefined;
}

/** The index after the `}` that closes a `${` whose expression starts at `from`. */
function skipTemplateExpression(src: string, from: number): number {
  for (let depth = 1, i = from; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i + 1;
  }
  return src.length;
}

/** The quoted string or template starting at `start` (the quote). */
function readString(src: string, start: number): StringToken {
  const quote = src[start];
  let text = "";
  let staticPrefix: string | undefined;
  let i = start + 1;
  while (i < src.length && src[i] !== quote) {
    if (src[i] === "\\") {
      text += src.slice(i, i + 2);
      i += 2;
    } else if (quote === "`" && src[i] === "$" && src[i + 1] === "{") {
      staticPrefix ??= text;
      i = skipTemplateExpression(src, i + 2);
    } else if (quote !== "`" && src[i] === "\n") {
      break;
    } else {
      text += src[i];
      i++;
    }
  }
  return { end: i + 1, text, staticPrefix };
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

/** The end of a line or block comment starting at `start`. */
function skipComment(src: string, start: number): number {
  if (src[start + 1] === "/") {
    const newline = src.indexOf("\n", start);
    return newline < 0 ? src.length : newline;
  }
  const close = src.indexOf("*/", start + 2);
  return close < 0 ? src.length : close + 2;
}

/** Whether a string here is a module specifier: after `from`, `import`, `import(` or `require(`. */
const isSpecifier = (prev: string, beforePrev: string): boolean =>
  prev === "from" || prev === "import" || (prev === "(" && (beforePrev === "import" || beforePrev === "require"));

/** A string as a repo path: `./` and a trailing `/` removed; undefined when it is not path-like. */
function asPath(text: string): string | undefined {
  const path = text.replace(/^\.\//, "").replace(/\/+$/, "");
  return PATH_LIKE.test(path) ? path : undefined;
}

export interface Scan {
  /** Repo paths named as strings, other than module specifiers. */
  readonly paths: string[];
  /** Relative module specifiers: `./support/x.js`. */
  readonly imports: string[];
}

/**
 * What a source file names: the repo paths in its string literals (two or more segments), and the
 * relative modules it imports. A scanner, not a regular expression, so a quote inside a regex literal
 * or a `//` inside a string cannot hide the literal after it: a missed path selects fewer tests than
 * it should. A module specifier is not a path: that is the import graph's business, and counting it
 * would make every test name `src/shared`. A template literal with `${}` names the directory before
 * its first `${`, when that is a path.
 */
export function scanSource(source: string): Scan {
  const paths = new Set<string>();
  const imports: string[] = [];
  let prev = "";
  let beforePrev = "";
  const token = (value: string): void => {
    beforePrev = prev;
    prev = value;
  };

  for (let i = 0; i < source.length;) {
    const char = source[i] ?? "";
    const next = source[i + 1];
    if (char === "/" && (next === "/" || next === "*")) {
      i = skipComment(source, i);
    } else if (char === '"' || char === "'" || char === "`") {
      const { end, text, staticPrefix } = readString(source, i);
      if (isSpecifier(prev, beforePrev)) {
        if (text.startsWith(".")) imports.push(text);
      } else {
        const named =
          staticPrefix === undefined ? text : staticPrefix.slice(0, Math.max(staticPrefix.lastIndexOf("/"), 0));
        const path = asPath(named);
        if (path) paths.add(path);
      }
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
  return { paths: [...paths], imports };
}

/** The repo paths a source file names as strings. See `scanSource`. */
export const stringPaths = (source: string): string[] => scanSource(source).paths;

/** For each file, the files that import it, from the relative specifiers of the files given. */
function buildImporters(scans: ReadonlyMap<string, Scan>): Map<string, Set<string>> {
  const importers = new Map<string, Set<string>>();
  for (const [file, { imports }] of scans) {
    for (const specifier of imports) {
      const target = posix.join(posix.dirname(file), specifier).replace(/\.[cm]?js$/, ".ts");
      if (!scans.has(target)) continue;
      if (!importers.has(target)) importers.set(target, new Set());
      importers.get(target)?.add(file);
    }
  }
  return importers;
}

/** The test files that are `file`, or import it directly or through other files. */
function testsReaching(importers: ReadonlyMap<string, ReadonlySet<string>>, file: string): string[] {
  const seen = new Set<string>();
  const stack = [file];
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    if (seen.has(next)) continue;
    seen.add(next);
    stack.push(...(importers.get(next) ?? []));
  }
  return [...seen].filter((path) => path.endsWith(".test.ts"));
}

/**
 * From the contents of the test and support files (repo path to text), the index that
 * `selectGroups` reads: a path a file names as a string, to the test files that name it, where a
 * support file stands for every test that imports it, directly or through another support file.
 */
export function buildReferenceIndex(files: ReadonlyMap<string, string>): Map<string, string[]> {
  const scans = new Map([...files].map(([file, source]) => [file, scanSource(source)] as const));
  const importers = buildImporters(scans);
  const index = new Map<string, Set<string>>();
  for (const [file, { paths }] of scans) {
    const tests = testsReaching(importers, file);
    for (const path of tests.length > 0 ? paths : []) {
      if (!index.has(path)) index.set(path, new Set());
      for (const test of tests) index.get(path)?.add(test);
    }
  }
  return new Map([...index].map(([path, tests]) => [path, [...tests].sort()]));
}

/** Every file under `dir`, except fixture models: they are data the tests load, not tests. */
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(dir, entry.name);
    if (!entry.isDirectory()) return [path];
    return entry.name === "fixtures" ? [] : walk(path);
  });

/** Read every test and support file under `tests/` once and index the paths they name. */
export function scanReferences(root: string = process.cwd()): Map<string, string[]> {
  const files = new Map<string, string>();
  for (const file of walk(resolve(root, "tests")).map((path) => toPosix(relative(root, path)))) {
    if (file.endsWith(".ts")) files.set(file, readFileSync(resolve(root, file), "utf8"));
  }
  return buildReferenceIndex(files);
}
