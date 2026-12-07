/**
 * The test groups are defined once, in vitest.config.ts's GROUPS table. Check that the CI matrix
 * names exactly those projects, that the unit job runs the project for every file no group names,
 * and that the groups partition the test files: no file in two groups, no named file missing, every
 * file on disk covered.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS } from "../vitest.config.js";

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

  it("names no file twice, and only files that exist", () => {
    expect(named.length).toBe(new Set(named).size);
    expect(named.filter((f) => !existsSync(f))).toEqual([]);
  });

  it("covers every test file exactly once: the named groups plus unit", () => {
    const unit = onDisk.filter((f) => !named.includes(f));
    expect([...named, ...unit].sort()).toEqual(onDisk);
  });
});
