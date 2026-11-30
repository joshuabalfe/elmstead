/**
 * The test groups are defined once, in vitest.config.ts's GROUPS table. Check that the CI matrix
 * names exactly those projects (plus rest), and that the groups partition the test files: no file
 * in two groups, no named file missing, every file on disk covered.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS } from "../vitest.config.js";

const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
const matrixGroups = [...workflow.matchAll(/- group: (\S+)/g)].map((m) => m[1]!).sort();

const named = Object.values(GROUPS).flat();
const onDisk = readdirSync("tests")
  .filter((f) => f.endsWith(".test.ts"))
  .map((f) => `tests/${f}`)
  .sort();

describe("CI test groups", () => {
  it("has a matrix group for every project, and no others", () => {
    expect(matrixGroups).toEqual([...Object.keys(GROUPS), "rest"].sort());
  });

  it("names no file twice, and only files that exist", () => {
    expect(named.length).toBe(new Set(named).size);
    expect(named.filter((f) => !existsSync(f))).toEqual([]);
  });

  it("covers every test file exactly once: the named groups plus rest", () => {
    const rest = onDisk.filter((f) => !named.includes(f));
    expect([...named, ...rest].sort()).toEqual(onDisk);
  });
});
