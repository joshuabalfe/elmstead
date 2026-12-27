import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { mm } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel, type Window } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const text = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "arch.ifc" }));
const encode = (s: string) => new TextEncoder().encode(s);
const windowsOf = (m: BuildingModel) =>
  m.storeys.flatMap((s) => s.openings.filter((o): o is Window => o.kind === "window"));

/** Give the first wall window a segmental arch (rise a quarter of its width). */
const archFirstWindow = (m: BuildingModel, rise = (w: number) => w / 4): Window => {
  const win = windowsOf(m)[0]!;
  win.arch = { rise: mm(rise(win.width)) };
  return win;
};

describe("arched windows in the IFC", () => {
  it("round-trips a segmental arch: the wall cut and the filling match the model", async () => {
    const m = parse(cottage);
    archFirstWindow(m);
    expect(await roundTripChecks(m, encode(await text(m)))).toEqual([]);
  });

  it("round-trips a semicircular arch (rise half the width)", async () => {
    const m = parse(cottage);
    archFirstWindow(m, (w) => w / 2);
    expect(await roundTripChecks(m, encode(await text(m)))).toEqual([]);
  });

  it("round-trips a shallow segmental arch", async () => {
    const m = parse(cottage);
    archFirstWindow(m, (w) => w / 6);
    expect(await roundTripChecks(m, encode(await text(m)))).toEqual([]);
  });

  it("gives the arched instance USERDEFINED partitioning, its type keeps the design's", async () => {
    const m = parse(cottage);
    archFirstWindow(m);
    const ifc = await text(m);
    expect(ifc).toMatch(/IFCWINDOW\([^\n]*USERDEFINED[^\n]*'ARCHED'/);
    expect(ifc).not.toMatch(/IFCWINDOWTYPE\([^\n]*'ARCHED'/);
  });

  it("leaves a model with no arched windows byte-identical", async () => {
    const a = await text(parse(cottage));
    const b = await text(parse(cottage));
    expect(a).toBe(b);
    expect(await roundTripChecks(parse(cottage), encode(a))).toEqual([]);
  });

  it("a wrong rise fails the round-trip (the void no longer matches the filling)", async () => {
    const m = parse(cottage);
    const win = archFirstWindow(m);
    const ifc = await text(m);
    // Tamper: the model now claims a different rise than the IFC was built with.
    win.arch = { rise: mm(win.width / 2) };
    const issues = await roundTripChecks(m, encode(ifc));
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => i.id === win.id || i.message.includes("volume"))).toBe(true);
  });
});
