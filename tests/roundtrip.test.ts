import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { area } from "../src/shared/geometry/polygon.js";
import { dormerVolume } from "../src/shared/geometry/dormer.js";
import { planeVolume } from "../src/shared/geometry/roof.js";
import { bodyCoverage, expectedVolumes, roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { idNodes } from "../src/shared/schema/ids.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import everyKind from "./fixtures/every-kind.js";
import { recessedCottage } from "./support/recess.js";
import { dormerCottage } from "./support/roof.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));

describe("expectedVolumes", () => {
  it("gives every slab its outline area times its thickness", () => {
    const model = parse(cottage);
    const byId = new Map(expectedVolumes(model).map((e) => [e.id, e]));
    for (const sl of model.storeys.flatMap((s) => s.slabs)) {
      expect(byId.get(sl.id)).toEqual({ id: sl.id, volume: area(sl.outline) * sl.thickness, what: "slab" });
    }
  });

  it("covers every element with a body once, and skips doorways", () => {
    const model = parse(everyKind);
    const ids = expectedVolumes(model).map((e) => e.id);
    const wanted = model.storeys.flatMap((s) => [
      ...s.walls.map((w) => w.id),
      ...s.slabs.map((sl) => sl.id),
      ...s.openings.filter((o) => !(o.kind === "door" && o.doorway)).map((o) => o.id),
      ...(s.stairs ?? []).flatMap((st) => st.segments.map((seg) => seg.id)),
      ...(s.railings ?? []).map((r) => r.id),
      ...(s.beams ?? []).map((b) => b.id),
      ...(s.furnishings ?? []).map((f) => f.id),
      ...(s.roofs ?? []).flatMap((r) => r.planes.map((p) => p.id)),
      ...(s.dormers ?? []).map((d) => d.id),
      ...(s.trusses ?? []).map((t) => t.id),
      ...(s.gutters ?? []).map((g) => g.id),
      ...(s.downpipes ?? []).map((d) => d.id),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...wanted].sort());
  });

  it("takes each recess's width, depth and height out of its wall's expected volume", () => {
    const plain = new Map(expectedVolumes(parse(cottage)).map((e) => [e.id, e]));
    const recessed = new Map(expectedVolumes(recessedCottage()).map((e) => [e.id, e]));
    // The default alcove is 700 mm wide, 100 mm deep and 2000 mm high.
    expect(plain.get("wall-south")!.volume - recessed.get("wall-south")!.volume).toBe(700 * 100 * 2000);
    expect(recessed.get("wall-south")!.what).toBe("wall (after opening and recess cuts)");
    expect(plain.get("wall-south")!.what).toBe("wall (after opening cuts)");
    // Entries can carry a `meshed` callback, which toEqual would compare by reference.
    const essence = (e: { id: string; volume: number; what: string } | undefined) =>
      e && { id: e.id, volume: e.volume, what: e.what };
    for (const [id, e] of plain) if (id !== "wall-south") expect(essence(recessed.get(id)), id).toEqual(essence(e));
  });

  it("gives a recess no expected volume of its own", () => {
    expect(expectedVolumes(recessedCottage()).map((e) => e.id)).not.toContain("recess-alcove");
  });

  it("takes a dormer's cut off its host plane and expects the dormer's parts", () => {
    const model = parse(dormerCottage());
    const d = model.storeys[0]!.dormers![0]!;
    const plane = model.storeys[0]!.roofs![0]!.planes[1]!;
    const byId = new Map(expectedVolumes(model).map((e) => [e.id, e]));
    expect(byId.get(plane.id)!.volume).toBeCloseTo(planeVolume(plane) - d.width * d.depth * plane.thickness, 6);
    expect(byId.get(plane.id)!.what).toBe("roof plane (after dormer cuts)");
    expect(byId.get(d.id)).toEqual({
      id: d.id,
      volume: dormerVolume(d, plane),
      what: "dormer (walls, roof and window)",
    });
  });
});

describe("round-trip body coverage", () => {
  const ids = (model: BuildingModel) => new Set(idNodes(model).map((n) => n.element.id));
  const without = (set: Set<string>, id: string) => new Set([...set].filter((x) => x !== id));

  it("reports an element with a body that the writer and the expected volumes both miss", () => {
    const model = parse(everyKind);
    const all = ids(model);
    expect(bodyCoverage(model, without(all, "sofa-ground"), without(all, "sofa-ground"))).toEqual([
      { level: "ERROR", id: "sofa-ground", message: "round-trip: the writer wrote no geometry for this furnishing" },
    ]);
  });

  it("leaves an element the expected volumes list to their own missing-geometry error", () => {
    const model = parse(everyKind);
    const all = ids(model);
    expect(bodyCoverage(model, without(all, "wall-south"), all)).toEqual([]);
  });

  it("checks a truss and a dormer, whose parts carry their id", () => {
    const model = parse(everyKind);
    const none = new Set<string>();
    const missing = bodyCoverage(model, none, none).map((i) => i.id);
    expect(missing).toContain("truss-attic");
    expect(missing).toContain("dormer-front");
  });

  it("does not check containers, rooms, recesses, doorways, components or the project", () => {
    const model = parse(everyKind);
    const none = new Set<string>();
    const missing = new Set(bodyCoverage(model, none, none).map((i) => i.id));
    for (const id of [
      "project-every-kind",
      "site-every-kind",
      "building-every-kind",
      "storey-ground",
      "stair-half-turn",
      "roof-attic",
      "room-ground",
      "recess-east",
      "doorway-west",
      "door-type-every-kind",
      "window-type-every-kind",
    ])
      expect(missing.has(id), id).toBe(false);
  });

  it("finds nothing missing in the every-kind fixture's IFC", async () => {
    const model = parse(everyKind);
    expect(await roundTripChecks(model, await writeIfc(model, { fileName: "every-kind.ifc" }))).toEqual([]);
  });
});
