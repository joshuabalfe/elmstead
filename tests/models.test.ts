/**
 * Every model under models/ and every revision under it, found on disk, gets what `npm run check`
 * gives it plus the IFC round trip: it loads, the model checks report nothing, all its constraints
 * are met, and the IFC written with web-ifc meshes as the model says. A new model or revision is
 * checked with no edit here. IfcOpenShell validation is left to `npm run build` and ifc-validation.
 *
 * A failure here is a problem with that model, not with this test: fix the model, never a constraint.
 */
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatIssue } from "../src/backend/checks/issue.js";
import { checkModel } from "../src/backend/checks/model.js";
import { loadModel } from "../src/backend/cli/load.js";
import { checkConstraints } from "../src/backend/constraints/check.js";
import { loadConstraints } from "../src/backend/constraints/load.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { modelName } from "../src/backend/paths.js";
import { MODELS_DIR, modelTargets } from "./support/models.js";

const MODELS = MODELS_DIR;
const targets = modelTargets();

describe("every model and revision", () => {
  it("finds the models and their revisions, nested ones included", () => {
    const names = targets.map(modelName);
    expect(names).toEqual(expect.arrayContaining(["elmstead", "example-cottage", "williamson-street"]));
    expect(names).toContain("example-cottage@furnished@home-office");
    expect(names).toContain("williamson-street@bathroom-into-bedroom-2@attic-stair");
  });

  it("still finds the constraints recorded for the measured models", async () => {
    // A deleted or renamed constraints file loads as none, which the loop below would skip.
    for (const path of [join(MODELS, "elmstead"), join(MODELS, "examples", "example-cottage")]) {
      const constraints = await loadConstraints(path);
      expect(constraints.ok && constraints.value?.groups.length, path).toBeTruthy();
    }
  });

  describe.each(targets.map((path) => ({ path, name: modelName(path) })))("$name", ({ path }) => {
    // Each loads its base chain and writes a whole IFC, so allow more than the default.
    it("loads, passes the model checks, meets every constraint and round-trips its IFC", async () => {
      const loaded = await loadModel(path);
      if (!loaded.ok) expect.fail(loaded.issues.map(formatIssue).join("\n"));
      const { model, name } = loaded.value;

      expect(checkModel(model).map(formatIssue)).toEqual([]);

      const constraints = await loadConstraints(path);
      if (!constraints.ok) expect.fail(constraints.issues.map(formatIssue).join("\n"));
      if (constraints.value) {
        const report = checkConstraints(model, constraints.value.groups);
        expect(report.issues.map(formatIssue)).toEqual([]);
        // A constraints file whose groups have all gone would otherwise pass with 0 of 0 met.
        expect(report.total).toBeGreaterThan(0);
        expect(report.met).toBe(report.total);
      }

      const ifc = await writeIfc(model, { fileName: `${name}.ifc` });
      expect((await roundTripChecks(model, ifc)).map(formatIssue)).toEqual([]);
    }, 60_000);
  });
});
