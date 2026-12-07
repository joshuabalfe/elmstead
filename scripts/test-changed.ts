/**
 * `npm run test:changed [--base <ref>] [--dry-run]`: run the unit project in full plus only the heavy
 * test groups the branch's diff can affect (scripts/test-scope.ts), in one vitest process.
 *
 * The base is the merge base of HEAD and origin/main. It never fetches, and never narrows on a
 * guess: a base that is not a commit, a git failure or an unparseable listing selects every group,
 * and says why. Git is run with an argument array and no shell, so a hostile `--base` is only ever a
 * revision name. Git-ignored files are not counted.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { GROUPS, UNIT_PROJECT } from "../vitest.config.js";
import { resolveRelated, scanReferences } from "./test-routes.js";
import {
  routeOneCandidates,
  rulesSelectEverything,
  selectGroups,
  type Changed,
  type Groups,
  type Selection,
} from "./test-scope.js";

export interface GitResult {
  readonly status: number | null;
  readonly stdout: string;
}

export interface VitestResult {
  /** Vitest's exit code, or null when it did not exit normally. */
  readonly status: number | null;
  /** The signal that stopped it, when it was killed. */
  readonly signal?: string | null;
  /** Set when it could not be started at all. */
  readonly error?: Error;
}

export interface Deps {
  readonly root: string;
  /** Run git in the repository root with this argument array. */
  readonly git: (args: readonly string[]) => GitResult;
  readonly related: (paths: readonly string[]) => Promise<Map<string, string[]>>;
  readonly references: () => Map<string, string[]>;
  readonly vitest: (args: readonly string[]) => VitestResult;
  /** The test groups the selection is made from. */
  readonly groups: Groups;
  /** The projects vitest has, by name. A selected group that is not one is a mistake, not a skip. */
  readonly projects: readonly string[];
  readonly out: (line: string) => void;
}

interface Options {
  readonly base: string | undefined;
  readonly dryRun: boolean;
}

const USAGE = "usage: npm run test:changed -- [--base <ref>] [--dry-run]";

/** The options, or undefined when the arguments are not valid. A `--base` value cannot be a flag. */
export function parseArgs(argv: readonly string[]): Options | undefined {
  let base: string | undefined;
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--base") {
      base = argv[++i];
      if (base === undefined || base.startsWith("-")) return undefined;
    } else if (arg.startsWith("--base=")) base = arg.slice("--base=".length);
    else return undefined;
  }
  return { base, dryRun };
}

export interface Plan {
  /** The commit the diff is against, when there is one. */
  readonly base: string | undefined;
  /** The changed files, or undefined when git could not list them. */
  readonly changed: readonly Changed[] | undefined;
  readonly selection: Selection;
}

/** A plan that selects every group, for a change that cannot be classified. */
const everyGroup = (deps: Deps, reason: string, base?: string, changed?: readonly Changed[]): Plan => ({
  base,
  changed,
  selection: { groups: Object.keys(deps.groups), reasons: {}, unclassified: [reason] },
});

/** The base commit: the `--base` ref once it is verified to name a commit, else the merge base. */
function resolveBase(deps: Deps, ref: string | undefined): { sha: string } | { problem: string } {
  const found =
    ref === undefined
      ? deps.git(["merge-base", "HEAD", "origin/main"])
      : deps.git(["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`]);
  const sha = found.stdout.trim();
  if (found.status !== 0 || !/^[0-9a-f]{40,64}$/.test(sha)) {
    return {
      problem:
        ref === undefined
          ? "cannot find the merge base of HEAD and origin/main"
          : `--base ${JSON.stringify(ref)} is not a commit (or git is older than 2.24, which lacks --end-of-options)`,
    };
  }
  return { sha };
}

/** `git diff --name-status -z --no-renames`: a rename is a delete plus an add, so both paths count. */
export function parseNameStatus(text: string): Changed[] | undefined {
  const tokens = text.split("\0");
  if (tokens.pop() !== "") return text === "" ? [] : undefined;
  if (tokens.length % 2 !== 0) return undefined;
  const changed: Changed[] = [];
  for (let i = 0; i < tokens.length; i += 2) {
    const status = tokens[i] ?? "";
    const path = tokens[i + 1] ?? "";
    if (!/^[A-Z]$/.test(status) || path === "") return undefined;
    changed.push({ path, deleted: status === "D" });
  }
  return changed;
}

/** Tracked changes since `sha` (committed or not) and untracked files, or undefined if git fails. */
function listChanged(deps: Deps, sha: string): Changed[] | undefined {
  const tracked = deps.git(["diff", "--name-status", "-z", "--no-renames", sha]);
  const listed = tracked.status === 0 ? parseNameStatus(tracked.stdout) : undefined;
  const untracked = deps.git(["ls-files", "--others", "--exclude-standard", "-z"]);
  if (listed === undefined || untracked.status !== 0) return undefined;
  const added = untracked.stdout
    .split("\0")
    .filter(Boolean)
    .map((path) => ({ path, deleted: false }));
  // A path listed twice (deleted, then added back untracked) is the later, existing one.
  return [...new Map([...listed, ...added].map((change) => [change.path, change] as const)).values()];
}

export async function plan(deps: Deps, options: Options): Promise<Plan> {
  const base = resolveBase(deps, options.base);
  if ("problem" in base) return everyGroup(deps, base.problem);
  const changed = listChanged(deps, base.sha);
  if (changed === undefined) return everyGroup(deps, "git could not list the changed files", base.sha);

  try {
    const candidates = routeOneCandidates(changed, deps.groups);
    const related = candidates.length > 0 ? await deps.related(candidates) : new Map<string, string[]>();
    // The rules alone may select every group, or there may be nothing to select: skip reading the tests.
    const needsReferences = changed.length > 0 && !rulesSelectEverything(changed, deps.groups);
    const references = needsReferences ? deps.references() : new Map<string, string[]>();
    return { base: base.sha, changed, selection: selectGroups(changed, { groups: deps.groups, references, related }) };
  } catch (error) {
    const reason = `could not classify the changed files: ${error instanceof Error ? error.message : String(error)}`;
    return everyGroup(deps, reason, base.sha, changed);
  }
}

export function summary({ base, changed, selection }: Plan): string[] {
  const shown = changed?.map(({ path, deleted }) => (deleted ? `${path} (deleted)` : path)) ?? [];
  const lines = [
    `test:changed  base ${base ? base.slice(0, 10) : "unknown"}, ${changed ? `${changed.length} changed file(s)` : "changed files unknown"}`,
  ];
  if (changed === undefined) lines.push("  git could not list the changed files");
  else if (changed.length === 0 && base) lines.push("  the diff is empty: nothing changed since the base");
  else if (changed.length > 0) lines.push(`  changed: ${shown.join(", ")}`);
  lines.push(`  ${UNIT_PROJECT}: always`);
  if (selection.unclassified.length > 0) {
    lines.push("  every group, because:", ...selection.unclassified.map((line) => `    ${line}`));
    return lines;
  }
  if (selection.groups.length === 0) lines.push("  no heavy group");
  for (const group of selection.groups) {
    lines.push(`  ${group}:`, ...(selection.reasons[group] ?? []).map((line) => `    ${line}`));
  }
  return lines;
}

/** Why vitest did not report an exit code. */
function whyNotRun({ error, signal }: VitestResult): string {
  if (error) return `could not start vitest: ${error.message}`;
  return signal ? `vitest was stopped by ${signal}` : "vitest did not exit normally";
}

/** Plan, print, and (unless a dry run) run vitest once with every selected project. */
export async function run(argv: readonly string[], deps: Deps): Promise<number> {
  const options = parseArgs(argv);
  if (!options) {
    deps.out(USAGE);
    return 2;
  }
  const result = await plan(deps, options);
  for (const line of summary(result)) deps.out(line);
  if (options.dryRun) return 0;

  const projects = [UNIT_PROJECT, ...result.selection.groups];
  const unknown = projects.filter((name) => !deps.projects.includes(name));
  if (unknown.length > 0) {
    deps.out(`test:changed  no such project: ${unknown.join(", ")}`);
    return 1;
  }
  const finished = deps.vitest(["run", ...projects.flatMap((name) => ["--project", name])]);
  if (finished.status === null) {
    deps.out(`test:changed  ${whyNotRun(finished)}`);
    return 1;
  }
  return finished.status;
}

export function realDeps(cwd: string = process.cwd()): Deps {
  const toplevel = spawnSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  const root = toplevel.status === 0 ? toplevel.stdout.trim() : cwd;
  const vitestBin = join(dirname(createRequire(import.meta.url).resolve("vitest/package.json")), "vitest.mjs");
  return {
    root,
    git: (args) => {
      const done = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
      return { status: done.status, stdout: done.stdout ?? "" };
    },
    related: (paths) => resolveRelated(paths, root),
    references: () => scanReferences(root),
    vitest: (args) => {
      const done = spawnSync(process.execPath, [vitestBin, ...args], { cwd: root, stdio: "inherit" });
      return done.error ? { status: null, error: done.error } : { status: done.status, signal: done.signal };
    },
    groups: GROUPS,
    projects: [UNIT_PROJECT, ...Object.keys(GROUPS)],
    out: (line) => console.log(line),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(process.argv.slice(2), realDeps());
}
