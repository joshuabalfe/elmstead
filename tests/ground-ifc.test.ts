/** The ground level in the IFC: the building's ElevationOfTerrain and each storey's AboveGround. */
import * as WebIFC from "web-ifc";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ifcApi } from "../src/backend/ifc/api.js";
import { ifcGuid } from "../src/backend/ifc/guid.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { GROUND_ELEMENT_ID, GROUND_THICKNESS } from "../src/shared/geometry/ground.js";
import { defineBuilding, mm, pt, wall } from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

/** A storey with one wall `height` tall, so it reaches `elevation + height`. */
const walled = (id: string, elevation: number, height: number): Storey => ({
  id: `storey-${id}`,
  name: id,
  elevation: mm(elevation),
  walls: [wall(`wall-${id}`, pt(mm(0), mm(0)), pt(mm(4000), mm(0)), { thickness: mm(200), height: mm(height) })],
  openings: [],
  slabs: [],
  rooms: [],
});

/** Elmstead's levels, in the shape that matters: a basement under the ground floor, and a floor above. */
const model = (groundLevel?: number): BuildingModel =>
  BuildingModelSchema.parse(
    JSON.parse(
      JSON.stringify(
        defineBuilding({
          project: { id: "project", name: "P" },
          site: { id: "site", name: "S" },
          building: {
            id: "building",
            name: "B",
            ...(groundLevel === undefined ? {} : { groundLevel: mm(groundLevel) }),
          },
          storeys: [walled("basement", -2550, 2400), walled("ground", 0, 2900), walled("first", 3050, 2400)],
        }),
      ),
    ),
  );

const write = (m: BuildingModel) => writeIfc(m, { fileName: "ground.ifc" });

/** The model with a 2 m × 2 m ground-material slab at `top`, outside its walls. */
const withGroundSlab = (top: number): BuildingModel => {
  const m = model(0);
  const basement = m.storeys.find((s) => s.id === "storey-basement")!;
  basement.slabs.push({
    id: "slab-sunken",
    outline: [pt(mm(6000), mm(0)), pt(mm(8000), mm(0)), pt(mm(8000), mm(2000)), pt(mm(6000), mm(2000))],
    thickness: mm(100),
    elevationOffset: mm(top - basement.elevation),
    material: "ground",
  });
  return m;
};

/** The number a web-ifc value wraps, or the value itself. */
const num = (v: unknown) => (typeof v === "number" ? v : (v as { value: number }).value);
const text = (v: { value?: string } | string | null | undefined) => (typeof v === "string" ? v : (v?.value ?? null));

/** An opened IFC, with the building's terrain elevation and each storey's property sets read out. */
async function read(ifc: Uint8Array) {
  const api = await ifcApi();
  const id = api.OpenModel(ifc);
  const lines = (type: number) => {
    const found = api.GetLineIDsWithType(id, type);
    return Array.from({ length: found.size() }, (_, i) => api.GetLine(id, found.get(i)));
  };
  const building = lines(WebIFC.IFCBUILDING)[0]!;
  const storeys = lines(WebIFC.IFCBUILDINGSTOREY);
  const rels = lines(WebIFC.IFCRELDEFINESBYPROPERTIES);
  /** The STEP text, because web-ifc reads an IfcLogical of .U. back as undefined. */
  const step = new TextDecoder().decode(ifc);
  /** A logical property's written value: T, F or U. */
  const logical = (propertyId: number) =>
    new RegExp(`#${propertyId}=IFCPROPERTYSINGLEVALUE\\('[^']*',\\$,IFCLOGICAL\\(\\.(.)\\.\\),\\$\\);`).exec(step)?.[1];
  /** A storey's property sets: the set, its relationship, its name and each property's written value. */
  const psets = (storeyId: number) =>
    rels
      .filter((r) => r.RelatedObjects.some((o: { value: number }) => o.value === storeyId))
      .map((r) => {
        const set = api.GetLine(id, r.RelatingPropertyDefinition.value);
        return {
          rel: r,
          set,
          name: text(set.Name),
          props: Object.fromEntries(
            set.HasProperties.map((h: { value: number }) => [text(api.GetLine(id, h.value).Name), logical(h.value)]),
          ),
        };
      });
  return { api, id, building, storeys, psets, close: () => api.CloseModel(id) };
}

describe("ground level in the IFC", () => {
  describe("a model with a ground level", () => {
    let o: Awaited<ReturnType<typeof read>>;
    beforeAll(async () => (o = await read(await write(model(-600)))));
    afterAll(() => o.close());

    it("writes the ground level as the building's ElevationOfTerrain, in mm", () => {
      expect(num(o.building.ElevationOfTerrain)).toBe(-600);
      expect(o.building.ElevationOfRefHeight).toBeNull();
    });

    it("gives every storey one Pset_BuildingStoreyCommon holding only AboveGround", () => {
      expect(o.storeys).toHaveLength(3);
      for (const s of o.storeys) {
        const sets = o.psets(s.expressID);
        expect(sets).toHaveLength(1);
        expect(sets[0]!.name).toBe("Pset_BuildingStoreyCommon");
        expect(Object.keys(sets[0]!.props)).toEqual(["AboveGround"]);
      }
    });

    it("says each storey's status: a sunk basement is partly above ground, the floors above are above", () => {
      const status = new Map(
        o.storeys.map((s) => [text(s.Name), o.psets(s.expressID)[0]!.props.AboveGround as string]),
      );
      expect(Object.fromEntries(status)).toEqual({ basement: "U", ground: "T", first: "T" });
    });

    it("derives the property set's GlobalIds from the storey's id", () => {
      const ground = o.storeys.find((s) => text(s.Name) === "ground")!;
      const [pset] = o.psets(ground.expressID);
      expect(text(pset!.set.GlobalId)).toBe(ifcGuid("storey-ground#common"));
      expect(text(pset!.rel.GlobalId)).toBe(ifcGuid("storey-ground#common-rel"));
    });
  });

  describe("a model with no ground level", () => {
    let o: Awaited<ReturnType<typeof read>>;
    beforeAll(async () => (o = await read(await write(model()))));
    afterAll(() => o.close());

    it("puts the ground at 0 mm", () => {
      expect(num(o.building.ElevationOfTerrain)).toBe(0);
    });

    it("says a storey below the ground floor is below ground, and the floors from 0 up are above", () => {
      const status = new Map(
        o.storeys.map((s) => [text(s.Name), o.psets(s.expressID)[0]!.props.AboveGround as string]),
      );
      expect(Object.fromEntries(status)).toEqual({ basement: "F", ground: "T", first: "T" });
    });
  });

  it("says a storey at the ground level is above ground, whatever it holds", async () => {
    // A street level with nothing on it, at the ground level.
    const m = model(-600);
    m.storeys.push({
      id: "storey-street",
      name: "street",
      elevation: mm(-600),
      walls: [],
      openings: [],
      slabs: [],
      rooms: [],
    });
    const o = await read(await write(m));
    const street = o.storeys.find((s) => text(s.Name) === "street")!;
    expect(o.psets(street.expressID)[0]!.props.AboveGround).toBe("T");
    o.close();
  });

  it("is byte-identical for the same model, built twice", async () => {
    expect(await write(model(-600))).toEqual(await write(model(-600)));
  });
});

describe("the ground element in the IFC", () => {
  const step = async (m: BuildingModel) => new TextDecoder().decode(await write(m));
  const elements = (text: string) => text.match(/IFCGEOGRAPHICELEMENT\(/g) ?? [];

  it("is one TERRAIN element named Ground, tagged ground-level, with a GlobalId derived from the building", async () => {
    const text = await step(model(-600));
    expect(elements(text)).toHaveLength(1);
    const line = /#\d+=IFCGEOGRAPHICELEMENT\(([^;]*)\);/.exec(text)![1]!;
    expect(line).toContain(`'${ifcGuid("building#ground")}'`);
    expect(line).toContain("'Ground'");
    expect(line).toContain(`'${GROUND_ELEMENT_ID}'`);
    expect(line).toContain(".TERRAIN.");
  });

  it("is contained in the site, not a storey", async () => {
    const o = await read(await write(model(-600)));
    const api = o.api;
    const rels = api.GetLineIDsWithType(o.id, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE);
    const contained = Array.from({ length: rels.size() }, (_, i) => api.GetLine(o.id, rels.get(i))).filter((r) =>
      r.RelatedElements.some(
        (e: { value: number }) => api.GetLine(o.id, e.value).constructor.name === "IfcGeographicElement",
      ),
    );
    expect(contained).toHaveLength(1);
    expect(api.GetLine(o.id, contained[0]!.RelatingStructure.value).constructor.name).toBe("IfcSite");
    expect(text(contained[0]!.GlobalId)).toBe(ifcGuid("building#ground-contains"));
    o.close();
  });

  it("has its top at the ground level: a slab GROUND_THICKNESS thick placed that far below it", async () => {
    expect(await step(model(-600))).toContain(`IFCCARTESIANPOINT((0.,0.,${-600 - GROUND_THICKNESS}.))`);
    expect(await step(model())).toContain(`IFCCARTESIANPOINT((0.,0.,${-GROUND_THICKNESS}.))`);
  });

  it("has a hole where the building stands, and the terrain colour", async () => {
    const t = await step(model(-600));
    expect(t).toMatch(/IFCARBITRARYPROFILEDEFWITHVOIDS\(\.AREA\.,\$,#\d+,\(#\d+\)\)/);
    expect(t).toMatch(/IFCSURFACESTYLE\('terrain'/);
  });

  it("has a void over a sunken ground slab, and none when it is at the ground level", async () => {
    const voids = (t: string) =>
      (/IFCARBITRARYPROFILEDEFWITHVOIDS\(\.AREA\.,\$,#\d+,\(([^)]*)\)\)/.exec(t)?.[1] ?? "").split(",").filter(Boolean)
        .length;
    expect(voids(await step(withGroundSlab(-2550)))).toBe(2);
    expect(voids(await step(withGroundSlab(0)))).toBe(1);
  });

  it("is very faintly transparent: 10% in its surface style", async () => {
    const t = await step(model(-600));
    const shading = /IFCSURFACESTYLE\('terrain',\.BOTH\.,\(#(\d+)\)\)/.exec(t)![1];
    expect(t).toMatch(new RegExp(`#${shading}=IFCSURFACESTYLESHADING\\(#\\d+,0\\.1\\);`));
  });

  it("meshes in web-ifc and round-trips", async () => {
    const m = model(-600);
    expect(await roundTripChecks(m, await write(m))).toEqual([]);
  });

  it("is left out of a model with nothing to size it by", async () => {
    const m = model();
    for (const storey of m.storeys) storey.walls = [];
    expect(elements(await step(m))).toHaveLength(0);
  });
});
