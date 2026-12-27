/**
 * What the CLI decides, run in this process (see runHere in support/cli.ts): which checks it makes,
 * what it prints and writes, and when it writes nothing. The IFC is written; the IfcOpenShell check
 * and the browser are left out. The real thing, in a subprocess, is in cli.test.ts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { output, runHere, tempOut, useCli } from "./support/cli.js";

useCli();

const cottage = "models/examples/example-cottage";

describe("CLI usage", () => {
  it("prints the usage and exits 2 without a command or a model", async () => {
    for (const args of [[], ["build"]]) {
      const r = await runHere(args);
      expect(r.status).toBe(2);
      expect(r.stderr).toContain("usage: elmstead <build|render|check|all>");
      expect(r.files).toEqual([]);
    }
  });

  it("names an unknown command, and exits 2", async () => {
    const r = await runHere(["bild", cottage]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown command "bild"');
  });
});

describe("CLI build", () => {
  it("writes the model's JSON, IFC and constraints", async () => {
    const r = await runHere(["build", cottage, "--no-revisions"]);
    expect(r.status, output(r)).toBe(0);
    expect(r.files).toEqual([
      "example-cottage.building.json",
      "example-cottage.constraints.json",
      "example-cottage.ifc",
    ]);
    expect(r.stdout).toContain("ifc ");
  });

  it("publishes resolved constraints for the viewer", async () => {
    const r = await runHere(["build", cottage, "--no-revisions"]);
    expect(r.status).toBe(0);
    const list = JSON.parse(readFileSync(join(r.out, "example-cottage.constraints.json"), "utf8")) as {
      id: string;
      scope: string;
      storey: string;
      from: { x: number; y: number };
      to: { x: number; y: number };
      span: { from: { x: number; y: number }; to: { x: number; y: number } };
      distance: number;
    }[];
    expect(list).toHaveLength(6);
    expect(list.find((c) => c.id === "living-width")).toEqual({
      id: "living-width",
      scope: "room-living",
      storey: "storey-ground",
      from: { x: 200, y: 200 },
      to: { x: 3750, y: 3350 },
      span: { from: { x: 200, y: 200 }, to: { x: 3750, y: 200 } },
      distance: 3550,
    });
  });

  it("writes no constraints JSON for a model without a constraints file", async () => {
    const r = await runHere(["build", "tests/fixtures/unconstrained.ts"]);
    expect(r.status).toBe(0);
    expect(r.files).toEqual(["unconstrained.building.json", "unconstrained.ifc"]);
  });

  it("writes the same JSON and IFC with or without constraints", async () => {
    const withC = await runHere(["build", "tests/fixtures/same-name/with/example-cottage"]);
    const withoutC = await runHere(["build", "tests/fixtures/same-name/without/example-cottage"]);
    expect(withC.stdout).toContain("6 of 6 met");
    expect(withC.files).toContain("example-cottage.constraints.json");
    expect(withoutC.stdout).not.toContain("constr");
    expect(withoutC.files).not.toContain("example-cottage.constraints.json");
    for (const file of ["example-cottage.building.json", "example-cottage.ifc"]) {
      expect(readFileSync(join(withC.out, file)).equals(readFileSync(join(withoutC.out, file))), file).toBe(true);
    }
  });

  it("writes nothing when a component check fails", async () => {
    const r = await runHere(["build", "tests/fixtures/bad-component.ts"]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("componentId door-type-missing is not in components");
    expect(r.files).toEqual([]);
  });

  it("reports a missing host wall as an issue, without a stack trace or partial output", async () => {
    const r = await runHere(["build", "tests/fixtures/missing-host.ts"]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("wallId wall-missing is not a wall on this storey");
    expect(output(r)).not.toMatch(/\n\s+at /);
    expect(r.files).toEqual([]);
  });

  it("reports a zero-length wall as an issue", async () => {
    const r = await runHere(["build", "tests/fixtures/zero-length-wall.ts"]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("zero-length wall cannot be written to IFC");
    expect(r.files).toEqual([]);
  });

  it("reports a stair landing its flights miss, and writes nothing", async () => {
    const r = await runHere(["build", "tests/fixtures/bad-stair.ts"]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("stair-landing-half: stair-flight-lower ends 100 mm away from this landing");
    expect(r.files).toEqual([]);
  });
});

describe("CLI IFC verification", () => {
  const failing = {
    verifyIfc: async () => [{ level: "ERROR" as const, id: "example-cottage.ifc", message: "not valid IFC" }],
  };

  it("fails a build whose IFC the validator rejects, keeping the files for inspection", async () => {
    const r = await runHere(["build", cottage, "--no-revisions"], undefined, failing);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("ERROR   example-cottage.ifc: not valid IFC");
    expect(r.files).toContain("example-cottage.ifc");
  });

  it("stops all before rendering when the IFC is rejected", async () => {
    const r = await runHere(["all", cottage, "--no-revisions"], undefined, failing);
    expect(r.status).toBe(1);
    expect(r.files.some((f) => f.includes(".plan."))).toBe(false);
    expect(r.renders).toEqual([]);
  });
});

describe("CLI check", () => {
  it("checks a valid model without writing anything", async () => {
    const r = await runHere(["check", cottage]);
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("ERROR");
    expect(r.files).toEqual([]);
  });

  it("checks an invalid model and exits 1", async () => {
    const r = await runHere(["check", "tests/fixtures/missing-host.ts"]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("wallId wall-missing is not a wall on this storey");
    expect(r.files).toEqual([]);
  });
});

describe("CLI constraints", () => {
  it("checks the model's constraints and prints how many were met", async () => {
    const r = await runHere(["check", cottage]);
    expect(r.stdout).toContain("constr  models/examples/example-cottage/constraints.ts: 6 of 6 met");
  });

  it("prints no constraints line for a model without a constraints file", async () => {
    const r = await runHere(["check", "tests/fixtures/unconstrained.ts"]);
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("constr");
  });

  it("writes nothing when the model breaks a constraint", async () => {
    const r = await runHere(["build", "tests/fixtures/broken-constraint.ts"]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("ERROR   living-window-width: is 1200 mm, should be 1100 ±10 mm (room-living)");
    expect(r.stdout).toContain("constr  tests/fixtures/broken-constraint.constraints.ts: 0 of 1 met");
    expect(r.files).toEqual([]);
  });

  it("reports model check and constraint errors together", async () => {
    const r = await runHere(["check", "tests/fixtures/broken-model-and-constraints.ts"]);
    expect(r.status).toBe(1);
    expect(r.stdout.match(/^ERROR /gm)).toHaveLength(3);
    expect(r.stdout).toContain("wallId wall-missing is not a wall on this storey");
    expect(r.stdout).toContain("ERROR   too-narrow: is 1200 mm, should be 1100 ±10 mm (room-living)");
    expect(r.stdout).toContain("ERROR   too-wide: is 1200 mm, should be 1300 ±10 mm (room-living)");
  });

  it("names the constraints file when it fails to load", async () => {
    const r = await runHere(["build", "tests/fixtures/constraints-throws.ts"]);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(
      "FAILED  tests/fixtures/constraints-throws.constraints.ts: constraints did not validate",
    );
    expect(r.stdout).not.toContain("model did not validate");
    expect(r.files).toEqual([]);
  });

  it("checks constraints once in all", async () => {
    const r = await runHere(["all", cottage, "--no-3d", "--no-revisions"]);
    expect(r.status).toBe(0);
    expect(r.stdout.match(/^constr /gm)).toHaveLength(1);
  });
});

describe("CLI render and all", () => {
  it("warns but still writes plans when render runs before build, drawing no 3D", async () => {
    const r = await runHere(["render", cottage]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("no IFC yet — run build first");
    expect(r.files).toEqual([
      "example-cottage.storey-attic.plan.png",
      "example-cottage.storey-attic.plan.svg",
      "example-cottage.storey-ground.plan.png",
      "example-cottage.storey-ground.plan.svg",
    ]);
    expect(r.renders).toEqual([]);
  });

  it("builds and renders the plans for all, and draws no 3D when asked", async () => {
    const r = await runHere(["all", cottage, "--no-3d", "--no-revisions"]);
    expect(r.status).toBe(0);
    expect(r.files).toEqual([
      "example-cottage.building.json",
      "example-cottage.constraints.json",
      "example-cottage.ifc",
      "example-cottage.storey-attic.plan.png",
      "example-cottage.storey-attic.plan.svg",
      "example-cottage.storey-ground.plan.png",
      "example-cottage.storey-ground.plan.svg",
    ]);
    expect(r.renders).toEqual([]);
  });

  it("draws the 3D snapshots of a base model without Diff", async () => {
    const out = tempOut();
    expect((await runHere(["build", cottage, "--no-revisions"], out)).status).toBe(0);
    const base = await runHere(["render", cottage], out);
    expect(base.status).toBe(0);
    expect(base.renders).toEqual([{ name: "example-cottage", out, diff: false }]);
  });

  it("stops all before rendering when the build fails", async () => {
    const r = await runHere(["all", "tests/fixtures/missing-host.ts"]);
    expect(r.status).toBe(1);
    expect(r.files).toEqual([]);
    expect(r.renders).toEqual([]);
  });
});
