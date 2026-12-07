/**
 * `npm run test:changed` (scripts/test-changed.ts) against a real temporary git repository, with the
 * import-graph and string-reference routes and the vitest spawn replaced: how the changed files are
 * gathered, what is selected, when everything is, and what the command returns.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BROWSER_PREFIX, GROUPS, UNIT_PROJECT } from "../vitest.config.js";
import {
  parseArgs,
  parseNameStatus,
  plan,
  realDeps,
  run,
  summary,
  type Deps,
  type Plan,
} from "../scripts/test-changed.js";

const heavy = Object.keys(GROUPS);
const browser = heavy.filter((name) => name.startsWith(BROWSER_PREFIX));
const projectArgs = (names: readonly string[]): string[] => ["run", ...names.flatMap((name) => ["--project", name])];
const everyProject = projectArgs([UNIT_PROJECT, ...heavy]);

/** Git and file helpers for the repository at `dir`. */
function helpers(dir: string) {
  return {
    git: (...args: string[]) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }),
    write: (path: string, text = "x\n") => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    },
  };
}

const dirs: string[] = [];
/** The base repository, built once: copying it is much cheaper than running git eight times a test. */
let template: string;

beforeAll(() => {
  // The developer's own git config must not reach these repositories: a global `commit.gpgsign` would
  // wait on a passphrase prompt, and a global ignore file or hooks path would change what is listed.
  vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");
  vi.stubEnv("GIT_CONFIG_SYSTEM", "/dev/null");
  template = mkdtempSync(join(tmpdir(), "elmstead-test-changed-template-"));
  const { git, write } = helpers(template);
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  write(".gitignore", "ignored.txt\n");
  write("src/backend/a.ts");
  write("src/frontend/v.ts");
  write("docs/a.md");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("switch", "-q", "-c", "work");
});

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(template, { recursive: true, force: true });
});

/** A copy of the base repository, on a work branch whose `origin/main` is the first commit. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-test-changed-"));
  dirs.push(dir);
  cpSync(template, dir, { recursive: true });
  return { dir, ...helpers(dir) };
}

interface Spawned {
  calls: string[][];
  lines: string[];
}

const fresh = (): Spawned => ({ calls: [], lines: [] });

function depsFor(dir: string, spawned: Spawned, over: Partial<Deps> = {}): Deps {
  return {
    ...realDeps(dir),
    related: async () => new Map(),
    references: () => new Map(),
    vitest: (args) => {
      spawned.calls.push([...args]);
      return { status: 0 };
    },
    out: (line) => spawned.lines.push(line),
    ...over,
  };
}

const noBase = { base: undefined, dryRun: true } as const;

describe("gathering the changed files", () => {
  it("counts committed, uncommitted and untracked files, and not ignored ones", async () => {
    const { dir, git, write } = repo();
    write("src/backend/committed.ts");
    git("add", "-A");
    git("commit", "-q", "-m", "work");
    write("src/backend/a.ts", "edited\n");
    write("src/backend/untracked.ts");
    write("ignored.txt");
    const result = await plan(depsFor(dir, fresh()), noBase);
    expect(result.changed?.map(({ path }) => path).sort()).toEqual([
      "src/backend/a.ts",
      "src/backend/committed.ts",
      "src/backend/untracked.ts",
    ]);
    expect(result.base).toBe(git("rev-parse", "origin/main").trim());
  });

  it("reports a deleted file as deleted and a rename as a delete plus an add, both classified", async () => {
    const { dir, git } = repo();
    git("rm", "-q", "docs/a.md");
    git("mv", "src/backend/a.ts", "src/backend/b.ts");
    const result = await plan(depsFor(dir, fresh()), noBase);
    expect([...(result.changed ?? [])].sort((a, b) => a.path.localeCompare(b.path))).toEqual([
      { path: "docs/a.md", deleted: true },
      { path: "src/backend/a.ts", deleted: true },
      { path: "src/backend/b.ts", deleted: false },
    ]);
    expect(result.selection.unclassified).toEqual([]);
    expect(result.selection.groups).toEqual(["subprocess-cli"]);
  });

  it("takes the base from --base when it names a commit", async () => {
    const { dir, git, write } = repo();
    write("src/frontend/v.ts", "edited\n");
    git("commit", "-q", "-am", "edit");
    const result = await plan(depsFor(dir, fresh()), { base: "HEAD", dryRun: true });
    expect(result.base).toBe(git("rev-parse", "HEAD").trim());
    expect(result.changed).toEqual([]);
  });

  it("counts a file that was deleted and then added back untracked as present", async () => {
    const { dir, git, write } = repo();
    git("rm", "-q", "--cached", "src/backend/a.ts");
    write("src/backend/a.ts", "back\n");
    const result = await plan(depsFor(dir, fresh()), noBase);
    expect(result.changed).toEqual([{ path: "src/backend/a.ts", deleted: false }]);
  });
});

describe("selecting and running", () => {
  it("runs unit alone when git succeeds and lists no change, and names the base commit", async () => {
    const { dir, git } = repo();
    const spawned = fresh();
    expect(await run([], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([projectArgs([UNIT_PROJECT])]);
    expect(spawned.lines[0]).toContain(git("rev-parse", "origin/main").trim().slice(0, 10));
    expect(spawned.lines.join("\n")).toContain("the diff is empty");
  });

  it("does not read the tests when there is nothing to select", async () => {
    const { dir } = repo();
    const references = vi.fn(() => new Map<string, string[]>());
    await run([], depsFor(dir, fresh(), { references }));
    expect(references).not.toHaveBeenCalled();
  });

  it("runs one vitest process with every selected project for a viewer edit", async () => {
    const { dir, write } = repo();
    write("src/frontend/v.ts", "edited\n");
    const spawned = fresh();
    expect(await run([], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([projectArgs([UNIT_PROJECT, ...browser, "ifc-validation"])]);
  });

  it("runs unit alone for a documentation-only change", async () => {
    const { dir, write } = repo();
    write("docs/a.md", "edited\n");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.calls).toEqual([projectArgs([UNIT_PROJECT])]);
  });

  it("prints the base, the files and the route behind each group, and the dry run starts nothing", async () => {
    const { dir, write } = repo();
    write("src/frontend/v.ts", "edited\n");
    const spawned = fresh();
    expect(await run(["--dry-run"], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([]);
    const text = spawned.lines.join("\n");
    expect(text).toMatch(/base [0-9a-f]{10}, 1 changed file/);
    expect(text).toContain("src/frontend/v.ts: rule src/frontend/");
    expect(text).toContain("ifc-validation:");
  });
});

describe("selecting everything", () => {
  it.each(["no-such-ref", "a;b"])("for a base that is not a commit: %s", async (base) => {
    const { dir } = repo();
    const spawned = fresh();
    expect(await run([`--base=${base}`], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([everyProject]);
    expect(spawned.lines.join("\n")).toContain("is not a commit");
    expect(existsSync(join(dir, "a;b"))).toBe(false);
  });

  it("for a base that looks like an option, which git must never see as one", async () => {
    const { dir } = repo();
    const hostile = join(dir, "hostile-output");
    const spawned = fresh();
    expect(await run([`--base=--output=${hostile}`], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([everyProject]);
    expect(spawned.lines.join("\n")).toContain("is not a commit");
    expect(existsSync(hostile)).toBe(false);
  });

  it("when there is no origin/main to merge with, and says so", async () => {
    const { dir, git } = repo();
    git("update-ref", "-d", "refs/remotes/origin/main");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.lines.join("\n")).toContain("cannot find the merge base");
    expect(spawned.calls).toEqual([everyProject]);
  });

  it.each([
    ["exits non-zero", { status: 128, stdout: "" }],
    ["prints a listing that cannot be parsed", { status: 0, stdout: "M\0" }],
  ])("when git %s, without calling it an empty diff", async (_name, diff) => {
    const { dir } = repo();
    const real = realDeps(dir);
    const spawned = fresh();
    await run([], depsFor(dir, spawned, { git: (args) => (args[0] === "diff" ? diff : real.git(args)) }));
    const text = spawned.lines.join("\n");
    expect(text).toContain("git could not list the changed files");
    expect(text).not.toContain("the diff is empty");
    expect(spawned.calls).toEqual([everyProject]);
  });

  it("for a file nothing classifies", async () => {
    const { dir, write } = repo();
    write("scripts/brand-new.ts");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.lines.join("\n")).toContain("scripts/brand-new.ts: no rule, import or reference");
    expect(spawned.calls).toEqual([everyProject]);
  });

  it.each([
    ["the import-graph lookup fails", { related: () => Promise.reject(new Error("vitest could not start")) }],
    [
      "reading the tests fails",
      {
        references: () => {
          throw new Error("EACCES");
        },
      },
    ],
  ] satisfies [string, Partial<Deps>][])("when %s, instead of crashing", async (_name, failing) => {
    const { dir, write } = repo();
    write("scripts/brand-new.ts");
    const spawned = fresh();
    expect(await run([], depsFor(dir, spawned, failing))).toBe(0);
    expect(spawned.lines.join("\n")).toContain("could not classify the changed files");
    expect(spawned.calls).toEqual([everyProject]);
  });
});

describe("the result", () => {
  it("exits with vitest's status", async () => {
    const { dir } = repo();
    expect(await run([], depsFor(dir, fresh(), { vitest: () => ({ status: 1 }) }))).toBe(1);
  });

  it("exits non-zero with a message when vitest cannot start", async () => {
    const { dir } = repo();
    const spawned = fresh();
    const vitest: Deps["vitest"] = () => ({ status: null, error: new Error("spawn ENOENT") });
    expect(await run([], depsFor(dir, spawned, { vitest }))).toBe(1);
    expect(spawned.lines.join("\n")).toContain("could not start vitest: spawn ENOENT");
  });

  it("exits non-zero, and says so, when vitest is killed by a signal", async () => {
    const { dir } = repo();
    const spawned = fresh();
    const vitest: Deps["vitest"] = () => ({ status: null, signal: "SIGTERM" });
    expect(await run([], depsFor(dir, spawned, { vitest }))).toBe(1);
    expect(spawned.lines.join("\n")).toContain("vitest was stopped by SIGTERM");
    expect(spawned.lines.join("\n")).not.toContain("could not start");
  });

  it("exits non-zero naming a selected group that is not a project of the config", async () => {
    const { dir, write } = repo();
    write("scripts/brand-new.ts");
    const spawned = fresh();
    const groups = { ...GROUPS, "no-such-group": ["tests/x.test.ts"] };
    expect(await run([], depsFor(dir, spawned, { groups }))).toBe(1);
    expect(spawned.calls).toEqual([]);
    expect(spawned.lines.join("\n")).toContain("no such project: no-such-group");
  });

  it.each([["--bogus"], ["--base"], ["--base", "--dry-run"], ["--dry-run", "extra"]])(
    "prints the usage and exits 2 for %j",
    async (...argv) => {
      const { dir } = repo();
      const spawned = fresh();
      expect(await run(argv, depsFor(dir, spawned))).toBe(2);
      expect(spawned.lines[0]).toMatch(/^usage:/);
      expect(spawned.calls).toEqual([]);
    },
  );
});

describe("parseArgs", () => {
  it.each([
    [[], { base: undefined, dryRun: false }],
    [["--dry-run"], { base: undefined, dryRun: true }],
    [["--base", "main"], { base: "main", dryRun: false }],
    [["--base=main", "--dry-run"], { base: "main", dryRun: true }],
    [["--base="], { base: "", dryRun: false }],
  ])("reads %j", (argv, expected) => {
    expect(parseArgs(argv)).toEqual(expected);
  });

  it.each([["--base", "-x"], ["--base"], ["--bogus"], ["main"]])("rejects %j", (...argv) => {
    expect(parseArgs(argv)).toBeUndefined();
  });
});

describe("summary", () => {
  const selection = (over: Partial<Plan["selection"]> = {}): Plan["selection"] => ({
    groups: [],
    reasons: {},
    unclassified: [],
    ...over,
  });

  it("marks a deleted file, and says there is no heavy group", () => {
    const lines = summary({
      base: "0123456789abcdef",
      changed: [
        { path: "a.ts", deleted: true },
        { path: "b.ts", deleted: false },
      ],
      selection: selection(),
    });
    expect(lines).toEqual([
      "test:changed  base 0123456789, 2 changed file(s)",
      "  changed: a.ts (deleted), b.ts",
      "  unit: always",
      "  no heavy group",
    ]);
  });

  it("lists each group with every reason, in order", () => {
    const lines = summary({
      base: "0123456789abcdef",
      changed: [{ path: "src/frontend/v.ts", deleted: false }],
      selection: selection({
        groups: ["browser-roof", "ifc-validation"],
        reasons: { "browser-roof": ["r1", "r2"], "ifc-validation": ["r3"] },
      }),
    });
    expect(lines.slice(3)).toEqual(["  browser-roof:", "    r1", "    r2", "  ifc-validation:", "    r3"]);
  });

  it("says every group, and why, when something is unclassified", () => {
    const lines = summary({ base: undefined, changed: [], selection: selection({ unclassified: ["why"] }) });
    expect(lines).toEqual([
      "test:changed  base unknown, 0 changed file(s)",
      "  unit: always",
      "  every group, because:",
      "    why",
    ]);
  });

  it("does not call an unlisted diff empty", () => {
    const lines = summary({
      base: "0123456789abcdef",
      changed: undefined,
      selection: selection({ unclassified: ["x"] }),
    });
    expect(lines[0]).toBe("test:changed  base 0123456789, changed files unknown");
    expect(lines[1]).toBe("  git could not list the changed files");
  });
});

describe("parseNameStatus", () => {
  it("reads NUL-separated status and path pairs, including a path with spaces and a newline", () => {
    expect(parseNameStatus("M\0a b.ts\0D\0c\nd.ts\0")).toEqual([
      { path: "a b.ts", deleted: false },
      { path: "c\nd.ts", deleted: true },
    ]);
  });

  it.each(["M\0", "M\0a.ts", "MM\0a.ts\0", "M\0\0"])("rejects %j", (text) => {
    expect(parseNameStatus(text)).toBeUndefined();
  });

  it("reads an empty listing as no change", () => {
    expect(parseNameStatus("")).toEqual([]);
  });
});
