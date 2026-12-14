/**
 * A wall's covering: the schema field, the helpers that set it, its IfcCovering cladding in the IFC
 * and the round-trip volume that shows it is open where its wall is.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { mm, pt, rectWalls, wall } from "../src/backend/model/index.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { BuildingModelSchema, COVERING_THICKNESS, type BuildingModel } from "../src/shared/schema/schema.js";
import { coveringArea } from "../src/shared/geometry/covering.js";
import { isWallOpening } from "../src/shared/schema/openings.js";
import { splayedCottage } from "./support/reveal.js";

/** The model with every wall covered on its right face (the outside of the cottage's rectWalls). */
function covered(base: unknown = cottage, face: "left" | "right" = "right"): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(base)));
  for (const s of m.storeys) for (const w of s.walls) w.covering = { face, colour: "#7c8764" };
  return m;
}

describe("wall covering schema", () => {
  const w = {
    id: "w",
    start: { x: 0, y: 0 },
    end: { x: 1000, y: 0 },
    thickness: 200,
    height: 2400,
    justification: "left",
  };
  const parse = (covering: unknown) =>
    BuildingModelSchema.shape.storeys.element.shape.walls.element.safeParse({ ...w, covering });

  it("accepts a covering and leaves the thickness to its default", () => {
    const r = parse({ face: "right", colour: "#7c8764" });
    expect(r.success).toBe(true);
    expect(COVERING_THICKNESS).toBe(15);
  });

  it("rejects a colour that is not #rrggbb, an unknown field and a non-positive thickness", () => {
    expect(parse({ face: "left", colour: "green" }).success).toBe(false);
    expect(parse({ face: "left", colour: "#7c8764", paint: 1 }).success).toBe(false);
    expect(parse({ face: "left", colour: "#7c8764", thickness: 0 }).success).toBe(false);
  });

  it("has no covering unless one is given", () => {
    expect(parse(undefined).success).toBe(true);
  });
});

describe("wall helpers", () => {
  it("rectWalls covers all four outer faces, or none", () => {
    const opts = { thickness: mm(200), height: mm(2400) };
    const plain = rectWalls("r", pt(mm(0), mm(0)), mm(4000), mm(3000), opts);
    expect(Object.values(plain).some((w) => w.covering)).toBe(false);
    const paint = rectWalls("r", pt(mm(0), mm(0)), mm(4000), mm(3000), { ...opts, covering: { colour: "#7c8764" } });
    for (const w of Object.values(paint)) expect(w.covering).toEqual({ face: "right", colour: "#7c8764" });
  });

  it("wall passes a covering through", () => {
    const w = wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), {
      thickness: mm(200),
      height: mm(2400),
      covering: { face: "left", colour: "#aabbcc" },
    });
    expect(w.covering).toEqual({ face: "left", colour: "#aabbcc" });
  });
});

describe("covering in the IFC", () => {
  it("writes one cladding per covered wall, none for an uncovered model", async () => {
    const m = covered();
    const n = m.storeys.reduce((sum, s) => sum + s.walls.length, 0);
    const text = new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
    expect(text.match(/IFCCOVERING\(/g)).toHaveLength(n);
    expect(text.match(/IFCRELCOVERSBLDGELEMENTS\(/g)).toHaveLength(n);
    expect(text).toMatch(/\.CLADDING\./);
    const plain = new TextDecoder().decode(
      await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage))), { fileName: "t.ifc" }),
    );
    expect(plain).not.toMatch(/IFCCOVERING/);
  });

  it("is open where its wall is, on either face: the round-trip volume matches", async () => {
    for (const face of ["right", "left"] as const) {
      const m = covered(cottage, face);
      expect(await roundTripChecks(m, await writeIfc(m, { fileName: "t.ifc" }))).toEqual([]);
    }
  });

  it("follows a splayed window's splay", async () => {
    // The window's jambs splay to the left face: the left covering is cut wider there than the right one.
    for (const face of ["left", "right"] as const) {
      const m = covered(splayedCottage(), face);
      expect(await roundTripChecks(m, await writeIfc(m, { fileName: "t.ifc" }))).toEqual([]);
    }
  });

  it("takes each opening out of the face's area", () => {
    const m = covered();
    const s = m.storeys.find((x) => x.openings.some(isWallOpening))!;
    const w = s.walls.find((x) => s.openings.some((o) => isWallOpening(o) && o.wallId === x.id))!;
    const openings = s.openings.filter(isWallOpening).filter((o) => o.wallId === w.id);
    const solid = coveringArea(w, [], []);
    const cut = coveringArea(w, openings, []);
    expect(cut).toBeLessThan(solid);
    expect(solid - cut).toBeGreaterThan(0);
  });
});
