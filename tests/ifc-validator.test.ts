/**
 * The IFC the writer makes, checked by IfcOpenShell: every element kind passes with no errors or
 * warnings, and a broken file is reported one line per problem, against our element id. Needs uv,
 * so it is in the ifc-validation group; the writer's own tests, in ifc.test.ts, run in unit.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import elmstead from "../models/elmstead/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import winderStair from "./fixtures/winder-stair/index.js";
import closingWinder from "./fixtures/closing-winder/index.js";
import { createValidatorPool, validateIfc, validateIfcs } from "../src/backend/ifc/validate.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";
import { recessedCottage } from "./support/recess.js";
import { splayedCottage } from "./support/reveal.js";
import { dormerCottage, roofedCottage, roofWindowCottage } from "./support/roof.js";

const model = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));

describe("IfcOpenShell validator", () => {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-"));

  it("passes the cottage with no errors or warnings", async () => {
    const path = join(dir, "ok.ifc");
    writeFileSync(path, await writeIfc(model, { fileName: "ok.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("says which bytes it checked, and says none for a file it cannot read (elm-99)", async () => {
    const path = join(dir, "digest.ifc");
    const bytes = await writeIfc(model, { fileName: "digest.ifc" });
    writeFileSync(path, bytes);
    // The cache records a pass only under this digest, so another build replacing the file cannot be
    // mistaken for the bytes that were hashed.
    expect((await validateIfc(path)).sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect((await createValidatorPool(1)(path)).sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    const missing = await validateIfc(join(dir, "does-not-exist.ifc"));
    expect(missing.errors).toBeGreaterThan(0);
    expect(missing.sha256).toBeUndefined();
  }, 60_000);

  it("passes roofs (an oblique extrusion, IfcRoof and IfcSlab ROOF) with no errors or warnings", async () => {
    const path = join(dir, "roofs.ifc");
    writeFileSync(path, await writeIfc(roofedCottage(), { fileName: "roofs.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes roof windows (a cut through a roof plane, filled by a SKYLIGHT window) with no errors or warnings", async () => {
    const path = join(dir, "roof-windows.ifc");
    writeFileSync(path, await writeIfc(roofWindowCottage(), { fileName: "roof-windows.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes recesses (a blind void in a wall, with no filling) with no errors or warnings", async () => {
    const path = join(dir, "recesses.ifc");
    writeFileSync(path, await writeIfc(recessedCottage(), { fileName: "recesses.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes dormers (a proxy of walls, a roof slab and a window) with no errors or warnings", async () => {
    const path = join(dir, "dormers.ifc");
    writeFileSync(path, await writeIfc(dormerCottage(), { fileName: "dormers.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes a splayed reveal with no errors or warnings", async () => {
    const path = join(dir, "splayed.ifc");
    writeFileSync(path, await writeIfc(splayedCottage(), { fileName: "splayed.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes railings with no errors or warnings", async () => {
    const withRailings = structuredClone(elmstead);
    const path = join(dir, "railings.ifc");
    writeFileSync(path, await writeIfc(withRailings, { fileName: "railings.ifc" }));
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes every kind of furnishing, with its type and footprint, with no errors or warnings", async () => {
    const path = join(dir, "furnished.ifc");
    writeFileSync(
      path,
      await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(furnished))), { fileName: "furnished.ifc" }),
    );
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes a winder and its flight with no errors or warnings", async () => {
    const path = join(dir, "winder.ifc");
    writeFileSync(
      path,
      await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(winderStair))), { fileName: "winder.ifc" }),
    );
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes a stair that opens and closes with winders with no errors or warnings", async () => {
    const path = join(dir, "closing-winder.ifc");
    writeFileSync(
      path,
      await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(closingWinder))), {
        fileName: "closing-winder.ifc",
      }),
    );
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("passes a stair, its flights and its landing with no errors or warnings", async () => {
    const path = join(dir, "stair.ifc");
    writeFileSync(
      path,
      await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(twoStorey))), { fileName: "stair.ifc" }),
    );
    const v = await validateIfc(path);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  }, 60_000);

  it("reports broken files one line per problem, attributed to our element id", async () => {
    const good = new TextDecoder().decode(await writeIfc(model, { fileName: "bad.ifc" }));
    const bad = good
      .replace(/(IFCDOOR\('[^']+',\$,'door-front'.*?)\.SINGLE_SWING_\w+\./, "$1.BOGUS.")
      .replace(/(IFCEXTRUDEDAREASOLID\(#\d+,\$,#\d+,)2400\./, "$1-2400.");
    const path = join(dir, "bad.ifc");
    writeFileSync(path, bad);
    const v = await validateIfc(path);
    expect(v.errors).toBe(2);
    expect(v.issues.map((i) => i.id).sort()).toEqual(["door-front", "wall-south"]);
    expect(v.issues.find((i) => i.id === "wall-south")!.message).toMatch(/WR1/);
  }, 60_000);

  it("reports each of several files in one run, or to one long-lived validator, as it reports them one at a time (elm-99)", async () => {
    // The broken file comes after a good one, so its where-rules run on the rules the first file loaded.
    const good = await writeIfc(model, { fileName: "batch.ifc" });
    const text = new TextDecoder().decode(good);
    const bad = text
      .replace(/(IFCDOOR\('[^']+',\$,'door-front'.*?)\.SINGLE_SWING_\w+\./, "$1.BOGUS.")
      .replace(/(IFCEXTRUDEDAREASOLID\(#\d+,\$,#\d+,)2400\./, "$1-2400.");
    const paths = ["batch-good.ifc", "batch-bad.ifc", "batch-unreadable.ifc", "batch-good-2.ifc"].map((f) =>
      join(dir, f),
    );
    writeFileSync(paths[0]!, good);
    writeFileSync(paths[1]!, bad);
    writeFileSync(paths[2]!, "not an IFC at all");
    writeFileSync(paths[3]!, good);
    const together = await validateIfcs(paths);
    const alone = await Promise.all(paths.map((p) => validateIfc(p)));
    expect(together).toEqual(alone);
    // And a long-lived validator (--stdin), as a build uses, answers each the same.
    const pool = createValidatorPool(1);
    expect(await Promise.all(paths.map((p) => pool(p)))).toEqual(alone);
    expect(together.map((v) => v.errors > 0)).toEqual([false, true, true, false]);
    expect(together[1]!.issues.map((i) => i.id).sort()).toEqual(["door-front", "wall-south"]);
  }, 120_000);
});
