/**
 * The CLI in a real subprocess, `tsx` and all: the whole of a build (IFC, round-trip, IfcOpenShell),
 * the missing-Chromium warning, and a revision's 3D and Diff snapshots, each a real render. What the
 * CLI decides is tested in this process, in cli-run.test.ts and cli-run-revisions.test.ts.
 */
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dirs, output, run, tempOut, useCli } from "./support/cli.js";

useCli();

describe("CLI", () => {
  it("builds a valid model into ELMSTEAD_OUT_DIR, and checks the IFC", () => {
    const r = run(["build", "models/examples/example-cottage"]);
    expect(r.status).toBe(0);
    expect(r.files).toEqual([
      "example-cottage.building.json",
      "example-cottage.constraints.json",
      "example-cottage.ifc",
    ]);
    expect(r.stdout).toContain("geom    ");
    expect(r.stdout).toMatch(/valid   .*example-cottage\.ifc: 0 errors/);
  }, 120_000);

  it("warns and keeps the plans when Chromium is missing", () => {
    const browsers = mkdtempSync(join(tmpdir(), "elmstead-no-chromium-"));
    dirs.push(browsers);
    const r = run(["all", "models/examples/example-cottage"], { PLAYWRIGHT_BROWSERS_PATH: browsers });
    expect(r.status).toBe(0);
    expect(output(r)).toContain("3D snapshots skipped: Chromium missing");
    expect(r.files).toContain("example-cottage.storey-ground.plan.png");
    expect(r.files.some((f) => f.includes(".3d-"))).toBe(false);
  }, 120_000);

  it("snapshots a revision in Diff mode too, once its base is built, and names every picture after it", () => {
    // Each render writes ten 3D pictures, so this is the one real render of a revision.
    const env = { ELMSTEAD_OUT_DIR: tempOut() };
    expect(run(["build", "tests/fixtures/revised"], env).status).toBe(0);
    const r = run(["all", "tests/fixtures/revised/revisions/lean-to"], env);
    expect(r.status, output(r)).toBe(0);
    expect(output(r)).not.toContain("WARNING");
    expect(output(r)).toContain("snap    revised@lean-to: 5 views, 1 page load");
    expect(output(r)).toContain("snap    revised@lean-to: 5 diff views, 1 page load");
    const files = readdirSync(env.ELMSTEAD_OUT_DIR);
    expect(files).toContain("revised@lean-to.storey-ground.plan.svg");
    for (const view of ["sw", "se", "ne", "nw", "top"]) {
      expect(files).toContain(`revised@lean-to.3d-${view}.png`);
      expect(files).toContain(`revised@lean-to.3d-diff-${view}.png`);
    }
  }, 300_000);
});
