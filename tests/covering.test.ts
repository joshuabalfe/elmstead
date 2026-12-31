/**
 * A wall's covering: the schema field, the helpers that set it, its IfcCovering cladding in the IFC
 * and the round-trip volume that shows it is open where its wall is.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { mm, pt, rectWalls, wall, wallLength } from "../src/backend/model/index.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { BuildingModelSchema, COVERING_THICKNESS, type BuildingModel, type Wall } from "../src/shared/schema/schema.js";
import { coveringArea, coveringBoxes, coveringDrop, coveringTag, ownerOfTag } from "../src/shared/geometry/covering.js";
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

describe("covering geometry", () => {
  const opts = { thickness: mm(200), height: mm(2400), covering: { colour: "#7b8c4c" } };
  const rect = rectWalls("r", pt(mm(0), mm(0)), mm(4000), mm(3000), opts);
  const all = Object.values(rect);

  it("runs a covering down over the storey's concrete floor slab only", () => {
    const slab = (material: string | undefined, thickness: number) => ({ material, thickness }) as never;
    expect(coveringDrop([slab(undefined, 150), slab("concrete", 200), slab("paving", 300)])).toBe(200);
    expect(coveringDrop([slab("paving", 50)])).toBe(0);
  });

  it("gives the corner return to the wall whose covered face meets the other wall's end", () => {
    // The south wall runs the full width, so its ends lie flush with the east and west walls'
    // covered faces: their coverings carry over its end faces, and it does not wrap over their edges.
    expect(coveringBoxes(rect.south, [], all)).toEqual([]);
    expect(coveringBoxes(rect.east, [], all).map((b) => b.along)).toEqual([
      [-200, 0],
      [2600, 2800],
    ]);
    expect(coveringBoxes(rect.north, [], all)).toEqual([]);
    expect(coveringBoxes(rect.west, [], all).map((b) => b.along)).toEqual([
      [-200, 0],
      [2600, 2800],
    ]);

    // A side wall ending at a rear wall's outer face: the rear wall's covering carries over the
    // side wall's end face and the side wall's own covering does not wrap over it.
    const side = wall("side", pt(mm(0), mm(0)), pt(mm(3000), mm(0)), {
      thickness: mm(450),
      height: mm(2400),
      justification: "left",
      covering: { face: "right", colour: "#7b8c4c" },
    });
    const rear = wall("rear", pt(mm(3000), mm(450)), pt(mm(3000), mm(5000)), {
      thickness: mm(350),
      height: mm(2400),
      justification: "left",
      covering: { face: "right", colour: "#d3d3d3" },
    });
    // Its front end is free and wraps; its rear end meets the rear wall and does not.
    expect(coveringBoxes(side, [], [side, rear]).map((b) => b.along)).toEqual([[-15, 0]]);
    const carried = coveringBoxes(rear, [], [side, rear]).filter((b) => b.along[0] < 0);
    expect(carried.map((b) => ({ along: b.along, across: b.across }))).toEqual([
      { along: [-450, 0], across: [-15, 0] },
    ]);
  });

  it("carries a covering over a bare wall's end face flush with it, not along a bare wall in line", () => {
    const covering = { face: "right" as const, colour: "#7b8c4c" };
    // Covered on its right (south) face, at y = 200; it ends at x = 3000.
    const w = wall("w", pt(mm(0), mm(200)), pt(mm(3000), mm(200)), {
      thickness: mm(200),
      height: mm(2400),
      justification: "left",
      covering,
    });
    const carried = (o: Wall) => coveringBoxes(w, [], [w, o]).filter((b) => b.along[0] >= wallLength(w));
    // A bare wall butting w's end, running back from the covered face, its end face flush with it:
    // the facade runs on across that end face, 300 mm wide.
    const across = wall("across", pt(mm(3000), mm(200)), pt(mm(3000), mm(5000)), {
      thickness: mm(300),
      height: mm(2400),
      justification: "right", // body east, beyond w's end
    });
    expect(carried(across).map((b) => b.along)).toEqual([[3000, 3300]]);
    // A bare wall carrying on in line from w's end: its side face is in the covered plane, and it
    // stays bare, with no wrap at that end either.
    const inLine = wall("in-line", pt(mm(3000), mm(200)), pt(mm(6000), mm(200)), {
      thickness: mm(200),
      height: mm(2400),
      justification: "left",
    });
    expect(carried(inLine)).toEqual([]);
    // A wall standing in front of that end face, on the covered side, hides it: nothing is carried
    // over it, or the strip would sit inside that wall.
    const inFront = wall("in-front", pt(mm(3000), mm(-2000)), pt(mm(3000), mm(200)), {
      thickness: mm(300),
      height: mm(2400),
      justification: "right",
    });
    expect(coveringBoxes(w, [], [w, across, inFront]).filter((b) => b.along[0] >= wallLength(w))).toEqual([]);
  });

  it("lines a window's jambs, head and sill", () => {
    const s = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    const storey = s.storeys.find((x) => x.openings.some(isWallOpening))!;
    const o = storey.openings.filter(isWallOpening).find((x) => x.kind === "window" && !x.reveal)!;
    const w = {
      ...storey.walls.find((x) => x.id === o.wallId)!,
      covering: { face: "right" as const, colour: "#7b8c4c" },
    };
    const lining = coveringBoxes(w, [o], [w]).filter(
      (b) => b.up[0] >= o.sillHeight && b.up[1] <= o.sillHeight + o.height,
    );
    expect(lining.length).toBe(o.sillHeight > 0 ? 4 : 3);
  });
});

describe("covering Tags", () => {
  it("names a covering after its wall, and finds the wall again", () => {
    expect(coveringTag("wall-front")).toBe("wall-front#covering");
    expect(ownerOfTag("wall-front#covering")).toBe("wall-front");
    expect(ownerOfTag("wall-front")).toBe("wall-front");
    expect(ownerOfTag(undefined)).toBeUndefined();
  });
});
