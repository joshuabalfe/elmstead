/**
 * The IFC the writer makes, checked by IfcOpenShell: every element kind passes with no errors or
 * warnings, and a broken file is reported one line per problem, against our element id. Needs uv,
 * so it is in the ifc-validation group; the writer's own tests, in ifc.test.ts, run in unit.
 */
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
import { validateIfc } from "../src/backend/ifc/validate.js";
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
});
