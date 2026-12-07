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
import { GROUPS } from "../vitest.config.js";
import { resolveRelated, scanReferences } from "./test-routes.js";
import { routeOneCandidates, selectGroups, type Changed, type Selection } from "./test-scope.js";

export interface GitResult {
  readonly status: number | null;
  readonly stdout: string;
}

export interface Deps {
  readonly root: string;
  /** Run git in the repository root with this argument array. */
  readonly git: (args: readonly string[]) => GitResult;
  readonly related: (paths: readonly string[]) => Promise<Map<string, string[]>>;
  readonly references: () => Map<string, string[]>;
  /** Run vitest with these arguments. `status` is its exit code, or null when it could not start. */
  readonly vitest: (args: readonly string[]) => { readonly status: number | null; readonly error?: Error };
  readonly groups: Readonly<Record<string, readonly string[]>>;
  readonly out: (line: string) => void;
}

export interface Options {
  readonly base: string | undefined;
  readonly dryRun: boolean;
}

export const USAGE = "usage: npm run test:changed -- [--base <ref>] [--dry-run]";

export function parseArgs(argv: readonly string[]): Options | undefined {
  let base: string | undefined;
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? "";
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--base") {
      base = argv[++i];
      if (base === undefined) return undefined;
    } else if (arg.startsWith("--base=")) base = arg.slice("--base=".length);
    else return undefined;
  }
  return { base, dryRun };
}

export interface Plan {
  /** The commit the diff is against, when there is one. */
  readonly base: string | undefined;
  readonly changed: readonly Changed[];
  readonly selection: Selection;
}

const everything = (deps: Deps, reason: string, base?: string, changed: readonly Changed[] = []): Plan => ({
  base,
  changed,
  selection: { groups: Object.keys(deps.groups), reasons: {}, everything: [reason] },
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
          : `--base ${JSON.stringify(ref)} is not a commit`,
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

export async function plan(deps: Deps, options: Options): Promise<Plan> {
  const base = resolveBase(deps, options.base);
  if ("problem" in base) return everything(deps, base.problem);

  const tracked = deps.git(["diff", "--name-status", "-z", "--no-renames", base.sha]);
  const listed = tracked.status === 0 ? parseNameStatus(tracked.stdout) : undefined;
  const untracked = deps.git(["ls-files", "--others", "--exclude-standard", "-z"]);
  if (listed === undefined || untracked.status !== 0) {
    return everything(deps, "git could not list the changed files", base.sha);
  }
  const added = untracked.stdout
    .split("\0")
    .filter(Boolean)
    .map((path) => ({ path, deleted: false }));
  const seen = new Set<string>();
  const changed = [...listed, ...added].filter(({ path }) => !seen.has(path) && seen.add(path));

  const candidates = routeOneCandidates(changed, deps.groups);
  const related = candidates.length > 0 ? await deps.related(candidates) : new Map<string, string[]>();
  const selection = selectGroups(changed, { groups: deps.groups, references: deps.references(), related });
  return { base: base.sha, changed, selection };
}

export function summary(result: Plan): string[] {
  const { base, changed, selection } = result;
  const lines = [`test:changed  base ${base ? base.slice(0, 10) : "unknown"}, ${changed.length} changed file(s)`];
  if (changed.length > 0)
    lines.push(`  changed: ${changed.map(({ path, deleted }) => (deleted ? `${path} (deleted)` : path)).join(", ")}`);
  else if (base) lines.push("  the diff is empty: nothing changed since the base");
  lines.push("  unit: always");
  if (selection.everything.length > 0) {
    lines.push("  every group, because:", ...selection.everything.map((line) => `    ${line}`));
    return lines;
  }
  if (selection.groups.length === 0) lines.push("  no heavy group");
  for (const group of selection.groups) {
    lines.push(`  ${group}:`, ...(selection.reasons[group] ?? []).map((line) => `    ${line}`));
  }
  return lines;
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

  const projects = ["unit", ...result.selection.groups];
  const known = new Set(["unit", ...Object.keys(GROUPS)]);
  const unknown = projects.filter((name) => !known.has(name));
  if (unknown.length > 0) {
    deps.out(`test:changed  no such project: ${unknown.join(", ")}`);
    return 1;
  }
  const started = deps.vitest(["run", ...projects.flatMap((name) => ["--project", name])]);
  if (started.status === null) {
    deps.out(`test:changed  could not start vitest: ${started.error?.message ?? "no exit status"}`);
    return 1;
  }
  return started.status;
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
      return done.error ? { status: null, error: done.error } : { status: done.status };
    },
    groups: GROUPS,
    out: (line) => console.log(line),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run(process.argv.slice(2), realDeps());
}
