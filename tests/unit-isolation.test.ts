/**
 * The unit project runs every test file no group names, with no browser, uv or CLI subprocess
 * (openspec/specs/test-grouping: "Unit excludes heavy files"). Most of that is enforced where it
 * happens, not by reading source: the unit project points Playwright at no browsers
 * (UNIT_NO_BROWSER in vitest.config.ts), so a unit file that launches Chromium by any route fails,
 * and CI's unit job has no uv, so one that runs IfcOpenShell fails there. What neither catches is a
 * CLI subprocess, which works, only slowly: so this checks that no unit file takes `run` or `CLI`
 * from tests/support/cli.ts (`runHere`, beside them, runs the CLI in this process).
 */
import { readFileSync, readdirSync } from "node:fs";
import { sep } from "node:path";
import { describe, expect, it } from "vitest";
import { GROUPS, UNIT_NO_BROWSER } from "../vitest.config.js";
import { UNGROUPED_BROWSER_FILE, launchChromium } from "./support/chromium.js";

/** The names a source takes from tests/support/cli.ts that run the CLI in a subprocess. */
export function cliSubprocessImports(source: string): string[] {
  const clauses = source.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s*from\s*["'](?:\.\.?\/)+support\/cli\.js["']/g);
  return [...clauses].flatMap(([, typeOnly, names]) =>
    typeOnly
      ? []
      : names!
          .split(",")
          .map((n) => n.trim())
          .filter((n) => !n.startsWith("type "))
          .map((n) => n.split(/\s+as\s+/)[0]!.trim())
          .filter((n) => n === "run" || n === "CLI"),
  );
}

const SELF = "tests/unit-isolation.test.ts";
const named: string[] = Object.values(GROUPS).flat();
// Every test file under tests/, at any depth, as the unit project's `tests/**/*.test.ts` takes them.
const unitFiles = readdirSync("tests", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".test.ts"))
  .map((f) => `tests/${f.split(sep).join("/")}`)
  .filter((f) => !named.includes(f))
  .sort();

describe("the unit project", () => {
  it("has no browser, so a unit file that launches Chromium fails and names the fix", async () => {
    expect(process.env.PLAYWRIGHT_BROWSERS_PATH).toBe(UNIT_NO_BROWSER);
    await expect(launchChromium()).rejects.toThrow(UNGROUPED_BROWSER_FILE);
  });

  it("runs no file that runs the CLI in a subprocess", () => {
    expect(unitFiles).toContain(SELF);
    // This file is left out: its fixtures below are the very imports the check looks for.
    const heavy = unitFiles
      .filter((file) => file !== SELF)
      .flatMap((file) =>
        cliSubprocessImports(readFileSync(file, "utf8")).map(
          (name) => `${file} imports ${name} from tests/support/cli.ts: give it a group in vitest.config.ts`,
        ),
      );
    expect(heavy).toEqual([]);
  });
});

describe("cliSubprocessImports", () => {
  it("finds run and CLI, renamed or not, but not runHere or a type", () => {
    expect(cliSubprocessImports(`import { dirs, output, run, useCli } from "./support/cli.js";`)).toEqual(["run"]);
    expect(cliSubprocessImports(`import { CLI as entry } from "../support/cli.js";`)).toEqual(["CLI"]);
    expect(cliSubprocessImports(`import { output, runHere, type Result } from "./support/cli.js";`)).toEqual([]);
    expect(cliSubprocessImports(`import type { Result } from "./support/cli.js";`)).toEqual([]);
    expect(cliSubprocessImports(`import { run } from "./support/other.js";`)).toEqual([]);
  });
});
