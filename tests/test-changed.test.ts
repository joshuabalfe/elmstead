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
import { GROUPS } from "../vitest.config.js";
import { parseNameStatus, plan, realDeps, run, type Deps } from "../scripts/test-changed.js";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0).filter((path) => path !== template)) rmSync(dir, { recursive: true, force: true });
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(template, { recursive: true, force: true });
});

const heavy = Object.keys(GROUPS);
const browser = heavy.filter((name) => name.startsWith("browser-"));

/** The base repository, built once: copying it is much cheaper than running git eight times a test. */
let template: string;
beforeAll(() => {
  // The developer's own git config must not reach these repositories: a global `commit.gpgsign` would
  // wait on a passphrase prompt, and a global ignore file or hooks path would change what is listed.
  vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");
  vi.stubEnv("GIT_CONFIG_SYSTEM", "/dev/null");
  template = mkdtempSync(join(tmpdir(), "elmstead-test-changed-template-"));
  dirs.push(template);
  const git = (...args: string[]) => execFileSync("git", ["-C", template, ...args], { encoding: "utf8" });
  const write = (path: string, text = "x\n") => {
    mkdirSync(dirname(join(template, path)), { recursive: true });
    writeFileSync(join(template, path), text);
  };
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

/** A copy of the base repository, on a work branch whose `origin/main` is the first commit. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-test-changed-"));
  dirs.push(dir);
  cpSync(template, dir, { recursive: true });
  const git = (...args: string[]) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  const write = (path: string, text = "x\n") => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  return { dir, git, write };
}

interface Spawned {
  calls: string[][];
  lines: string[];
}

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

const fresh = (): Spawned => ({ calls: [], lines: [] });

describe("gathering the changed files", () => {
  it("counts committed, uncommitted and untracked files, and not ignored ones", async () => {
    const { dir, git, write } = repo();
    write("src/backend/committed.ts");
    git("add", "-A");
    git("commit", "-q", "-m", "work");
    write("src/backend/a.ts", "edited\n");
    write("src/backend/untracked.ts");
    write("ignored.txt");
    const result = await plan(depsFor(dir, fresh()), { base: undefined, dryRun: true });
    expect(result.changed.map(({ path }) => path).sort()).toEqual([
      "src/backend/a.ts",
      "src/backend/committed.ts",
      "src/backend/untracked.ts",
    ]);
    expect(result.base).toBe(git("rev-parse", "origin/main").trim());
  });

  it("reports a deleted file as deleted and a rename as a delete plus an add", async () => {
    const { dir, git } = repo();
    git("rm", "-q", "docs/a.md");
    git("mv", "src/backend/a.ts", "src/backend/b.ts");
    const { changed } = await plan(depsFor(dir, fresh()), { base: undefined, dryRun: true });
    expect(changed).toEqual(
      expect.arrayContaining([
        { path: "docs/a.md", deleted: true },
        { path: "src/backend/a.ts", deleted: true },
        { path: "src/backend/b.ts", deleted: false },
      ]),
    );
  });

  it("takes the base from --base when it names a commit", async () => {
    const { dir, git, write } = repo();
    write("src/frontend/v.ts", "edited\n");
    git("commit", "-q", "-am", "edit");
    const head = git("rev-parse", "HEAD").trim();
    const result = await plan(depsFor(dir, fresh()), { base: "HEAD", dryRun: true });
    expect(result.base).toBe(head);
    expect(result.changed).toEqual([]);
  });
});

describe("selecting and running", () => {
  it("runs unit alone when git succeeds and lists no change, and says the diff is empty", async () => {
    const { dir } = repo();
    const spawned = fresh();
    expect(await run([], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([["run", "--project", "unit"]]);
    expect(spawned.lines.join("\n")).toMatch(/the diff is empty/);
  });

  it("runs one vitest process with every selected project for a viewer edit", async () => {
    const { dir, write } = repo();
    write("src/frontend/v.ts", "edited\n");
    const spawned = fresh();
    expect(await run([], depsFor(dir, spawned))).toBe(0);
    expect(spawned.calls).toEqual([
      ["run", ...["unit", ...browser, "ifc-validation"].flatMap((name) => ["--project", name])],
    ]);
  });

  it("runs unit alone for a documentation-only change", async () => {
    const { dir, write } = repo();
    write("docs/a.md", "edited\n");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.calls).toEqual([["run", "--project", "unit"]]);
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
  const everyProject = ["run", ...["unit", ...heavy].flatMap((name) => ["--project", name])];

  it.each(["no-such-ref", "a;b", "--output=/tmp/elmstead-hostile-base"])(
    "for a base that is not a commit: %s",
    async (base) => {
      const { dir } = repo();
      const spawned = fresh();
      expect(await run(["--base", base], depsFor(dir, spawned))).toBe(0);
      expect(spawned.calls).toEqual([everyProject]);
      expect(spawned.lines.join("\n")).toContain("is not a commit");
      expect(existsSync("/tmp/elmstead-hostile-base")).toBe(false);
      expect(existsSync(join(dir, "a;b"))).toBe(false);
    },
  );

  it("when there is no origin/main to merge with, and says so", async () => {
    const { dir, git } = repo();
    git("update-ref", "-d", "refs/remotes/origin/main");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.lines.join("\n")).toContain("cannot find the merge base");
    expect(spawned.calls[0]).toContain("ifc-validation");
  });

  it("when git exits non-zero, and does not read it as no change", async () => {
    const { dir } = repo();
    const real = realDeps(dir);
    const spawned = fresh();
    const failing = depsFor(dir, spawned, {
      git: (args) => (args[0] === "diff" ? { status: 128, stdout: "" } : real.git(args)),
    });
    await run([], failing);
    expect(spawned.lines.join("\n")).toContain("git could not list the changed files");
    expect(spawned.calls[0]).toContain("subprocess-cli");
  });

  it("when git prints a listing that cannot be parsed", async () => {
    const { dir } = repo();
    const real = realDeps(dir);
    const spawned = fresh();
    const garbled = depsFor(dir, spawned, {
      git: (args) => (args[0] === "diff" ? { status: 0, stdout: "M\0" } : real.git(args)),
    });
    await run([], garbled);
    expect(spawned.lines.join("\n")).toContain("git could not list the changed files");
  });

  it("for a file nothing classifies", async () => {
    const { dir, write } = repo();
    write("scripts/brand-new.ts");
    const spawned = fresh();
    await run([], depsFor(dir, spawned));
    expect(spawned.lines.join("\n")).toContain("scripts/brand-new.ts: no rule, import or reference");
    expect(spawned.calls[0]).toContain("ifc-validation");
  });
});

describe("the result", () => {
  it("exits with vitest's status", async () => {
    const { dir } = repo();
    const failing = depsFor(dir, fresh(), { vitest: () => ({ status: 1 }) });
    expect(await run([], failing)).toBe(1);
  });

  it("exits non-zero with a message when vitest cannot start", async () => {
    const { dir } = repo();
    const spawned = fresh();
    const code = await run(
      [],
      depsFor(dir, spawned, { vitest: () => ({ status: null, error: new Error("spawn ENOENT") }) }),
    );
    expect(code).toBe(1);
    expect(spawned.lines.join("\n")).toContain("could not start vitest: spawn ENOENT");
  });

  it("exits non-zero naming a selected group that is not a project of the config", async () => {
    const { dir, write } = repo();
    write("scripts/brand-new.ts");
    const spawned = fresh();
    const code = await run([], depsFor(dir, spawned, { groups: { ...GROUPS, "no-such-group": ["tests/x.test.ts"] } }));
    expect(code).toBe(1);
    expect(spawned.calls).toEqual([]);
    expect(spawned.lines.join("\n")).toContain("no such project: no-such-group");
  });

  it.each([["--bogus"], ["--base"]])("prints the usage and exits 2 for %s", async (...argv) => {
    const { dir } = repo();
    const spawned = fresh();
    expect(await run(argv, depsFor(dir, spawned))).toBe(2);
    expect(spawned.lines[0]).toMatch(/^usage:/);
    expect(spawned.calls).toEqual([]);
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
