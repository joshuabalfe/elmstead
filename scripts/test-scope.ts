/**
 * Which heavy test groups a set of changed files can affect. Pure: no git, no vitest, no disk.
 * `scripts/test-routes.ts` supplies the import-graph and string-reference results; `test-changed.ts`
 * gathers the changed files and runs vitest. The same table could scope the CI matrix later, and is
 * the home of the no-effect list that CI's `scope` job also encodes.
 *
 * A file selects groups by up to four routes, all unioned:
 *   1. a rule below (for what neither route can see: the viewer, the CLI, the validator);
 *   2. it is a test file a group names;
 *   3. a test or support file names it, or a directory above it, as a string (`references`);
 *   4. a test imports it, directly or through a support file (`related`).
 * A file that none of those classifies, and that is not on the no-effect list, selects every group.
 */
import { posix } from "node:path";
import { GROUPS, type GroupName } from "../vitest.config.js";

/** What a rule selects: one group, every `browser-*` group, or every heavy group. */
export type RuleTarget = GroupName | "browser-*" | "all";

export interface Rule {
  /** A directory prefix (ends with `/`), an exact repo-relative file, or a root-level `*.ext`. */
  readonly pattern: string;
  readonly groups: readonly RuleTarget[];
}

/** Every row that matches a file contributes; there is no precedence. */
export const RULES: readonly Rule[] = [
  // The viewer is served by Vite in the browser tests; tests/snapshot.test.ts drives it too.
  { pattern: "src/frontend/", groups: ["browser-*", "ifc-validation"] },
  // The schema, geometry and renderers every output uses.
  { pattern: "src/shared/", groups: ["browser-*", "subprocess-cli", "ifc-validation"] },
  { pattern: "src/backend/ifc/", groups: ["ifc-validation", "subprocess-cli"] },
  { pattern: "validator/", groups: ["ifc-validation", "subprocess-cli"] },
  // The CLI runs under tsx in a subprocess, so none of its imports are visible to vitest.
  { pattern: "src/backend/", groups: ["subprocess-cli"] },
  // Read by vitest's snapshot matcher, with no import or path in the test. Only unit tests use
  // snapshots (tests/test-scope.test.ts checks that no heavy test does), and unit always runs.
  { pattern: "tests/__snapshots__/", groups: [] },
  // Anything that changes how every test runs or what is installed.
  { pattern: "package.json", groups: ["all"] },
  { pattern: "package-lock.json", groups: ["all"] },
  { pattern: "vitest.config.ts", groups: ["all"] },
  { pattern: "tsconfig.json", groups: ["all"] },
  { pattern: ".github/", groups: ["all"] },
];

/**
 * Documentation. A file here selects nothing by itself and is exempt from the fallback, but a test
 * that names it by path still selects that test's group. Narrower than CI's `\.md$` on purpose: a
 * Markdown fixture under `src/` or `models/` is not documentation.
 */
export const NO_EFFECT: readonly string[] = ["docs/", "openspec/", ".agents/", "*.md"];

/** A changed path, repo-relative with `/` separators. A deleted path no longer exists on disk. */
export interface Changed {
  readonly path: string;
  readonly deleted: boolean;
}

export interface Routes {
  /** Test groups: name to the test files it holds. Defaults to the config's. */
  readonly groups?: Readonly<Record<string, readonly string[]>>;
  /** Route 3: path or directory, as a test names it, to the test files that name it. */
  readonly references: ReadonlyMap<string, readonly string[]>;
  /** Route 4: changed path to the test files that import it. Only existing files are looked up. */
  readonly related: ReadonlyMap<string, readonly string[]>;
}

export interface Selection {
  /** The heavy groups to run, in config order. `unit` always runs too and is not listed. */
  readonly groups: string[];
  /** Why each selected group was chosen: one line per route and file. */
  readonly reasons: Readonly<Record<string, string[]>>;
  /** One line per file that could not be classified. When not empty, every group is selected. */
  readonly everything: string[];
}

export function matches(pattern: string, path: string): boolean {
  if (pattern.endsWith("/")) return path.startsWith(pattern);
  if (pattern.startsWith("*.")) return !path.includes("/") && path.endsWith(pattern.slice(1));
  return path === pattern;
}

export function isNoEffect(path: string): boolean {
  return NO_EFFECT.some((pattern) => matches(pattern, path));
}

const isTestFile = (path: string): boolean => /^tests\/.+\.test\.ts$/.test(path);
const isOutside = (path: string): boolean => path === ".." || path.startsWith("../") || posix.isAbsolute(path);

/**
 * The strings a test may use to name a file: the path itself, then each directory above it down to
 * two segments. A single segment such as `src` or `models` is too broad to mean anything.
 */
export function referenceKeys(path: string): string[] {
  const keys = [path];
  for (let dir = posix.dirname(path); dir.includes("/"); dir = posix.dirname(dir)) keys.push(dir);
  return keys;
}

function expand(targets: readonly RuleTarget[], names: readonly string[]): string[] {
  return targets.flatMap((target) => {
    if (target === "all") return [...names];
    if (target === "browser-*") return names.filter((name) => name.startsWith("browser-"));
    return names.includes(target) ? [target] : [];
  });
}

/**
 * The changed paths worth an import-graph lookup: existing files that are not documentation. Empty
 * when the rules already select every heavy group, since the lookup could add nothing.
 */
export function routeOneCandidates(
  changed: readonly Changed[],
  groups: Readonly<Record<string, readonly string[]>> = GROUPS,
): string[] {
  const names = Object.keys(groups);
  const ruled = new Set(
    changed.flatMap(({ path }) =>
      RULES.filter((rule) => matches(rule.pattern, path)).flatMap((rule) => expand(rule.groups, names)),
    ),
  );
  if (names.every((name) => ruled.has(name))) return [];
  return changed
    .filter(({ path, deleted }) => !deleted && !isOutside(path) && !isNoEffect(path))
    .map(({ path }) => path);
}

export function selectGroups(changed: readonly Changed[], routes: Routes): Selection {
  const groups = routes.groups ?? GROUPS;
  const names = Object.keys(groups);
  const groupOf = new Map(
    Object.entries(groups).flatMap(([name, files]) => files.map((file) => [file, name] as const)),
  );
  const reasons: Record<string, string[]> = {};
  const everything: string[] = [];
  const add = (group: string, reason: string): void => {
    const list = (reasons[group] ??= []);
    if (!list.includes(reason)) list.push(reason);
  };
  const addTests = (tests: readonly string[], how: string, path: string): boolean => {
    for (const test of tests) {
      const group = groupOf.get(test);
      if (group) add(group, `${path}: ${how} ${test}`);
    }
    return tests.length > 0;
  };

  for (const { path, deleted } of changed) {
    if (isOutside(path)) {
      everything.push(`${path}: outside the repository`);
      continue;
    }
    let classified = isNoEffect(path);

    for (const rule of RULES) {
      if (!matches(rule.pattern, path)) continue;
      classified = true;
      for (const group of expand(rule.groups, names)) add(group, `${path}: rule ${rule.pattern}`);
    }

    if (!deleted && isTestFile(path)) {
      classified = true;
      const group = groupOf.get(path);
      if (group) add(group, `${path}: a test file of ${group}`);
    }

    for (const key of referenceKeys(path)) {
      classified = addTests(routes.references.get(key) ?? [], "named by", path) || classified;
    }

    if (!deleted) {
      const imported = routes.related.get(path) ?? [];
      classified = addTests(imported, "imported by", path) || classified;
    }

    if (!classified) {
      everything.push(
        deleted ? `${path}: deleted, and no rule or reference names it` : `${path}: no rule, import or reference`,
      );
    }
  }

  // When the rules already selected every group, route 1 was skipped (see routeOneCandidates), so a
  // file it would have classified looks unclassified. Nothing is left to widen: report the rules.
  if (names.every((name) => reasons[name])) everything.length = 0;
  const selected = everything.length > 0 ? names : names.filter((name) => reasons[name]);
  return { groups: selected, reasons, everything };
}

/**
 * Problems with a rule table, as lines: a target that is not a group (or a `browser-*` with no
 * such group), a pattern matching no tracked file, and a heavy group no rule names. The `all`
 * target does not count as naming a group, or the last check would always pass.
 */
export function checkRules(
  rules: readonly Rule[],
  groups: Readonly<Record<string, readonly string[]>>,
  files: readonly string[],
): string[] {
  const names = Object.keys(groups);
  const problems: string[] = [];
  const named = new Set<string>();
  for (const rule of rules) {
    for (const target of rule.groups) {
      const reached = expand([target], names);
      if (reached.length === 0) problems.push(`rule ${rule.pattern}: target ${target} is not a group`);
      if (target !== "all") for (const group of reached) named.add(group);
    }
    if (!files.some((file) => matches(rule.pattern, file)))
      problems.push(`rule ${rule.pattern}: matches no tracked file`);
  }
  for (const name of names) if (!named.has(name)) problems.push(`group ${name}: no rule selects it`);
  return problems;
}
