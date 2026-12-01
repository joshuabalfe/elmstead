/** The CLI's --report=<file>: one JSON report per run, whatever the outcome. See cli.test.ts. */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Report } from "../src/backend/cli/report.js";
import { dirs, run, useCli } from "./support/cli.js";

useCli();

/** Runs the CLI with and without --report, returning both results and the report. */
function withReport(args: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-report-"));
  dirs.push(dir);
  const file = join(dir, "nested", "report.json");
  const plain = run(args);
  const reported = run([...args, `--report=${file}`]);
  return { plain, reported, report: JSON.parse(readFileSync(file, "utf8")) as Report };
}

describe("CLI --report", () => {
  it("reports a passing build, printing and exiting as without the flag", () => {
    const { plain, reported, report } = withReport(["build", "models/examples/example-cottage"]);
    expect(reported.status).toBe(0);
    expect(reported.stdout).toBe(plain.stdout.replaceAll(plain.out, reported.out));
    expect(report).toMatchObject({
      command: "build",
      model: "models/examples/example-cottage",
      name: "example-cottage",
      passed: true,
    });
    expect(report.issues.filter((i) => i.level === "ERROR")).toEqual([]);
  }, 240_000);

  it("lists each constraint of a base model with its definition, and writes nothing to out/ for check", () => {
    const { reported, report } = withReport(["check", "models/examples/example-cottage"]);
    expect(reported.files).toEqual([]);
    expect(report.constraints).toMatchObject({
      file: "models/examples/example-cottage/constraints.ts",
      met: 6,
      total: 6,
    });
    expect(report.constraints.constraints).toHaveLength(6);
    const width = report.constraints.constraints.find((c) => c.id === "living-width");
    expect(width).toMatchObject({ id: "living-width", met: true, constraint: { id: "living-width", distance: 3550 } });
    expect(report.constraints.revision).toBeUndefined();
  });

  it("reports a model that fails to load, exiting 1", () => {
    const { reported, report } = withReport(["check", "tests/fixtures/bad-component.ts"]);
    expect(reported.status).toBe(1);
    expect(report.passed).toBe(false);
    expect(report.issues.some((i) => i.level === "ERROR")).toBe(true);
  });

  it("reports an unexpected failure with the ERROR it printed", () => {
    const { reported, report } = withReport(["build", "tests/fixtures/zero-length-wall.ts"]);
    expect(reported.status).toBe(1);
    expect(report.passed).toBe(false);
    const error = report.issues.find((i) => i.level === "ERROR");
    expect(error).toBeDefined();
    expect(reported.stdout).toContain(error!.message);
  });

  it("lists a revision's removed and replaced base constraints", () => {
    const { report } = withReport(["check", "tests/fixtures/revised/revisions/wide-window-revised"]);
    expect(report.constraints.revision).toEqual({
      ownFile: "tests/fixtures/revised/revisions/wide-window-revised/constraints.ts",
      removed: ["living-corner-to-window"],
      replaced: ["living-window-width"],
      added: 1,
    });
  });

  it("says there is no constraints file for a model without one", () => {
    const { report } = withReport(["check", "tests/fixtures/unconstrained.ts"]);
    expect(report.passed).toBe(true);
    expect(report.constraints).toEqual({ file: null, met: 0, total: 0, constraints: [] });
  });

  it("refuses --report with no file", () => {
    const r = run(["check", "models/examples/example-cottage", "--report="]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("--report needs a file");
  });
});
