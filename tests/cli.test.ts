/**
 * The CLI in a real subprocess, `tsx` and all: the whole of a build (IFC, round-trip, IfcOpenShell),
 * the missing-Chromium warning, and a revision's 3D and Diff snapshots, each a real render. What the
 * CLI decides is tested in this process, in cli-run.test.ts and cli-run-revisions.test.ts.
 */
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dirs, output, ROOT, run, tempOut, useCli } from "./support/cli.js";

useCli();

describe("CLI", () => {
  it("builds a valid model into ELMSTEAD_OUT_DIR, and checks the IFC", () => {
    // The cache is set on here, whatever the environment (CI turns it off), so the outputs are known.
    const r = run(["build", "models/examples/example-cottage", "--no-revisions"], { ELMSTEAD_NO_VALIDATE_CACHE: "0" });
    expect(r.status).toBe(0);
    expect(r.files).toEqual([
      ".validate-cache",
      "example-cottage.building.json",
      "example-cottage.constraints.json",
      "example-cottage.ifc",
    ]);
    expect(r.stdout).toContain("geom    ");
    expect(r.stdout).toMatch(/valid   .*example-cottage\.ifc: 0 errors, 0 warnings \(ifcopenshell\.validate\)$/m);
  }, 120_000);

  it("reuses a validation for the same IFC, still checks its geometry, and validates afresh without the cache (elm-99)", () => {
    const out = tempOut();
    const env = { ELMSTEAD_OUT_DIR: out, ELMSTEAD_NO_VALIDATE_CACHE: "0" };
    const args = ["build", "models/examples/example-cottage", "--no-revisions"];
    expect(run(args, env).status).toBe(0);
    const warm = run(args, env);
    expect(warm.status, output(warm)).toBe(0);
    expect(warm.stdout).toMatch(/^geom {4}.*example-cottage\.ifc: every element meshes/m);
    expect(warm.stdout).toMatch(
      /valid   .*example-cottage\.ifc: 0 errors, 0 warnings \(ifcopenshell\.validate, cached\)$/m,
    );
    const flag = run([...args, "--no-validate-cache"], env);
    expect(flag.status, output(flag)).toBe(0);
    expect(flag.stdout).toMatch(/\(ifcopenshell\.validate\)$/m);
    expect(flag.stdout).not.toContain("cached");
    const variable = run(args, { ...env, ELMSTEAD_NO_VALIDATE_CACHE: "1" });
    expect(variable.stdout).not.toContain("cached");
  }, 240_000);

  it("reports two models that refer to each other as a cycle, and builds neither", () => {
    // A project of two models, each the cottage with the other as context, so building one builds the other first.
    const project = mkdtempSync(join(tmpdir(), "elmstead-cycle-"));
    dirs.push(project);
    const cottage = join(ROOT, "models/examples/example-cottage/index.js");
    const helpers = join(ROOT, "src/backend/model/index.js");
    for (const [name, other] of [
      ["cycle-a", "cycle-b"],
      ["cycle-b", "cycle-a"],
    ] as const) {
      mkdirSync(join(project, "models", name), { recursive: true });
      writeFileSync(
        join(project, "models", name, "index.ts"),
        `import cottage from ${JSON.stringify(cottage)};
import { contextModel, mm, pt } from ${JSON.stringify(helpers)};
export default { ...cottage, building: { ...cottage.building, id: "building-${name}", name: "${name}" },
  context: [contextModel("context-${other}", "${other}", "${other}", { at: pt(mm(0), mm(9000)) })] };
`,
      );
    }
    const r = run(["build", "models/cycle-a"], {}, project);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("context models refer to each other in a cycle: cycle-a → cycle-b → cycle-a");
    expect(readdirSync(r.out)).toEqual([]);
  }, 120_000);

  it("warns and keeps the plans when Chromium is missing", () => {
    const browsers = mkdtempSync(join(tmpdir(), "elmstead-no-chromium-"));
    dirs.push(browsers);
    const r = run(["all", "models/examples/example-cottage", "--no-revisions"], { PLAYWRIGHT_BROWSERS_PATH: browsers });
    expect(r.status).toBe(0);
    expect(output(r)).toContain("3D snapshots skipped: Chromium missing");
    expect(r.files).toContain("example-cottage.storey-ground.plan.png");
    expect(r.files.some((f) => f.includes(".3d-"))).toBe(false);
  }, 120_000);

  it("snapshots a revision in Diff mode too, once its base is built, and names every picture after it", () => {
    // Each render writes ten 3D pictures, so this is the one real render of a revision.
    const env = { ELMSTEAD_OUT_DIR: tempOut() };
    expect(run(["build", "tests/fixtures/revised", "--no-revisions"], env).status).toBe(0);
    const r = run(["all", "tests/fixtures/revised/revisions/lean-to", "--no-revisions"], env);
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
