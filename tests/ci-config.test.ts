/**
 * The test groups are defined once, in vitest.config.ts's GROUPS table. Check that the CI matrix
 * names exactly those projects, that the unit job runs the project for every file no group names,
 * and that the groups partition the test files: no file in two groups, no named file missing, every
 * file on disk covered. Also that each heavy job runs its project by its group name, that only the
 * non-browser heavy jobs install uv, and that the checks job validates OpenSpec.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BROWSER_PREFIX, GROUPS } from "../vitest.config.js";

const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const packageScripts = JSON.parse(readFileSync("package.json", "utf8")).scripts as Record<string, string>;
const matrixGroups = [...workflow.matchAll(/- group: (\S+)/g)].map((m) => m[1]!).sort();

const named: string[] = Object.values(GROUPS).flat();
const onDisk = readdirSync("tests")
  .filter((f) => f.endsWith(".test.ts"))
  .map((f) => `tests/${f}`)
  .sort();

describe("CI test groups", () => {
  it("has a matrix group for every group, and no others", () => {
    expect(matrixGroups).toEqual(Object.keys(GROUPS).sort());
  });

  it("runs the unit project, which holds every file no group names, in its own job", () => {
    expect(packageScripts["test:unit"]).toBe("vitest run --project unit");
    expect(workflow).toMatch(/^ {2}unit:\n(?:.*\n)*? {6}- run: npm run test:unit$/m);
    expect(Object.keys(GROUPS)).not.toContain("unit");
  });

  it("runs each heavy job's project by its group name", () => {
    expect(workflow).toContain("- run: npm test -- --passWithNoTests --project ${{ matrix.group }}");
    expect(workflow).not.toMatch(/matrix\.args|^\s+args:/m);
  });

  it("installs uv for every heavy job but the browser ones", () => {
    expect(workflow).toMatch(
      new RegExp(
        `- if: \\$\\{\\{ !startsWith\\(matrix\\.group, '${BROWSER_PREFIX}'\\) \\}\\}\\n {8}uses: astral-sh/setup-uv@`,
      ),
    );
  });

  it("validates every OpenSpec spec and change in the checks job", () => {
    // The span stops at the next job header, so the step must sit in checks, not a later job.
    const inChecks = /^ {2}checks:\n(?:(?! {2}\S).*\n)*? {6}- run: npx openspec validate --all$/m;
    expect(workflow).toMatch(inChecks);
    expect("  checks:\n    steps: []\n  unit:\n    steps:\n      - run: npx openspec validate --all\n").not.toMatch(
      inChecks,
    );
  });

  it("fails the checks job when docs/superpowers/ files are committed", () => {
    const inChecks =
      /^ {2}checks:\n(?:(?! {2}\S).*\n)*? {6}- run: \|\n(?: {10}.*\n)*? {10}files=\$\(git ls-files -- 'docs\/superpowers'\)$/m;
    expect(workflow).toMatch(inChecks);
    expect(
      "  checks:\n    steps: []\n  unit:\n    steps:\n      - run: |\n          files=$(git ls-files -- 'docs/superpowers')\n",
    ).not.toMatch(inChecks);
  });

  it("validates every IFC uncached, for every job (elm-99)", () => {
    // Workflow-level env, at column 0, so no job can leave it out.
    expect(workflow).toMatch(/^env:\n {2}ELMSTEAD_NO_VALIDATE_CACHE: "1"$/m);
  });

  it("names no file twice, and only files that exist", () => {
    expect(named.length).toBe(new Set(named).size);
    expect(named.filter((f) => !existsSync(f))).toEqual([]);
  });

  it("covers every test file exactly once: the named groups plus unit", () => {
    const unit = onDisk.filter((f) => !named.includes(f));
    expect([...named, ...unit].sort()).toEqual(onDisk);
  });
});
