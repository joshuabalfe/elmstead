/**
 * Which heavy groups a changed file selects (scripts/test-scope.ts): each rule row, the union of
 * overlapping rows, the no-effect list, the fallback, and the consistency checks on the rule table
 * against the config, the tracked files and CI's `scope` job.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BROWSER_PREFIX, GROUPS } from "../vitest.config.js";
import { scanReferences } from "../scripts/test-routes.js";
import {
  NO_EFFECT,
  RULES,
  checkRules,
  isNoEffect,
  referenceKeys,
  routeOneCandidates,
  rulesSelectEverything,
  selectGroups,
  type Changed,
  type Rule,
} from "../scripts/test-scope.js";

const heavy = Object.keys(GROUPS);
const browser = heavy.filter((name) => name.startsWith(BROWSER_PREFIX));
const none = new Map<string, readonly string[]>();

const edit = (path: string): Changed => ({ path, deleted: false });
const gone = (path: string): Changed => ({ path, deleted: true });
const select = (
  changed: Changed[],
  routes: { references?: Map<string, string[]>; related?: Map<string, string[]> } = {},
) => selectGroups(changed, { groups: GROUPS, references: routes.references ?? none, related: routes.related ?? none });

describe("rules", () => {
  it("a viewer-only change selects every browser group and ifc-validation, not subprocess-cli", () => {
    const { groups, unclassified } = select([edit("src/frontend/scene/billboard.ts")]);
    expect(groups.sort()).toEqual([...browser, "ifc-validation"].sort());
    expect(unclassified).toEqual([]);
  });

  it("src/shared selects every browser group, subprocess-cli and ifc-validation", () => {
    expect(select([edit("src/shared/schema/schema.ts")]).groups.sort()).toEqual(
      [...browser, "subprocess-cli", "ifc-validation"].sort(),
    );
  });

  it("src/backend selects subprocess-cli alone", () => {
    expect(select([edit("src/backend/render/index.ts")]).groups).toEqual(["subprocess-cli"]);
  });

  it("overlapping rows union: src/backend/ifc is both the IFC rule and the backend rule", () => {
    const { groups, reasons } = select([edit("src/backend/ifc/writer.ts")]);
    expect(groups.sort()).toEqual(["ifc-validation", "subprocess-cli"]);
    expect(reasons["subprocess-cli"]).toHaveLength(2);
  });

  it("validator/ selects the IFC and CLI groups", () => {
    expect(select([edit("validator/validate.py")]).groups.sort()).toEqual(["ifc-validation", "subprocess-cli"]);
  });

  it.each(["scripts/watch.ts", "scripts/watch-queue.ts", "scripts/watch-targets.ts"])(
    "%s selects ifc-validation, which runs the watcher in a subprocess, even when only unit tests import it",
    (path) => {
      const related = new Map([[path, ["tests/watch-queue.test.ts"]]]);
      expect(select([edit(path)], { related }).groups).toEqual(["ifc-validation"]);
    },
  );

  it.each(["package.json", "package-lock.json", "vitest.config.ts", "tsconfig.json", ".github/workflows/ci.yml"])(
    "%s selects every heavy group, as a rule and not as a fallback",
    (path) => {
      const { groups, unclassified } = select([edit(path)]);
      expect(groups.sort()).toEqual([...heavy].sort());
      expect(unclassified).toEqual([]);
    },
  );
});

describe("test files", () => {
  it("a changed test file selects the group that names it", () => {
    expect(select([edit("tests/viewer-roof.test.ts")]).groups).toEqual(["browser-roof"]);
  });

  it("a changed unit test selects no heavy group and is not unclassified", () => {
    const { groups, unclassified } = select([edit("tests/schema.test.ts")]);
    expect(groups).toEqual([]);
    expect(unclassified).toEqual([]);
  });

  it("a deleted test file is unclassified", () => {
    expect(select([gone("tests/schema.test.ts")]).unclassified).toHaveLength(1);
  });
});

describe("snapshots", () => {
  it("a changed snapshot is classified and selects no heavy group", () => {
    expect(select([edit("tests/__snapshots__/render.plan.svg")])).toEqual({
      groups: [],
      reasons: {},
      unclassified: [],
    });
  });

  it("holds only while no heavy test reads a snapshot", () => {
    const users = Object.values(GROUPS)
      .flat()
      .filter((file) =>
        /toMatchSnapshot|toMatchFileSnapshot|toMatchInlineSnapshot|__snapshots__/.test(readFileSync(file, "utf8")),
      );
    expect(users).toEqual([]);
  });
});

describe("no change and documentation", () => {
  it("no changed file selects no heavy group", () => {
    expect(select([])).toEqual({ groups: [], reasons: {}, unclassified: [] });
  });

  it.each(["docs/modelling.md", "openspec/specs/x/spec.md", ".agents/skills/x/SKILL.md", "README.md"])(
    "%s selects nothing and is not unclassified",
    (path) => {
      expect(isNoEffect(path)).toBe(true);
      expect(select([edit(path)])).toEqual({ groups: [], reasons: {}, unclassified: [] });
    },
  );

  it("documentation a heavy test names by path still selects that group", () => {
    const references = new Map([["openspec/specs", ["tests/openspec.test.ts", "tests/viewer-roof.test.ts"]]]);
    expect(select([edit("openspec/specs/x/spec.md")], { references }).groups).toEqual(["browser-roof"]);
  });

  it("Markdown below the root is not documentation", () => {
    expect(isNoEffect("src/notes.md")).toBe(false);
    expect(isNoEffect("models/elmstead/README.md")).toBe(false);
    expect(select([edit("models/elmstead/README.md")]).unclassified).toHaveLength(1);
  });
});

describe("references and imports", () => {
  it("a directory a test names selects its group for any file below it", () => {
    const references = new Map([["models/elmstead", ["tests/plan-vs-3d-elmstead.test.ts"]]]);
    const { groups, reasons } = select([edit("models/elmstead/ground/walls.ts")], { references });
    expect(groups).toEqual(["browser-plan-vs-3d"]);
    expect(reasons["browser-plan-vs-3d"]).toEqual([
      "models/elmstead/ground/walls.ts: named by tests/plan-vs-3d-elmstead.test.ts",
    ]);
  });

  it("a single segment is too broad to name anything", () => {
    expect(referenceKeys("models/elmstead/ground/walls.ts")).toEqual([
      "models/elmstead/ground/walls.ts",
      "models/elmstead/ground",
      "models/elmstead",
    ]);
    expect(referenceKeys("models/a.ts")).toEqual(["models/a.ts"]);
  });

  it("a file a heavy test imports selects that test's group", () => {
    const related = new Map([["tests/support/viewer-page.ts", ["tests/snapshot.test.ts", "tests/schema.test.ts"]]]);
    expect(select([edit("tests/support/viewer-page.ts")], { related }).groups).toEqual(["ifc-validation"]);
  });

  it("a file only a unit test imports is classified and selects no heavy group", () => {
    const related = new Map([["scripts/some-helper.ts", ["tests/schema.test.ts"]]]);
    expect(select([edit("scripts/some-helper.ts")], { related })).toEqual({
      groups: [],
      reasons: {},
      unclassified: [],
    });
  });

  it("looks up an import only for a file that still exists", () => {
    // The lookup would classify it if it were made: only the deleted flag keeps it unclassified.
    const related = new Map([["scripts/x.ts", ["tests/snapshot.test.ts"]]]);
    expect(select([gone("scripts/x.ts")], { related }).unclassified).toHaveLength(1);
    expect(select([edit("scripts/x.ts")], { related }).groups).toEqual(["ifc-validation"]);
  });
});

describe("the fallback selects everything", () => {
  it("a file no rule, import or reference classifies", () => {
    const { groups, unclassified } = select([edit("scripts/brand-new.ts")]);
    expect(groups).toEqual(heavy);
    expect(unclassified).toEqual(["scripts/brand-new.ts: no rule, import or reference"]);
  });

  it("a deleted file no rule or reference names", () => {
    const { groups, unclassified } = select([gone("models/elmstead/ground/old.ts")]);
    expect(groups).toEqual(heavy);
    expect(unclassified[0]).toMatch(/deleted/);
  });

  it("a deleted file a rule matches is classified", () => {
    const { groups, unclassified } = select([gone("src/backend/render/old.ts")]);
    expect(groups).toEqual(["subprocess-cli"]);
    expect(unclassified).toEqual([]);
  });

  it("a deleted file a test named by path is classified", () => {
    const references = new Map([["models/elmstead", ["tests/plan-vs-3d-elmstead.test.ts"]]]);
    const { groups, unclassified } = select([gone("models/elmstead/ground/old.ts")], { references });
    expect(groups).toEqual(["browser-plan-vs-3d"]);
    expect(unclassified).toEqual([]);
  });

  it.each(["../elsewhere/x.ts", "/etc/passwd", ".."])("a path outside the repository: %s", (path) => {
    const { groups, unclassified } = select([edit(path)]);
    expect(groups).toEqual(heavy);
    expect(unclassified).toEqual([`${path}: outside the repository`]);
  });

  it("reports the rules, not the fallback, when they already selected every group", () => {
    const { groups, unclassified, reasons } = select([
      edit("package.json"),
      edit("scripts/imported-by-a-unit-test.ts"),
    ]);
    expect(groups).toEqual(heavy);
    expect(unclassified).toEqual([]);
    expect(reasons["browser-roof"]).toEqual(["package.json: rule package.json"]);
  });

  it("one unclassified file widens a run the other files narrowed", () => {
    const { groups } = select([edit("tests/viewer-roof.test.ts"), edit("scripts/brand-new.ts")]);
    expect(groups).toEqual(heavy);
  });
});

describe("routeOneCandidates", () => {
  it("lists existing files that are not documentation", () => {
    expect(routeOneCandidates([edit("scripts/a.ts"), gone("scripts/b.ts"), edit("docs/c.md")], GROUPS)).toEqual([
      "scripts/a.ts",
    ]);
  });

  it("is empty when the rules already select every heavy group", () => {
    expect(routeOneCandidates([edit("package.json"), edit("scripts/a.ts")], GROUPS)).toEqual([]);
  });
});

describe("scripts a heavy test runs in a subprocess", () => {
  // The import graph stops at a subprocess, so every local module such a script imports needs a rule
  // (or a test naming it). This is the check that would have caught scripts/watch-queue.ts.
  const references = scanReferences();
  const groupOf = new Map<string, string>(
    Object.entries(GROUPS).flatMap(([name, files]) => files.map((file) => [file, name] as const)),
  );
  const localImports = (file: string): string[] =>
    [...readFileSync(file, "utf8").matchAll(/from "\.\/([\w-]+)\.js"/g)].map((match) => `scripts/${match[1]}.ts`);
  const closure = (file: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const next of localImports(file)) closure(next, seen);
    return seen;
  };
  const spawned = [...references].filter(
    ([path, tests]) => /^scripts\/[\w-]+\.ts$/.test(path) && tests.some((test) => groupOf.has(test)),
  );

  it("finds the watcher among them, or the check below is vacuous", () => {
    expect(spawned.map(([path]) => path)).toContain("scripts/watch.ts");
  });

  it.each(spawned)("%s: every module it imports selects the groups of the tests that run it", (script, tests) => {
    const wanted = new Set(tests.flatMap((test) => groupOf.get(test) ?? []));
    for (const file of closure(script)) {
      const { groups } = selectGroups([edit(file)], { groups: GROUPS, references: none, related: none });
      expect(
        [...wanted].filter((group) => !groups.includes(group)),
        file,
      ).toEqual([]);
    }
  });
});

describe("rulesSelectEverything", () => {
  it("is true when the rules together reach every group, and false otherwise", () => {
    expect(rulesSelectEverything([edit("package.json")], GROUPS)).toBe(true);
    expect(rulesSelectEverything([edit("src/frontend/a.ts"), edit("src/backend/b.ts")], GROUPS)).toBe(true);
    expect(rulesSelectEverything([edit("src/frontend/a.ts")], GROUPS)).toBe(false);
    expect(rulesSelectEverything([], GROUPS)).toBe(false);
  });
});

describe("the rule table", () => {
  const tracked = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);

  it("is consistent with the config and the tracked files", () => {
    expect(checkRules(RULES, GROUPS, tracked)).toEqual([]);
  });

  it("flags a rule that names a group the config does not define", () => {
    // @ts-expect-error a group that is not in the config is a compile error, and a failed check
    const rules: Rule[] = [...RULES, { pattern: "src/", groups: ["no-such-group"] }];
    expect(checkRules(rules, GROUPS, tracked)).toEqual(["rule src/: target no-such-group is not a group"]);
  });

  it("flags a rule that matches no tracked file", () => {
    const rules: Rule[] = [...RULES, { pattern: "src/deleted-directory/", groups: ["browser-roof"] }];
    expect(checkRules(rules, GROUPS, tracked)).toEqual(["rule src/deleted-directory/: matches no tracked file"]);
  });

  it("flags a heavy group no rule reaches, and does not count the all target", () => {
    const groups = { ...GROUPS, "brand-new-group": ["tests/x.test.ts"] };
    expect(checkRules(RULES, groups, tracked)).toEqual(["group brand-new-group: no rule selects it"]);
  });

  it("flags a browser wildcard with no browser group", () => {
    const only = { "ifc-validation": GROUPS["ifc-validation"] };
    const rules: Rule[] = [{ pattern: "src/frontend/", groups: ["browser-*"] }];
    expect(checkRules(rules, only, tracked)).toEqual([
      "rule src/frontend/: target browser-* is not a group",
      "group ifc-validation: no rule selects it",
    ]);
  });
});

describe("the no-effect list against CI's scope job", () => {
  const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
  const pattern = /grep -qvE '([^']+)'/.exec(workflow)?.[1];

  it("finds the pattern CI uses to skip the heavy groups", () => {
    expect(pattern).toBeDefined();
  });

  it("treats everything the no-effect list matches as documentation too", () => {
    const docsOnly = new RegExp(pattern ?? "(?!)");
    const files = execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean);
    const sample = ["docs/a.png", "README.md", "openspec/x/y.json", ".agents/skills/z/SKILL.md"];
    const wider = [...files, ...sample].filter((file) => isNoEffect(file) && !docsOnly.test(file));
    expect(wider).toEqual([]);
  });

  it("names the same directories as the list", () => {
    expect(
      NO_EFFECT.filter((entry) => entry.endsWith("/")).every((dir) => pattern?.includes(dir.replace(".", "\\."))),
    ).toBe(true);
  });
});
