/**
 * The IFC writer: byte-identical output, GlobalIds, element types, partitioning and round-trip
 * volumes, read back with web-ifc. No uv: the IfcOpenShell validator cases are in
 * ifc-validator.test.ts, in the ifc-validation group.
 */
import * as WebIFC from "web-ifc";
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import elmstead from "../models/elmstead/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import winderStair from "./fixtures/winder-stair/index.js";
import closingWinder from "./fixtures/closing-winder/index.js";
import { m, mm, pt, railing, recess, wall as makeWall } from "../src/backend/model/index.js";
import { checkModel } from "../src/backend/checks/model.js";
import { ifcGuid } from "../src/backend/ifc/guid.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { railingGeometry } from "../src/shared/geometry/railing.js";
import { planeVolume, roofWindowCut, verticalDepth } from "../src/shared/geometry/roof.js";
import { dormerVolume } from "../src/shared/geometry/dormer.js";
import { ifcGeometry, roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { recessedCottage } from "./support/recess.js";
import { splayedCottage } from "./support/reveal.js";
import { dormerCottage, roofedCottage, roofWindowCottage } from "./support/roof.js";

const model = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
const text = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
const ids = (api: WebIFC.IfcAPI, model: number, type: number): number[] => {
  const v = api.GetLineIDsWithType(model, type);
  return Array.from({ length: v.size() }, (_, i) => v.get(i));
};
const globalIds = (ifc: string) => [...ifc.matchAll(/^#\d+=IFC\w+\('([0-9A-Za-z_$]{22})'/gm)].map((m) => m[1]);

describe("IFC writer", () => {
  it("is byte-identical across runs", async () => {
    expect(await text(model)).toBe(await text(model));
  });

  it("styles a ground slab with the ground colour and leaves concrete slabs as before", async () => {
    const ground = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    ground.storeys[0]!.slabs[0]!.material = "ground";
    const groundIfc = await text(ground);
    const style = /#(\d+)=IFCSURFACESTYLE\('ground'/.exec(groundIfc)![1];
    const styled = groundIfc.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? [];
    // Just the slab: the derived ground element has its own `terrain` colour.
    expect(styled).toHaveLength(1);
    expect(groundIfc).toMatch(/IFCSURFACESTYLE\('terrain'/);

    const concreteIfc = await text(model);
    expect(concreteIfc).not.toMatch(/IFCSURFACESTYLE\('ground'/);
    expect(concreteIfc).toMatch(/IFCSURFACESTYLE\('slab'/);
  });

  it("styles a paving slab with the paving colour, distinct from concrete and ground", async () => {
    const paving = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    paving.storeys[0]!.slabs[0]!.material = "paving";
    const pavingIfc = await text(paving);
    expect(pavingIfc).toMatch(/IFCSURFACESTYLE\('paving'/);
    const concreteIfc = await text(model);
    expect(concreteIfc).not.toMatch(/IFCSURFACESTYLE\('paving'/);
    const groundIfc = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    groundIfc.storeys[0]!.slabs[0]!.material = "ground";
    expect(await text(groundIfc)).not.toMatch(/IFCSURFACESTYLE\('paving'/);
  });

  it("styles a grass slab with the grass colour, distinct from concrete, ground and paving", async () => {
    const grass = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    grass.storeys[0]!.slabs[0]!.material = "grass";
    const grassIfc = await text(grass);
    expect(grassIfc).toMatch(/IFCSURFACESTYLE\('grass'/);
    const concreteIfc = await text(model);
    expect(concreteIfc).not.toMatch(/IFCSURFACESTYLE\('grass'/);
    const groundIfc = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    groundIfc.storeys[0]!.slabs[0]!.material = "ground";
    expect(await text(groundIfc)).not.toMatch(/IFCSURFACESTYLE\('grass'/);
    const pavingIfc = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    pavingIfc.storeys[0]!.slabs[0]!.material = "paving";
    expect(await text(pavingIfc)).not.toMatch(/IFCSURFACESTYLE\('grass'/);
  });

  it("styles a soil slab with the soil colour, distinct from concrete, ground, paving and grass", async () => {
    const soil = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    soil.storeys[0]!.slabs[0]!.material = "soil";
    const soilIfc = await text(soil);
    expect(soilIfc).toMatch(/IFCSURFACESTYLE\('soil'/);
    const concreteIfc = await text(model);
    expect(concreteIfc).not.toMatch(/IFCSURFACESTYLE\('soil'/);
    for (const material of ["ground", "paving", "grass"] as const) {
      const other = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
      other.storeys[0]!.slabs[0]!.material = material;
      expect(await text(other)).not.toMatch(/IFCSURFACESTYLE\('soil'/);
    }
  });

  it("keeps the terrain colour far enough from every other style for the viewer to recognise it", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const terrain = STYLES.terrain.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "terrain") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - terrain[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });

  it("keeps the ground colour far enough from every other style for the viewer to recognise it", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const ground = STYLES.ground.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "ground") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - ground[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });

  it("keeps the furniture, sanitary and door panel colours far enough from every other style and from each other", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    for (const mine of ["furniture", "sanitary", "doorPanel"] as const) {
      const rgb = STYLES[mine].rgb.map(toLinear);
      for (const [name, { rgb: other }] of Object.entries(STYLES)) {
        if (name === mine) continue;
        const d = Math.hypot(...other.map((c, i) => toLinear(c) - rgb[i]!));
        expect(d, `${mine} against ${name}`).toBeGreaterThanOrEqual(0.02);
      }
    }
  });

  it("keeps the roof colour far enough from every other style for the viewer to recognise it", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const roof = STYLES.roof.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "roof") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - roof[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });

  it("keeps the paving colour far enough from every other style for the viewer to recognise it", async () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const paving = STYLES.paving.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "paving") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - paving[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
    // The viewer's classifier recognises the colour as paving.
    const [THREE, { styleOfColour }] = await Promise.all([
      import("three"),
      import("../src/frontend/scene/style-of.js"),
    ]);
    const colour = new THREE.Color().setRGB(...STYLES.paving.rgb, THREE.SRGBColorSpace);
    expect(styleOfColour(colour)).toBe("paving");
  });

  it("keeps the grass colour far enough from every other style for the viewer to recognise it", async () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const grass = STYLES.grass.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "grass") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - grass[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
    // The viewer's classifier recognises the colour as grass.
    const [THREE, { styleOfColour }] = await Promise.all([
      import("three"),
      import("../src/frontend/scene/style-of.js"),
    ]);
    const colour = new THREE.Color().setRGB(...STYLES.grass.rgb, THREE.SRGBColorSpace);
    expect(styleOfColour(colour)).toBe("grass");
  });

  it("keeps the soil colour far enough from every other style for the viewer to recognise it", async () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const soil = STYLES.soil.rgb.map(toLinear);
    let nearest = "";
    let nearestDistance = Infinity;
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "soil") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - soil[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
      if (d < nearestDistance) {
        nearest = name;
        nearestDistance = d;
      }
    }
    expect(nearest).toBe("doorPanel");
    // The viewer's classifier recognises the colour as soil.
    const [THREE, { styleOfColour }] = await Promise.all([
      import("three"),
      import("../src/frontend/scene/style-of.js"),
    ]);
    const colour = new THREE.Color().setRGB(...STYLES.soil.rgb, THREE.SRGBColorSpace);
    expect(styleOfColour(colour)).toBe("soil");
  });

  it("keeps the PVC door colours far enough from every other style and from each other", async () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    for (const mine of ["doorPvc", "doorPvcPanel"] as const) {
      const rgb = STYLES[mine].rgb.map(toLinear);
      for (const [name, { rgb: other }] of Object.entries(STYLES)) {
        if (name === mine) continue;
        const d = Math.hypot(...other.map((c, i) => toLinear(c) - rgb[i]!));
        expect(d, `${mine} against ${name}`).toBeGreaterThanOrEqual(0.02);
      }
    }
    // The viewer's classifier recognises each colour as itself.
    const [THREE, { styleOfColour }] = await Promise.all([
      import("three"),
      import("../src/frontend/scene/style-of.js"),
    ]);
    for (const mine of ["doorPvc", "doorPvcPanel"] as const) {
      const [r, g, b] = STYLES[mine].rgb;
      const colour = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
      expect(styleOfColour(colour), mine).toBe(mine);
    }
  });

  it("derives element GlobalIds from element ids", async () => {
    const ifc = await text(model);
    for (const id of ["wall-south", "door-front", "window-bathroom", "slab-ground", "room-hall", "storey-ground"]) {
      expect(ifc).toContain(`('${ifcGuid(id)}'`);
    }
  });

  it("gives every IfcRoot a unique GlobalId", async () => {
    const ids = globalIds(await text(model));
    expect(ids.length).toBeGreaterThan(50);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("writes components as door and window types, declared in the project and linked to their openings", async () => {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(await writeIfc(model, { fileName: "t.ifc" }));
    try {
      const tag = (e: number) => api.GetLine(id, e).Tag?.value as string;
      const typeOf = new Map<string, string>();
      for (const rel of ids(api, id, WebIFC.IFCRELDEFINESBYTYPE)) {
        const r = api.GetLine(id, rel);
        for (const o of r.RelatedObjects) typeOf.set(tag(o.value), tag(r.RelatingType.value));
      }
      expect(Object.fromEntries(typeOf)).toEqual({
        "door-front": "door-type-external",
        "door-back": "door-type-external",
        "door-living": "door-type-internal",
        "door-kitchen": "door-type-internal",
        "door-bedroom": "door-type-internal",
        "door-bathroom": "door-type-internal",
        "window-living": "window-type-sash",
        "window-bedroom": "window-type-sash",
        "window-kitchen": "window-type-sash",
        "window-bathroom": "window-type-sash",
        "dormer-living": "window-type-sash",
        "dormer-bedroom": "window-type-sash",
      });
      expect(ids(api, id, WebIFC.IFCDOORTYPE).map(tag).sort()).toEqual(["door-type-external", "door-type-internal"]);
      expect(ids(api, id, WebIFC.IFCWINDOWTYPE).map(tag)).toEqual(["window-type-sash"]);
      const [declares] = ids(api, id, WebIFC.IFCRELDECLARES).map((e) => api.GetLine(id, e));
      expect(declares.RelatedDefinitions).toHaveLength(3);
      expect(api.GetLine(id, declares.RelatingContext.value).constructor.name).toBe("IfcProject");
    } finally {
      api.CloseModel(id);
    }
  });

  it("maps the glazing grid to IFC4 partitioning values on the type and its instances", async () => {
    const read = async (m: BuildingModel) => {
      const api = new WebIFC.IfcAPI();
      await api.Init();
      const id = api.OpenModel(await writeIfc(m, { fileName: "t.ifc" }));
      try {
        const lines = (type: number) => ids(api, id, type).map((e) => api.GetLine(id, e));
        const value = (v: { value?: string } | string | null) => (typeof v === "string" ? v : (v?.value ?? null));
        return {
          types: lines(WebIFC.IFCWINDOWTYPE).map((t) => [
            value(t.PartitioningType),
            value(t.UserDefinedPartitioningType),
          ]),
          instances: lines(WebIFC.IFCWINDOW).map((w) => [
            value(w.PartitioningType),
            value(w.UserDefinedPartitioningType),
          ]),
        };
      } finally {
        api.CloseModel(id);
      }
    };
    const withGlazing = (columns: number[], rows: number[]) => {
      const m = structuredClone(model);
      m.components!.windows[0]!.glazing = { columns, rows, barWidth: mm(60) };
      return m;
    };

    expect(await read(model)).toEqual({
      types: [["SINGLE_PANEL", null]],
      instances: Array(6).fill(["SINGLE_PANEL", null]),
    });
    expect(await read(withGlazing([1, 1], [1]))).toEqual({
      types: [["DOUBLE_PANEL_VERTICAL", null]],
      instances: Array(6).fill(["DOUBLE_PANEL_VERTICAL", null]),
    });
    expect(await read(withGlazing([1, 2, 1], [1, 1]))).toEqual({
      types: [["USERDEFINED", "3x2 grid"]],
      instances: Array(6).fill(["USERDEFINED", "3x2 grid"]),
    });
  });

  it("keeps GlobalIds stable when geometry changes", async () => {
    const thicker = structuredClone(model);
    thicker.storeys[0]!.walls[0]!.thickness = 300 as never;
    const [a, b] = [await text(model), await text(thicker)];
    expect(a).not.toBe(b);
    expect(globalIds(b)).toEqual(globalIds(a));
  });

  it("produces geometry whose volumes match the model, with openings cut", async () => {
    const ifc = await writeIfc(model, { fileName: "t.ifc" });
    expect(await roundTripChecks(model, ifc)).toEqual([]);
    const south = (await ifcGeometry(ifc)).get("wall-south")!;
    expect(south.volume / 1e9).toBeCloseTo(3.84 - 0.378 - 2 * 0.288, 6);
  });

  describe("a splayed reveal", () => {
    const splayed = splayedCottage();
    const openingProfile = (ifc: string, id: string) => {
      // The opening's shape: the profile its body extrudes, found through the IfcOpeningElement's representation.
      const lines = new Map([...ifc.matchAll(/^#(\d+)=(.*);$/gm)].map((m) => [m[1]!, m[2]!]));
      const refs = (line: string) => [...line.matchAll(/#(\d+)/g)].map((m) => m[1]!);
      const opening = [...lines.values()].find(
        (l) => l.startsWith("IFCOPENINGELEMENT(") && l.includes(`'${id} opening'`),
      )!;
      let frontier = refs(opening);
      for (let depth = 0; depth < 6; depth++) {
        const profile = frontier
          .map((r) => lines.get(r)!)
          .find((l) => /^IFC(ARBITRARYCLOSED|RECTANGLE)PROFILEDEF\(/.test(l));
        if (profile) return { profile, lines, refs };
        frontier = frontier.flatMap((r) => refs(lines.get(r) ?? ""));
      }
      throw new Error(`no profile for ${id}`);
    };

    it("voids the wall with the outline, square on one side and splayed on the other, 10 mm past each face", async () => {
      const ifc = await text(splayed);
      const { profile, lines, refs } = openingProfile(ifc, "window-living");
      expect(profile).toMatch(/^IFCARBITRARYCLOSEDPROFILEDEF\(/);
      const polyline = lines.get(refs(profile)[0]!)!;
      const points = refs(polyline).map((r) =>
        lines
          .get(r)!
          .match(/\(([-\d.E]+),([-\d.E]+)\)/)!
          .slice(1)
          .map(Number),
      );
      // Opening-local x from its near jamb; y across the left-justified 200 mm wall, inside (left) at 200.
      expect(points).toEqual([
        [0, -10],
        [1200, -10],
        [1200, 100],
        [1310, 210],
        [-110, 210],
        [0, 100],
        [0, -10],
      ]);
    });

    it("keeps a rectangle for windows without a reveal", async () => {
      const ifc = await text(splayed);
      expect(openingProfile(ifc, "window-bedroom").profile).toMatch(/^IFCRECTANGLEPROFILEDEF\(/);
    });

    it("cuts the splayed volume from the wall, as the round-trip expects", async () => {
      const ifc = await writeIfc(splayed, { fileName: "t.ifc" });
      expect(await roundTripChecks(splayed, ifc)).toEqual([]);
      // The living-room window cuts 1.2 × 0.2 × 1.2 m plus two 0.1 × 0.1 / 2 m triangles up its 1.2 m.
      const south = (await ifcGeometry(ifc)).get("wall-south")!;
      expect(south.volume / 1e9).toBeCloseTo(3.84 - 0.378 - 2 * 0.288 - 0.012, 6);
    });

    it("reports the wall when the IFC void is square but the model is splayed", async () => {
      const square = await writeIfc(model, { fileName: "t.ifc" }); // the same cottage, unsplayed
      const issues = await roundTripChecks(splayed, square);
      expect(issues.map((i) => i.id)).toEqual(["wall-south"]);
      expect(issues[0]!.message).toMatch(/wall \(after opening cuts\) volume/);
    });
  });
});

describe("a pitched wall", () => {
  const gable = () => {
    const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    m.storeys[0]!.walls = [
      makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
        thickness: mm(200),
        profile: [
          { along: mm(0), up: mm(1200) },
          { along: mm(2000), up: mm(2600) },
          { along: mm(4000), up: mm(1200) },
        ],
        justification: "left",
      }),
    ];
    m.storeys[0]!.openings = [];
    return m;
  };

  it("meshes the gable and round-trips its profile area × thickness", async () => {
    const m = gable();
    const ifc = await writeIfc(m, { fileName: "t.ifc" });
    expect(await roundTripChecks(m, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    // Side area = 4000×1200 + (2600−1200)×4000/2 = 7.6e6 mm²; × 200 mm = 1.52 m³.
    expect(geom.get("wall-gable")!.volume / 1e9).toBeCloseTo(1.52, 6);
  });

  it("cuts a recess from the gable by its width × depth × height, whatever the wall's top does", async () => {
    const m = gable();
    const wall = m.storeys[0]!.walls[0]!;
    // 700 wide, 100 deep and 1000 tall from the floor, in the inside (north) face where the top edge is over 1.5 m.
    m.storeys[0]!.recesses = [
      recess("recess-alcove", wall, "north", mm(500), { width: mm(700), depth: mm(100), height: mm(1000) }),
    ];
    expect(checkModel(m).filter((i) => i.id === "recess-alcove")).toEqual([]);
    const ifc = await writeIfc(m, { fileName: "t.ifc" });
    expect(await roundTripChecks(m, ifc)).toEqual([]);
    expect((await ifcGeometry(ifc)).get("wall-gable")!.volume / 1e9).toBeCloseTo(1.52 - 0.7 * 0.1 * 1.0, 6);
  });
});

describe("a stair in IFC", () => {
  const stairModel = BuildingModelSchema.parse(JSON.parse(JSON.stringify(twoStorey)));
  const stair = stairModel.storeys[0]!.stairs![0]!;
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "stair.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));

  /** Open the written IFC and read every line of one entity type. */
  async function lines(ifc: Uint8Array, type: number) {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return ids(api, id, type).map((e) => api.GetLine(id, e));
    } finally {
      api.CloseModel(id);
    }
  }

  it("writes the stair as a bodyless IfcStair container typed by its flights' turn", async () => {
    const [container] = await lines(await write(stairModel), WebIFC.IFCSTAIR);
    expect(container!.Tag.value).toBe("stair-main");
    expect(enumValue(container!.PredefinedType)).toBe("HALF_TURN_STAIR");
    expect(container!.Representation).toBeNull();
  });

  it("types a straight stair and an odd angle", async () => {
    const straight = structuredClone(stairModel);
    straight.storeys[0]!.stairs![0]!.segments = [structuredClone(stair.segments[0]!)];
    expect(enumValue((await lines(await write(straight), WebIFC.IFCSTAIR))[0]!.PredefinedType)).toBe(
      "STRAIGHT_RUN_STAIR",
    );

    const odd = structuredClone(stairModel);
    const upper = odd.storeys[0]!.stairs![0]!.segments[2]!;
    if (upper.kind === "flight") upper.end = { x: upper.start.x - 1800, y: upper.start.y + 1800 } as never; // 135° turn
    expect(enumValue((await lines(await write(odd), WebIFC.IFCSTAIR))[0]!.PredefinedType)).toBe("NOTDEFINED");
  });

  it("writes each flight with the IFC4 riser and tread attributes", async () => {
    const flights = await lines(await write(stairModel), WebIFC.IFCSTAIRFLIGHT);
    expect(flights).toHaveLength(2);
    for (const f of flights) {
      expect(f.NumberOfRisers?.value ?? f.NumberOfRisers).toBe(8);
      expect(f.NumberOfTreads?.value ?? f.NumberOfTreads).toBe(7);
      expect(f.RiserHeight?.value ?? f.RiserHeight).toBeCloseTo(190.625, 9);
      expect(f.TreadLength?.value ?? f.TreadLength).toBeCloseTo(1800 / 7, 6);
      expect(enumValue(f.PredefinedType)).toBe("STRAIGHT");
    }
    expect(flights.map((f) => f.Tag.value).sort()).toEqual(["stair-flight-lower", "stair-flight-upper"]);
  });

  it("writes each landing as an IfcSlab LANDING", async () => {
    const slabs = await lines(await write(stairModel), WebIFC.IFCSLAB);
    const landing = slabs.find((s) => s.Tag.value === "stair-landing-half")!;
    expect(enumValue(landing.PredefinedType)).toBe("LANDING");
    expect(slabs.filter((s) => enumValue(s.PredefinedType) === "LANDING")).toHaveLength(1);
  });

  it("aggregates the flights and the landing under the stair, and contains only the stair", async () => {
    const ifc = await write(stairModel);
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      const tag = (e: number) => api.GetLine(id, e).Tag?.value as string;
      const aggregates = ids(api, id, WebIFC.IFCRELAGGREGATES).map((e) => api.GetLine(id, e));
      const stairRel = aggregates.filter((r) => tag(r.RelatingObject.value) === "stair-main");
      expect(stairRel).toHaveLength(1);
      expect(stairRel[0]!.RelatedObjects.map((o: { value: number }) => tag(o.value)).sort()).toEqual([
        "stair-flight-lower",
        "stair-flight-upper",
        "stair-landing-half",
      ]);
      // Only the container is contained in the storey; the parts reach it through the aggregation.
      const contained = ids(api, id, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
        .map((e) => api.GetLine(id, e))
        .flatMap((c) => c.RelatedElements.map((e: { value: number }) => tag(e.value)));
      expect(contained).toContain("stair-main");
      for (const part of ["stair-flight-lower", "stair-flight-upper", "stair-landing-half"])
        expect(contained).not.toContain(part);
    } finally {
      api.CloseModel(id);
    }
  });

  it("derives GlobalIds from the stair, flight and landing ids", async () => {
    const ifc = new TextDecoder().decode(await write(stairModel));
    for (const key of [
      "stair-main",
      "stair-flight-lower",
      "stair-flight-upper",
      "stair-landing-half",
      "stair-main#aggregates",
    ]) {
      expect(ifc).toContain(`('${ifcGuid(key)}'`);
    }
  });

  it("styles both flights and the landing, and leaves the container unstyled", async () => {
    const ifc = new TextDecoder().decode(await write(stairModel));
    const style = /#(\d+)=IFCSURFACESTYLE\('stair'/.exec(ifc)![1];
    const styled = ifc.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? [];
    expect(styled).toHaveLength(3); // two flights and one landing; the container has no body to style
  });

  it("matches the flight and landing volumes in the round-trip", async () => {
    const ifc = await write(stairModel);
    expect(await roundTripChecks(stairModel, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    // Flight: stepped area less the tapered soffit, × width. run 1800, rise 1525, riser 190.625,
    // waist 150: (run×rise/2 − run×(rise−riser−waist)/2) × width.
    expect(geom.get("stair-flight-lower")!.volume).toBeCloseTo(
      ((1800 * 1525) / 2 - (1800 * (1525 - 190.625 - 150)) / 2) * 800,
      0,
    );
    // Landing: 800 × 1600 outline × 150 thick.
    expect(geom.get("stair-landing-half")!.volume).toBeCloseTo(800 * 1600 * 150, 0);
    expect(geom.has("stair-main")).toBe(false); // the container has no body, and is not expected to
  });

  it("reports a stair part the IFC has no geometry for", async () => {
    const ifc = await write(stairModel);
    const ghost = structuredClone(stairModel);
    ghost.storeys[0]!.stairs![0]!.segments.push({
      kind: "flight",
      id: "stair-flight-ghost",
      start: { x: 0, y: 0 },
      end: { x: 1800, y: 0 },
      width: 800,
      risers: 8,
    } as never);
    const issues = await roundTripChecks(ghost, ifc);
    expect(issues.map((i) => i.id)).toContain("stair-flight-ghost");
    expect(issues.find((i) => i.id === "stair-flight-ghost")!.message).toMatch(/no geometry for this stair flight/);
  });

  it("reports a landing whose volume the IFC does not match", async () => {
    const ifc = await write(stairModel);
    const thicker = structuredClone(stairModel);
    const landing = thicker.storeys[0]!.stairs![0]!.segments[1]!;
    if (landing.kind === "landing") landing.thickness = 300 as never;
    const issues = await roundTripChecks(thicker, ifc);
    expect(issues.map((i) => i.id)).toEqual(["stair-landing-half"]);
    expect(issues[0]!.message).toMatch(/stair landing volume/);
  });
});

describe("a winding stair in IFC", () => {
  const winding = BuildingModelSchema.parse(JSON.parse(JSON.stringify(winderStair)));
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "winder.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));
  const num = (v: any) => v?.value ?? v;

  async function lines(ifc: Uint8Array, type: number) {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return ids(api, id, type).map((e) => api.GetLine(id, e));
    } finally {
      api.CloseModel(id);
    }
  }

  /** The extrusion depths of a flight's solids, read from the written file. */
  const solidDepths = (ifc: string, tag: string): number[] => {
    const flight = new RegExp(`^#\\d+=IFCSTAIRFLIGHT\\([^\n]*,#\\d+,#(\\d+),'${tag}',`, "m");
    const shape = new RegExp(`^#${flight.exec(ifc)![1]}=IFCPRODUCTDEFINITIONSHAPE\\(\\$,\\$,\\(#(\\d+)\\)\\)`, "m");
    const rep = new RegExp(`^#${shape.exec(ifc)![1]}=IFCSHAPEREPRESENTATION\\([^\n]*,\\(([^)]*)\\)\\);`, "m");
    return rep
      .exec(ifc)![1]!
      .split(",")
      .map((ref) => Number(new RegExp(`^${ref}=IFCEXTRUDEDAREASOLID\\([^\n]*,([\\d.]+)\\);`, "m").exec(ifc)![1]));
  };

  it("types the stair a quarter winding stair, bodyless like any stair", async () => {
    const [container] = await lines(await write(winding), WebIFC.IFCSTAIR);
    expect(container!.Tag.value).toBe("stair-main");
    expect(enumValue(container!.PredefinedType)).toBe("QUARTER_WINDING_STAIR");
    expect(container!.Representation).toBeNull();
  });

  it("types a winder turning through another angle, or going on to turn again, NOTDEFINED", async () => {
    const wide = structuredClone(winding);
    const w = wide.storeys[0]!.stairs![0]!.segments[0]!;
    if (w.kind === "winder") w.outline = [w.pivot, { x: 3879, y: 3450 }, { x: 3879, y: 4800 }, w.entry] as never; // about 120°
    expect(enumValue((await lines(await write(wide), WebIFC.IFCSTAIR))[0]!.PredefinedType)).toBe("NOTDEFINED");

    const longer = structuredClone(winding);
    const segs = longer.storeys[0]!.stairs![0]!.segments;
    segs.push({ kind: "landing", id: "stair-landing-x", outline: (segs[0] as any).outline, thickness: 150 } as never);
    segs.push({ ...(segs[1] as any), id: "stair-flight-x" });
    expect(enumValue((await lines(await write(longer), WebIFC.IFCSTAIR))[0]!.PredefinedType)).toBe("NOTDEFINED");
  });

  it("still calls a winder a quarter turn when its points put it a fraction of a degree off", async () => {
    const off = structuredClone(winding);
    const w = off.storeys[0]!.stairs![0]!.segments[0]!;
    if (w.kind === "winder") w.outline = [w.pivot, { x: 4000, y: 3908 }, { x: 4000, y: 4800 }, w.entry] as never; // 89.5°
    expect(enumValue((await lines(await write(off), WebIFC.IFCSTAIR))[0]!.PredefinedType)).toBe(
      "QUARTER_WINDING_STAIR",
    );
  });

  it("writes the winder as a WINDER flight whose treads are its risers, with no tread length", async () => {
    const flights = await lines(await write(winding), WebIFC.IFCSTAIRFLIGHT);
    const winder = flights.find((f) => f.Tag.value === "stair-winder-turn")!;
    expect(num(winder.NumberOfRisers)).toBe(3);
    expect(num(winder.NumberOfTreads)).toBe(3);
    expect(num(winder.RiserHeight)).toBe(250);
    expect(winder.TreadLength).toBeNull();
    expect(enumValue(winder.PredefinedType)).toBe("WINDER");
    const straight = flights.find((f) => f.Tag.value === "stair-flight-main")!;
    expect([num(straight.NumberOfRisers), num(straight.NumberOfTreads), enumValue(straight.PredefinedType)]).toEqual([
      8,
      7,
      "STRAIGHT",
    ]);
  });

  it("gives the winder one solid per tread, the k-th rising k risers", async () => {
    const ifc = new TextDecoder().decode(await write(winding));
    expect(solidDepths(ifc, "stair-winder-turn")).toEqual([250, 500, 750]);
    expect(solidDepths(ifc, "stair-flight-main")).toHaveLength(1);
  });

  it("aggregates the winder and the flight under the stair, with GlobalIds from their ids", async () => {
    const ifc = new TextDecoder().decode(await write(winding));
    for (const id of ["stair-main", "stair-winder-turn", "stair-flight-main", "stair-main#aggregates"])
      expect(ifc).toContain(`('${ifcGuid(id)}'`);
    const rel = /IFCRELAGGREGATES\('[^']+',\$,\$,\$,#(\d+),\(([^)]*)\)\)/.exec(
      ifc.split("\n").find((l) => l.includes(ifcGuid("stair-main#aggregates")))!,
    )!;
    expect(rel[2]!.split(",")).toHaveLength(2);
  });

  it("gives the winder's solids the stair colour, the same as the flight's", async () => {
    const ifc = new TextDecoder().decode(await write(winding));
    const style = /#(\d+)=IFCSURFACESTYLE\('stair'/.exec(ifc)![1];
    const styled = ifc.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? [];
    expect(styled).toHaveLength(4); // three treads and one flight
  });

  it("matches the winder's volume in the round-trip", async () => {
    const ifc = await write(winding);
    expect(await roundTripChecks(winding, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    // Treads of a 900 mm square at 250, 500 and 750 mm: the two triangles and the quadrilateral sum
    // to 810000 mm², and the heights are symmetric, so the volume is 810000 × 500.
    expect(Math.abs(geom.get("stair-winder-turn")!.volume - 405_000_000) / 405_000_000).toBeLessThan(1e-6);
  });

  it("reports a winder whose riser count the IFC does not match", async () => {
    const ifc = await write(winding);
    const wrong = structuredClone(winding);
    const w = wrong.storeys[0]!.stairs![0]!.segments[0]!;
    if (w.kind === "winder") w.risers = 4;
    const issues = await roundTripChecks(wrong, ifc);
    expect(issues.map((i) => i.id)).toContain("stair-winder-turn");
    expect(issues.find((i) => i.id === "stair-winder-turn")!.message).toMatch(/stair winder volume/);
  });

  const closing = BuildingModelSchema.parse(JSON.parse(JSON.stringify(closingWinder)));

  /** The Z of a stair flight's placement, read from the written file. */
  const placementZ = (ifc: string, tag: string): number => {
    const flight = new RegExp(`^#\\d+=IFCSTAIRFLIGHT\\([^\\n]*,#(\\d+),#\\d+,'${tag}',`, "m");
    const local = new RegExp(`^#${flight.exec(ifc)![1]}=IFCLOCALPLACEMENT\\([^\\n]*,#(\\d+)\\)`, "m");
    const axis = new RegExp(`^#${local.exec(ifc)![1]}=IFCAXIS2PLACEMENT3D\\(#(\\d+)`, "m");
    const point = new RegExp(`^#${axis.exec(ifc)![1]}=IFCCARTESIANPOINT\\(\\(([^)]*)\\)\\)`, "m");
    return Number(point.exec(ifc)![1]!.split(",")[2]);
  };

  it("types a stair with winders at both ends as a two quarter winding stair", async () => {
    const [container] = await lines(await write(closing), WebIFC.IFCSTAIR);
    expect(enumValue(container!.PredefinedType)).toBe("TWO_QUARTER_WINDING_STAIR");
  });

  it("types a flight followed by a closing winder as a quarter winding stair", async () => {
    const only = structuredClone(closing);
    const [bottom, flight, top] = only.storeys[0]!.stairs![0]!.segments;
    if (bottom?.kind === "winder" && flight?.kind === "flight" && top?.kind === "winder")
      only.storeys[0]!.stairs![0]!.segments = [flight, top];
    const [container] = await lines(await write(only), WebIFC.IFCSTAIR);
    expect(enumValue(container!.PredefinedType)).toBe("QUARTER_WINDING_STAIR");
  });

  it("places a closing winder's treads one riser below its base", async () => {
    const ifc = new TextDecoder().decode(await write(closing));
    expect(solidDepths(ifc, "stair-winder-top")).toEqual([200, 400, 600]);
    expect(placementZ(ifc, "stair-winder-top")).toBe(1200);
    expect(placementZ(ifc, "stair-winder-bottom")).toBe(0);
  });

  it("matches both winders' volumes in the round-trip", async () => {
    expect(await roundTripChecks(closing, await write(closing))).toEqual([]);
  });
});

describe("a railing in IFC", () => {
  const railingModel = (() => {
    const base = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    base.storeys[0]!.railings = [
      railing("railing-level", pt(mm(0), mm(0)), pt(m(3), mm(0)), { height: mm(900) }),
      railing("railing-sloped", pt(mm(0), mm(1000)), pt(mm(880), mm(1000)), {
        height: mm(900),
        startBase: mm(150),
        endBase: mm(600),
      }),
      railing("railing-wall", pt(mm(0), mm(2000)), pt(mm(880), mm(2000)), {
        height: mm(900),
        mounting: "wall",
      }),
    ];
    return base;
  })();
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "railing.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));

  async function lines(ifc: Uint8Array, type: number) {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return ids(api, id, type).map((e) => api.GetLine(id, e));
    } finally {
      api.CloseModel(id);
    }
  }

  it("writes level free-standing railings as GUARDRAIL, and sloped or wall-mounted ones as HANDRAIL", async () => {
    const railings = await lines(await write(railingModel), WebIFC.IFCRAILING);
    const byTag = new Map(railings.map((r) => [r.Tag.value as string, r]));
    expect(enumValue(byTag.get("railing-level")!.PredefinedType)).toBe("GUARDRAIL");
    expect(enumValue(byTag.get("railing-sloped")!.PredefinedType)).toBe("HANDRAIL");
    expect(enumValue(byTag.get("railing-wall")!.PredefinedType)).toBe("HANDRAIL"); // a level landing run is still a handrail
    expect(byTag.get("railing-level")!.Name.value).toBe("railing-level");
  });

  it("writes a wall-mounted railing as a rail-only body", async () => {
    const ifc = await write(railingModel);
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      const wallLine = ids(api, id, WebIFC.IFCRAILING)
        .map((e) => api.GetLine(id, e))
        .find((r) => r.Tag.value === "railing-wall")!;
      const shape = api.GetLine(id, wallLine.Representation.value);
      const body = api.GetLine(id, shape.Representations[0].value);
      expect(body.Items).toHaveLength(1);
      const railSolid = api.GetLine(id, body.Items[0].value);
      const depth = railSolid.Depth.value ?? railSolid.Depth;
      expect(depth).toBeCloseTo(880, 6); // the rail along the run, not a 900 mm post
    } finally {
      api.CloseModel(id);
    }
  });

  it("styles every rail and post with the railing colour", async () => {
    const text = new TextDecoder().decode(await write(railingModel));
    const style = /#(\d+)=IFCSURFACESTYLE\('railing'/.exec(text)![1];
    const styled = text.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? [];
    expect(styled).toHaveLength(30); // 21 for the 3 m level run, 8 for the sloped run, 1 for the wall rail
  });

  it("orients the rail along the 3D run, not straight up", async () => {
    const ifc = await write(railingModel);
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      const railingLine = ids(api, id, WebIFC.IFCRAILING)
        .map((e) => api.GetLine(id, e))
        .find((r) => r.Tag.value === "railing-sloped")!;
      const shape = api.GetLine(id, railingLine.Representation.value);
      const body = api.GetLine(id, shape.Representations[0].value);
      const railSolid = api.GetLine(id, body.Items[0].value);
      const depth = railSolid.Depth.value ?? railSolid.Depth;
      expect(depth).toBeCloseTo(Math.hypot(880, 450), 6);
      const position = api.GetLine(id, railSolid.Position.value);
      const axis = api.GetLine(id, position.Axis.value);
      const ratios = axis.DirectionRatios.map((v: { value?: number } | number) =>
        typeof v === "number" ? v : v.value,
      );
      expect(ratios[2]).toBeGreaterThan(0.4); // the slope, not a vertical box
    } finally {
      api.CloseModel(id);
    }
  });

  it("matches the rail and post volumes in the round-trip", async () => {
    const ifc = await write(railingModel);
    expect(await roundTripChecks(railingModel, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    for (const r of railingModel.storeys[0]!.railings!)
      expect(geom.get(r.id)!.volume).toBeCloseTo(railingGeometry(r).volume, 0);
  });
});

describe("a roof in IFC", () => {
  const roofModel = roofedCottage();
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "roof.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));
  const num = (v: { value?: number } | number) => (typeof v === "number" ? v : v.value!);

  async function open<T>(ifc: Uint8Array, read: (api: WebIFC.IfcAPI, id: number) => T): Promise<T> {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return read(api, id);
    } finally {
      api.CloseModel(id);
    }
  }

  it("writes each roof as a bodiless IfcRoof with its planes as aggregated IfcSlab ROOF", async () => {
    const ifc = await write(roofModel);
    const got = await open(ifc, (api, id) => {
      const roofs = ids(api, id, WebIFC.IFCROOF).map((e) => api.GetLine(id, e));
      const slabs = ids(api, id, WebIFC.IFCSLAB).map((e) => api.GetLine(id, e));
      const aggregates = ids(api, id, WebIFC.IFCRELAGGREGATES).map((e) => api.GetLine(id, e));
      const tagOf = (h: { value: number }) => api.GetLine(id, h.value).Tag?.value as string | undefined;
      return {
        roofs: roofs.map((r) => ({
          tag: r.Tag.value,
          name: r.Name.value,
          type: enumValue(r.PredefinedType),
          body: r.Representation,
        })),
        planes: slabs
          .filter((s) => enumValue(s.PredefinedType) === "ROOF")
          .map((s) => ({ tag: s.Tag.value, name: s.Name.value })),
        parts: aggregates
          .filter((a) => tagOf(a.RelatingObject)?.startsWith("roof-"))
          .map((a) => [tagOf(a.RelatingObject), a.RelatedObjects.map(tagOf)]),
      };
    });
    expect(got.roofs).toEqual([
      { tag: "roof-gable", name: "roof-gable", type: "NOTDEFINED", body: null },
      { tag: "roof-mono", name: "roof-mono", type: "SHED_ROOF", body: null },
      { tag: "roof-flat", name: "roof-flat", type: "FLAT_ROOF", body: null },
    ]);
    expect(got.planes.map((p) => p.tag)).toEqual([
      "roof-gable-front",
      "roof-gable-rear",
      "roof-mono-plane",
      "roof-flat-plane",
    ]);
    expect(got.planes.every((p) => p.name === p.tag)).toBe(true);
    expect(got.parts).toEqual([
      ["roof-gable", ["roof-gable-front", "roof-gable-rear"]],
      ["roof-mono", ["roof-mono-plane"]],
      ["roof-flat", ["roof-flat-plane"]],
    ]);
  });

  it("styles every plane with the roof colour", async () => {
    const text = new TextDecoder().decode(await write(roofModel));
    const style = /#(\d+)=IFCSURFACESTYLE\('roof'/.exec(text)![1];
    const styled = text.match(new RegExp(`IFCSTYLEDITEM\\(#\\d+,\\(#${style}\\)`, "g")) ?? [];
    expect(styled).toHaveLength(4);
  });

  it("places a plane in its underside and extrudes it along global +Z, not square to the slope", async () => {
    // Eaves along +y at x = 8000, so uphill is −x: X along +y, Z leaning downhill (+x), up 35° from vertical.
    const plane = roofModel.storeys[0]!.roofs![0]!.planes[1]!;
    const got = await open(await write(roofModel), (api, id) => {
      const slab = ids(api, id, WebIFC.IFCSLAB)
        .map((e) => api.GetLine(id, e))
        .find((s) => s.Tag.value === "roof-gable-rear")!;
      const at = api.GetLine(id, api.GetLine(id, slab.ObjectPlacement.value).RelativePlacement.value);
      const shape = api.GetLine(id, slab.Representation.value);
      const body = api.GetLine(id, shape.Representations[0].value);
      const solid = api.GetLine(id, body.Items[0].value);
      const ratios = (h: { value: number }) => api.GetLine(id, h.value).DirectionRatios.map(num);
      return {
        origin: api.GetLine(id, at.Location.value).Coordinates.map(num),
        axis: ratios(at.Axis),
        ref: ratios(at.RefDirection),
        direction: ratios(solid.ExtrudedDirection),
        depth: num(solid.Depth),
      };
    });
    const r = (35 * Math.PI) / 180;
    expect(got.origin).toEqual([8000, 0, 2500]);
    expect(got.ref[0]).toBeCloseTo(0, 9);
    expect(got.ref[1]).toBeCloseTo(1, 9);
    expect(got.axis[0]).toBeCloseTo(Math.sin(r), 9);
    expect(got.axis[2]).toBeCloseTo(Math.cos(r), 9);
    // Global +Z in the frame: (0, sin, cos), so the edges are plumb; a square extrusion would be (0, 0, 1).
    expect(got.direction[0]).toBeCloseTo(0, 9);
    expect(got.direction[1]).toBeCloseTo(Math.sin(r), 9);
    expect(got.direction[2]).toBeCloseTo(Math.cos(r), 9);
    expect(got.depth).toBeCloseTo(verticalDepth(plane), 6);
    expect(got.depth).toBeCloseTo(200 / Math.cos(r), 6);
  });

  it("matches every plane's volume in the round-trip, and keeps the edges plumb", async () => {
    const ifc = await write(roofModel);
    expect(await roundTripChecks(roofModel, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    for (const p of roofModel.storeys[0]!.roofs!.flatMap((r) => r.planes))
      expect(geom.get(p.id)!.volume / 1e9, p.id).toBeCloseTo(planeVolume(p) / 1e9, 6);
    expect(geom.has("roof-gable")).toBe(false); // the container has no body
  });

  it("reports a plane whose IFC volume differs from the model", async () => {
    const ifc = await write(roofModel);
    const thicker = structuredClone(roofModel);
    thicker.storeys[0]!.roofs![0]!.planes[0]!.thickness = mm(300);
    const issues = await roundTripChecks(thicker, ifc);
    expect(issues.map((i) => i.id)).toEqual(["roof-gable-front"]);
    expect(issues[0]!.message).toMatch(/roof plane volume/);
  });
});

describe("roof windows in IFC", () => {
  const roofModel = roofWindowCottage();
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "roof-windows.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));
  const num = (v: { value?: number } | number) => (typeof v === "number" ? v : v.value!);

  async function open<T>(ifc: Uint8Array, read: (api: WebIFC.IfcAPI, id: number) => T): Promise<T> {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return read(api, id);
    } finally {
      api.CloseModel(id);
    }
  }

  it("cuts each roof window's plane and fills the cut with a SKYLIGHT IfcWindow contained in the storey", async () => {
    const got = await open(await write(roofModel), (api, id) => {
      const line = (h: { value: number }) => api.GetLine(id, h.value);
      const tag = (h: { value: number }) => line(h).Tag?.value as string | undefined;
      const voids = ids(api, id, WebIFC.IFCRELVOIDSELEMENT).map((e) => api.GetLine(id, e));
      const fills = ids(api, id, WebIFC.IFCRELFILLSELEMENT).map((e) => api.GetLine(id, e));
      const windows = ids(api, id, WebIFC.IFCWINDOW).map((e) => api.GetLine(id, e));
      const contained = ids(api, id, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
        .map((e) => api.GetLine(id, e))
        .flatMap((r) => r.RelatedElements.map(tag));
      return ["roof-window-gable", "roof-window-flat"].map((w) => {
        const fill = fills.find((f) => tag(f.RelatedBuildingElement) === w)!;
        const voided = voids.find((v) => v.RelatedOpeningElement.value === fill.RelatingOpeningElement.value)!;
        const win = windows.find((x) => x.Tag.value === w)!;
        return {
          host: tag(voided.RelatingBuildingElement),
          type: enumValue(win.PredefinedType),
          size: [num(win.OverallWidth), num(win.OverallHeight)],
          contained: contained.includes(w),
        };
      });
    });
    expect(got).toEqual([
      { host: "roof-gable-rear", type: "SKYLIGHT", size: [780, 980], contained: true },
      { host: "roof-flat-plane", type: "SKYLIGHT", size: [600, 900], contained: true },
    ]);
  });

  it("places the cut in the plane's frame and extrudes it along the plane's normal, square to the slope", async () => {
    const got = await open(await write(roofModel), (api, id) => {
      const line = (h: { value: number }) => api.GetLine(id, h.value);
      const slab = ids(api, id, WebIFC.IFCSLAB)
        .map((e) => api.GetLine(id, e))
        .find((s) => s.Tag.value === "roof-gable-rear")!;
      const opening = ids(api, id, WebIFC.IFCOPENINGELEMENT)
        .map((e) => api.GetLine(id, e))
        .find((o) => o.Name.value === "roof-window-gable opening")!;
      const placement = line(opening.ObjectPlacement);
      const at = line(placement.RelativePlacement);
      const solid = line(line(line(opening.Representation).Representations[0]).Items[0]);
      return {
        parent: placement.PlacementRelTo.value === slab.ObjectPlacement.value,
        origin: line(at.Location).Coordinates.map(num),
        axis: at.Axis,
        direction: line(solid.ExtrudedDirection).DirectionRatios.map(num),
        depth: num(solid.Depth),
      };
    });
    expect(got).toEqual({ parent: true, origin: [1200, 1000, -10], axis: null, direction: [0, 0, 1], depth: 220 });
  });

  it("lays the window in the slope with its frame's outer face in the plane's top surface", async () => {
    const got = await open(await write(roofModel), (api, id) => {
      const line = (h: { value: number }) => api.GetLine(id, h.value);
      const win = ids(api, id, WebIFC.IFCWINDOW)
        .map((e) => api.GetLine(id, e))
        .find((x) => x.Tag.value === "roof-window-gable")!;
      const at = line(line(win.ObjectPlacement).RelativePlacement);
      return {
        origin: line(at.Location).Coordinates.map(num),
        axis: line(at.Axis).DirectionRatios.map(num),
        ref: line(at.RefDirection).DirectionRatios.map(num),
        items: line(line(win.Representation).Representations[0]).Items.length,
      };
    });
    // In the opening's frame, which starts 10 mm under the underside: the 70 mm frame's centre is 35 mm
    // under the 200 mm plane's top surface. Its up (Z) runs up the slope; its depth (Y) into the roof.
    expect(got.origin).toEqual([390, 0, 200 - 35 + 10]);
    expect(got.axis).toEqual([0, 1, 0]);
    expect(got.ref).toEqual([1, 0, 0]);
    expect(got.items).toBe(5); // one pane and four frame pieces
  });

  it("writes a design only roof windows use as an IfcWindowType SKYLIGHT, and one shared with a wall window as WINDOW", async () => {
    const typeOf = async (m: BuildingModel, tag: string) =>
      open(await write(m), (api, id) =>
        enumValue(
          ids(api, id, WebIFC.IFCWINDOWTYPE)
            .map((e) => api.GetLine(id, e))
            .find((t) => t.Tag.value === tag)!.PredefinedType,
        ),
      );
    expect(await typeOf(roofModel, "window-type-velux")).toBe("SKYLIGHT");
    expect(await typeOf(roofModel, "window-type-sash")).toBe("WINDOW");
    const shared = structuredClone(roofModel);
    shared.storeys[0]!.openings.find((o) => o.id === "roof-window-gable")!.componentId = "window-type-sash";
    expect(await typeOf(shared, "window-type-sash")).toBe("WINDOW");
  });

  it("is byte-identical across runs, its GlobalIds derived from the roof window's id", async () => {
    const [a, b] = [await text(roofModel), await text(roofModel)];
    expect(a).toBe(b);
    for (const key of [
      "roof-window-gable",
      "roof-window-gable#opening",
      "roof-window-gable#voids",
      "roof-window-gable#fills",
    ])
      expect(globalIds(a)).toContain(ifcGuid(key));
  });

  it("round-trips: each plane loses its windows' cuts, and each window has a wall window's volume", async () => {
    const ifc = await write(roofModel);
    expect(await roundTripChecks(roofModel, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    const rear = roofModel.storeys[0]!.roofs![0]!.planes[1]!;
    const cut = roofWindowCut(rear, roofModel.storeys[0]!.openings.find((o) => o.id === "roof-window-gable") as never);
    expect(cut / 1e9).toBeCloseTo(0.78 * 0.98 * 0.2, 9);
    expect(geom.get(rear.id)!.volume / 1e9).toBeCloseTo((planeVolume(rear) - cut) / 1e9, 6);
  });

  it("reports a plane whose IFC still has a roof window's volume", async () => {
    const uncut = structuredClone(roofModel);
    uncut.storeys[0]!.openings = uncut.storeys[0]!.openings.filter((o) => o.id !== "roof-window-gable");
    const issues = await roundTripChecks(roofModel, await write(uncut));
    expect(issues.map((i) => i.id)).toEqual(expect.arrayContaining(["roof-gable-rear"]));
    expect(issues.find((i) => i.id === "roof-gable-rear")!.message).toMatch(
      /roof plane \(after roof window cuts\) volume/,
    );
  });
});

describe("dormers in IFC", () => {
  const dormerModel = dormerCottage();
  const write = (m: BuildingModel) => writeIfc(m, { fileName: "dormers.ifc" });
  const enumValue = (v: unknown) => (typeof v === "string" ? v : ((v as { value?: string } | null)?.value ?? null));
  const num = (v: { value?: number } | number) => (typeof v === "number" ? v : v.value!);

  async function open<T>(ifc: Uint8Array, read: (api: WebIFC.IfcAPI, id: number) => T): Promise<T> {
    const api = new WebIFC.IfcAPI();
    await api.Init();
    const id = api.OpenModel(ifc);
    try {
      return read(api, id);
    } finally {
      api.CloseModel(id);
    }
  }

  it("writes a proxy aggregating three walls, a roof slab and a WINDOW, contained in the storey", async () => {
    const got = await open(await write(dormerModel), (api, id) => {
      const line = (h: { value: number }) => api.GetLine(id, h.value);
      const tag = (h: { value: number }) => line(h).Tag?.value as string | undefined;
      const proxies = ids(api, id, WebIFC.IFCBUILDINGELEMENTPROXY).map((e) => api.GetLine(id, e));
      const proxy = proxies.find((p) => p.Tag.value === "dormer-gable")!;
      const aggregate = ids(api, id, WebIFC.IFCRELAGGREGATES)
        .map((e) => api.GetLine(id, e))
        .find((a) => a.RelatingObject.value === proxy.expressID)!;
      const walls = ids(api, id, WebIFC.IFCWALL)
        .map((e) => api.GetLine(id, e))
        .filter((w) => w.Tag.value === "dormer-gable");
      const slabs = ids(api, id, WebIFC.IFCSLAB)
        .map((e) => api.GetLine(id, e))
        .filter((s) => s.Tag.value === "dormer-gable" && enumValue(s.PredefinedType) === "ROOF");
      const windows = ids(api, id, WebIFC.IFCWINDOW)
        .map((e) => api.GetLine(id, e))
        .filter((w) => w.Tag.value === "dormer-gable");
      const contained = ids(api, id, WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE)
        .map((e) => api.GetLine(id, e))
        .flatMap((r) => r.RelatedElements.map(tag));
      return {
        proxy: proxy !== undefined,
        parts: aggregate.RelatedObjects.map(tag),
        walls: walls.length,
        roofSlabs: slabs.length,
        windows: windows.length,
        type: enumValue(windows[0]!.PredefinedType),
        size: [num(windows[0]!.OverallWidth), num(windows[0]!.OverallHeight)],
        contained: contained.includes("dormer-gable"),
      };
    });
    expect(got).toMatchObject({
      proxy: true,
      walls: 3,
      roofSlabs: 1,
      windows: 1,
      type: "WINDOW",
      size: [900, 1000],
      contained: true,
    });
    expect(got.parts.filter((t: string | undefined) => t === "dormer-gable")).toHaveLength(5);
  });

  it("voids the host plane with no filling, and fills the front wall's opening with the window", async () => {
    const got = await open(await write(dormerModel), (api, id) => {
      const line = (h: { value: number }) => api.GetLine(id, h.value);
      const tag = (h: { value: number }) => line(h).Tag?.value as string | undefined;
      const voids = ids(api, id, WebIFC.IFCRELVOIDSELEMENT).map((e) => api.GetLine(id, e));
      const fills = ids(api, id, WebIFC.IFCRELFILLSELEMENT).map((e) => api.GetLine(id, e));
      const slab = ids(api, id, WebIFC.IFCSLAB)
        .map((e) => api.GetLine(id, e))
        .find((s) => s.Tag.value === "roof-gable-rear")!;
      const wall = ids(api, id, WebIFC.IFCWALL)
        .map((e) => api.GetLine(id, e))
        .find((w) => w.Name.value === "dormer-gable front")!;
      const hostVoid = voids.find((v) => v.RelatingBuildingElement.value === slab.expressID)!;
      const wallVoid = voids.find((v) => v.RelatingBuildingElement.value === wall.expressID)!;
      return {
        hostOpening: line(hostVoid.RelatedOpeningElement).Name.value,
        hostFilled: fills.some((f) => f.RelatingOpeningElement.value === hostVoid.RelatedOpeningElement.value),
        wallOpening: line(wallVoid.RelatedOpeningElement).Name.value,
        wallFilled: tag(
          fills.find((f) => f.RelatingOpeningElement.value === wallVoid.RelatedOpeningElement.value)!
            .RelatedBuildingElement,
        ),
      };
    });
    expect(got).toEqual({
      hostOpening: "dormer-gable opening",
      hostFilled: false,
      wallOpening: "dormer-gable window opening",
      wallFilled: "dormer-gable",
    });
  });

  it("derives every GlobalId from the dormer's id", async () => {
    const ifc = await text(dormerModel);
    for (const key of [
      "dormer-gable",
      "dormer-gable#opening",
      "dormer-gable#voids",
      "dormer-gable#front",
      "dormer-gable#cheek-start",
      "dormer-gable#cheek-end",
      "dormer-gable#roof",
      "dormer-gable#window",
      "dormer-gable#window#opening",
      "dormer-gable#window#voids",
      "dormer-gable#window#fills",
      "dormer-gable#aggregates",
    ])
      expect(globalIds(ifc)).toContain(ifcGuid(key));
  });

  it("writes a component used only by a dormer window as WINDOW", async () => {
    const m = structuredClone(dormerModel);
    m.components!.windows.push({ id: "window-type-casement", name: "Casement", frame: { width: mm(60) } });
    m.storeys[0]!.dormers![0]!.window.componentId = "window-type-casement";
    const typeOf = await open(await write(m), (api, id) =>
      enumValue(
        ids(api, id, WebIFC.IFCWINDOWTYPE)
          .map((e) => api.GetLine(id, e))
          .find((t) => t.Tag.value === "window-type-casement")!.PredefinedType,
      ),
    );
    expect(typeOf).toBe("WINDOW");
  });

  it("round-trips: the plane loses the dormer's cut and the parts add up as COMPOUND", async () => {
    const ifc = await write(dormerModel);
    expect(await roundTripChecks(dormerModel, ifc)).toEqual([]);
    const geom = await ifcGeometry(ifc);
    const d = dormerModel.storeys[0]!.dormers![0]!;
    const plane = dormerModel.storeys[0]!.roofs![0]!.planes[1]!;
    expect(geom.get(plane.id)!.volume / 1e9).toBeCloseTo(
      (planeVolume(plane) - d.width * d.depth * plane.thickness) / 1e9,
      6,
    );
    expect(geom.get(d.id)!.volume / 1e9).toBeCloseTo(dormerVolume(d, plane) / 1e9, 6);
    expect(geom.get(d.id)!.ifcType).toBe("COMPOUND");
    expect(geom.get(d.id)!.parts).toBe(5);
  });

  it("reports a dormer whose IFC parts do not match the model", async () => {
    const ifc = await write(dormerModel);
    const thick = structuredClone(dormerModel);
    thick.storeys[0]!.dormers![0]!.roofThickness = mm(thick.storeys[0]!.dormers![0]!.roofThickness + 20);
    expect((await roundTripChecks(thick, ifc)).map((i) => i.id)).toContain("dormer-gable");
  });
});

describe("recesses in IFC", () => {
  const recessed = recessedCottage;
  const wallVolume = async (m2: BuildingModel) =>
    (await ifcGeometry(await writeIfc(m2, { fileName: "t.ifc" }))).get("wall-south")!.volume;

  it("is a valid model", () => {
    expect(checkModel(recessed())).toEqual([]);
  });

  it("is an IfcOpeningElement RECESS voiding the wall, with nothing filling it", async () => {
    const ifc = await text(recessed());
    const line = (re: RegExp) => [...ifc.matchAll(re)].map((x) => x[0]);
    const recesses = line(/^#\d+=IFCOPENINGELEMENT\([^\n]*'recess-alcove'[^\n]*\.RECESS\.\);$/gm);
    expect(recesses).toHaveLength(1);
    const id = /^#(\d+)=/.exec(recesses[0]!)![1]!;
    const voids = line(new RegExp(`^#\\d+=IFCRELVOIDSELEMENT\\([^\\n]*,#\\d+,#${id}\\);$`, "gm"));
    expect(voids).toHaveLength(1);
    expect(ifc).not.toMatch(new RegExp(`IFCRELFILLSELEMENT\\([^\\n]*#${id}[,)]`));
    expect(ifc.match(/IFCWALL\('[^']+',\$,'wall-south'/g)).toHaveLength(1);
  });

  it("cuts the pocket from the wall and leaves the rest, as the round-trip expects", async () => {
    const m2 = recessed();
    const ifc = await writeIfc(m2, { fileName: "t.ifc" });
    const [issues, geometry] = await Promise.all([roundTripChecks(m2, ifc), ifcGeometry(ifc)]);
    expect(issues).toEqual([]);
    // 8 × 0.2 × 2.4 = 3.84 m³, less the door (0.378) and two windows (0.288 each) already in it, and the
    // 0.7 × 0.1 × 2.0 m pocket: the wall is blind-cut, not cut through.
    const south = geometry.get("wall-south")!;
    expect(south.volume / 1e9).toBeCloseTo(3.84 - 0.378 - 2 * 0.288 - 0.7 * 0.1 * 2, 6);
  });

  it("cuts only as deep as asked", async () => {
    const [shallow, deep] = await Promise.all([
      wallVolume(recessed({ depth: 50 })),
      wallVolume(recessed({ depth: 150 })),
    ]);
    expect((shallow - deep) / 1e9).toBeCloseTo(0.7 * 0.1 * 2, 6);
  });

  it("leaves the wall's body behind a recess: 200 mm deep in a 450 mm wall keeps 250 mm", async () => {
    const m2 = recessed({ depth: 200 });
    m2.storeys[0]!.walls.find((w) => w.id === "wall-south")!.thickness = mm(450);
    const ifc = await writeIfc(m2, { fileName: "t.ifc" });
    const [issues, geometry] = await Promise.all([roundTripChecks(m2, ifc), ifcGeometry(ifc)]);
    expect(issues).toEqual([]);
    // 8 × 0.45 × 2.4 = 8.64 m³, less the door (0.9 × 0.45 × 2.1) and two windows (1.2 × 0.45 × 1.2 each) cut through it,
    // and the 0.7 × 0.2 × 2.0 m pocket: exactly the pocket's volume, so the 250 mm behind it is still there.
    expect(geometry.get("wall-south")!.volume / 1e9).toBeCloseTo(
      8.64 - 0.9 * 0.45 * 2.1 - 2 * 1.2 * 0.45 * 1.2 - 0.28,
      6,
    );
  });

  it("reports the wall when the IFC has no void for the model's recess", async () => {
    const plain = await writeIfc(model, { fileName: "t.ifc" });
    const issues = await roundTripChecks(recessed(), plain);
    expect(issues.map((i) => i.id)).toEqual(["wall-south"]);
    expect(issues[0]!.message).toMatch(/wall \(after opening and recess cuts\) volume/);
  });

  it("keeps the recess's GlobalId when it is built twice or changes size, and gives another recess its own", async () => {
    const guidOf = (ifc: string, id: string) => new RegExp(`IFCOPENINGELEMENT\\('([^']+)'[^\\n]*'${id}'`).exec(ifc)![1];
    const [first, again, wider, other] = await Promise.all([
      text(recessed()),
      text(recessed()),
      text(recessed({ width: 900 })),
      text(recessed({ id: "recess-other" })),
    ]);
    const guid = guidOf(first, "recess-alcove");
    expect(guid).toBe(ifcGuid("recess-alcove"));
    expect(guidOf(again, "recess-alcove")).toBe(guid);
    expect(guidOf(wider, "recess-alcove")).toBe(guid);
    expect(guidOf(other, "recess-other")).toBe(ifcGuid("recess-other"));
    expect(guidOf(other, "recess-other")).not.toBe(guid);
  });

  it("leaves a model without recesses exactly as it was", async () => {
    const withEmpty = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    withEmpty.storeys[0]!.recesses = [];
    expect(await text(withEmpty)).toBe(await text(model));
    expect(await text(model)).not.toMatch(/\.RECESS\./);
  });
});

describe("elmstead external storey", () => {
  const elmsteadModel = BuildingModelSchema.parse(JSON.parse(JSON.stringify(elmstead)));

  it("writes the street storey, front-step stair and railings, with no slab on the street level, and round-trips", async () => {
    const ifc = await writeIfc(elmsteadModel, { fileName: "t.ifc" });
    const text = new TextDecoder().decode(ifc);
    expect(text).toMatch(/Street level/);
    // The street level is the building's ground level: the ground is the derived element, not a slab.
    expect(text).not.toMatch(/slab-external-ground/);
    expect(text.match(/IFCGEOGRAPHICELEMENT\(/g) ?? []).toHaveLength(1);
    expect(text.match(/IFCSURFACESTYLE\('terrain'/g) ?? []).toHaveLength(1);
    // The rear garden is grass; the rear patio is paving.
    expect(text.match(/IFCSURFACESTYLE\('grass'/g) ?? []).toHaveLength(1);
    expect(text).toMatch(/'Rear garden'[^\n]*'slab-rear-garden'/);
    expect(text).toMatch(/'Rear patio'[^\n]*'slab-basement-patio'/);
    expect(text.match(/IFCRAILING\(/g) ?? []).toHaveLength(16);
    expect(text).toMatch(/railing-front-left/);
    expect(text).toMatch(/railing-front-right/);
    expect(text).toMatch(/railing-front-facade-right/);
    expect(text).toMatch(/railing-front-corner/);
    expect(text).toMatch(/railing-main-stair-lower/);
    expect(text).toMatch(/railing-main-stair-upper/);
    expect(text).toMatch(/railing-attic-stair-lower/);
    expect(text).toMatch(/railing-attic-stair-upper/);
    expect(text).toMatch(/railing-basement-stair/);
    expect(text).toMatch(/railing-rear-hall-landing/);
    // The main, attic, basement-stair and rear-hall landing runs are free-standing spindle
    // handrails: the sloped flight runs are HANDRAIL, the level landing runs GUARDRAIL.
    expect(text.match(/\.HANDRAIL\./g) ?? []).toHaveLength(9);
    expect(text.match(/\.GUARDRAIL\./g) ?? []).toHaveLength(7);
    expect(text).toMatch(/stair-basement-external/);
    expect(text).toMatch(/stair-flight-basement-external/);
    expect(text).toMatch(/stair-landing-basement-external/);
    expect(await roundTripChecks(elmsteadModel, ifc)).toEqual([]);
  });

  it("writes the attic, extension and bay roofs as IfcRoof over IfcSlab ROOF planes, and round-trips their volumes", async () => {
    const ifc = await writeIfc(elmsteadModel, { fileName: "t.ifc" });
    const text = new TextDecoder().decode(ifc);
    // The attic's gable (2 planes), the extension's lean-to (1), the bay's hipped roof (3), the large
    // garden shed's gable (2) and the small shed's flat roof (1), plus the two attic dormers' roofs,
    // each an IfcSlab ROOF in its dormer rather than an IfcRoof.
    expect(text.match(/IFCROOF\(/g) ?? []).toHaveLength(5);
    expect(text.match(/\.ROOF\.\);/g) ?? []).toHaveLength(11);
    expect(text).toMatch(/IFCROOF\('[^']+',\$,'Extension roof',\$,\$,#\d+,\$,'roof-extension',\.SHED_ROOF\.\)/);
    const geom = await ifcGeometry(ifc);
    const attic = elmsteadModel.storeys.find((s) => s.id === "storey-attic")!;
    for (const p of attic.roofs![0]!.planes) {
      expect(geom.get(p.id)?.ifcType, p.id).toBe("IfcSlab");
      // Less each dormer's and roof window's opening, a box square to the slope.
      const dormerCut = (attic.dormers ?? [])
        .filter((d) => d.roofPlaneId === p.id)
        .reduce((sum, d) => sum + d.width * d.depth * p.thickness, 0);
      const windowCut = attic.openings
        .flatMap((o) => (o.kind === "roofWindow" && o.roofPlaneId === p.id ? [o] : []))
        .reduce((sum, w) => sum + w.width * w.height * p.thickness, 0);
      const cut = dormerCut + windowCut;
      expect(cut, p.id).toBeGreaterThan(0);
      expect(geom.get(p.id)!.volume / 1e9, p.id).toBeCloseTo((planeVolume(p) - cut) / 1e9, 6);
    }
    expect(await roundTripChecks(elmsteadModel, ifc)).toEqual([]);
  });
});
