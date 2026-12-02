/** The ground level in the IFC: the building's ElevationOfTerrain and each storey's AboveGround. */
import * as WebIFC from "web-ifc";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ifcApi } from "../src/backend/ifc/api.js";
import { ifcGuid } from "../src/backend/ifc/guid.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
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
