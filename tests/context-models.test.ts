/**
 * Context models (openspec change elm-79-add-context-models): a reference to another model, where it
 * stands, the ground's hole for it, and resolving it by name.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { findModel, modelFolders, referencedModels } from "../src/backend/cli/context.js";
import { checkContextGroups, checkModel } from "../src/backend/checks/model.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { contextModel, deg, mm, pt, remove, revise, RevisionError } from "../src/backend/model/index.js";
import { contextToneIndex, GREY, TONES } from "../src/frontend/scene/context-tones.js";
import {
  GROUND_INFILL_ELEMENT_ID,
  groundInfill,
  groundInfillPieces,
  groundSurface,
} from "../src/shared/geometry/ground.js";
import { contextGroupId, placedGround, placePoint } from "../src/shared/geometry/placement.js";
import { pointInPolygon } from "../src/shared/geometry/polygon.js";
import { v } from "../src/shared/geometry/vec.js";
import { BuildingModelSchema, idNodes, type BuildingModel } from "../src/shared/schema/index.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const host = (): BuildingModel => {
  const m = parse(cottage);
  m.context = [contextModel("context-neighbour", "Neighbour", "02-Sevenoaks", { at: pt(mm(0), mm(8425)) })];
  return m;
};

describe("the context model reference", () => {
  it("is optional, takes a name, a placement and a rotation, and refuses unknown fields", () => {
    expect(BuildingModelSchema.safeParse(JSON.parse(JSON.stringify(host()))).success).toBe(true);
    expect(BuildingModelSchema.safeParse(JSON.parse(JSON.stringify(cottage))).success).toBe(true);
    const extra = JSON.parse(JSON.stringify(host()));
    extra.context[0].walls = [];
    expect(BuildingModelSchema.safeParse(extra).success).toBe(false);
  });

  it("is built with a rotation of 0 and no elevation unless given", () => {
    const [reference] = host().context!;
    expect(reference).toMatchObject({ model: "02-Sevenoaks", rotation: 0, at: { x: 0, y: 8425 } });
    expect(reference).not.toHaveProperty("elevation");
  });

  it("is walked after the components with no storey and no place, and its id must be unique", () => {
    const nodes = idNodes(host());
    const last = nodes[nodes.length - 1]!;
    expect(last).toMatchObject({ kind: "context model" });
    expect("storey" in last).toBe(false);
    expect("place" in last).toBe(false);
    const clash = host();
    clash.context![0]!.id = clash.storeys[0]!.walls[0]!.id;
    expect(checkModel(clash).some((i) => i.message.includes("context model"))).toBe(true);
  });

  it("cannot be edited by a revision, which says so", () => {
    expect(() => revise(host(), [remove("context-neighbour")])).toThrow(RevisionError);
    expect(() => revise(host(), [remove("context-neighbour")])).toThrow("context is not edited by revisions");
    expect(revise(host(), []).context).toEqual(host().context);
  });
});

describe("context groups", () => {
  it("are an optional name on a reference, which must have a letter or a digit", () => {
    const grouped = host();
    grouped.context![0]!.group = "Picton Road";
    expect(BuildingModelSchema.safeParse(JSON.parse(JSON.stringify(grouped))).success).toBe(true);
    for (const bad of ["", "  ", "---"]) {
      const m = JSON.parse(JSON.stringify(host()));
      m.context[0].group = bad;
      expect(BuildingModelSchema.safeParse(m).success, JSON.stringify(bad)).toBe(false);
    }
  });

  it("are written to the JSON Schema with a pattern that reads the same without the unicode flag, so any validator can use it", () => {
    const schema = JSON.parse(readFileSync("schema/building.schema.json", "utf8"));
    const pattern: string = schema.$defs.ContextModel.properties.group.pattern;
    // `\p{L}` is a unicode property escape: without the `u` flag a regex engine reads it as the letter p, so it must not be in the pattern.
    expect(pattern).not.toContain("\\p");
    const plain = new RegExp(pattern);
    expect(plain.test("Culver Park")).toBe(true);
    expect(plain.test("Picton Road")).toBe(true);
    expect(plain.test("")).toBe(false);
    expect(plain.test("   ")).toBe(false);
  });

  it("are set by contextModel, and left out of the JSON when not given", () => {
    const placed = { at: pt(mm(0), mm(8425)) };
    expect(contextModel("c", "C", "02-Sevenoaks", { ...placed, group: "Picton Road" })).toMatchObject({
      group: "Picton Road",
    });
    expect(contextModel("c", "C", "02-Sevenoaks", placed)).not.toHaveProperty("group");
    expect(JSON.stringify(host())).toBe(JSON.stringify(parse(host())));
    expect(JSON.stringify(host())).not.toContain("group");
  });

  it("have an identifier: the name in lower case, each run of other characters one dash, none at the ends", () => {
    expect(contextGroupId("Culver Park")).toBe("culver-park");
    expect(contextGroupId("  Picton Road (front)! ")).toBe("picton-road-front");
    expect(contextGroupId("Trafalgar  Road")).toBe("trafalgar-road");
  });

  it("put a reference with no group in Other, the same group as one named Other", () => {
    expect(contextGroupId(undefined)).toBe("other");
    expect(contextGroupId("Other")).toBe("other");
  });
});

describe("the context group check", () => {
  /** The host with a second reference, each in the group given (none when undefined). */
  const grouped = (first: string | undefined, second: string | undefined): BuildingModel => {
    const m = host();
    const at = { at: pt(mm(0), mm(16850)) };
    m.context![0] = { ...m.context![0]!, ...(first === undefined ? {} : { group: first }) };
    m.context!.push(
      contextModel("context-neighbour-3", "Neighbour 3", "03-Sutherlands", {
        ...at,
        ...(second === undefined ? {} : { group: second }),
      }),
    );
    return m;
  };

  it("accepts two references in one group, and the same name twice", () => {
    expect(checkContextGroups(grouped("Culver Park", "Culver Park"))).toEqual([]);
    expect(checkContextGroups(grouped(undefined, undefined))).toEqual([]);
    expect(checkContextGroups(grouped(undefined, "Other"))).toEqual([]);
    expect(checkModel(grouped("Picton Road", "Culver Park"))).toEqual([]);
  });

  it("reports two different names with one identifier, against the later reference and naming both", () => {
    const issues = checkContextGroups(grouped("Culver Park", "culver-park"));
    expect(issues).toEqual([
      {
        level: "ERROR",
        id: "context-neighbour-3",
        message: 'group "culver-park" has the same identifier, culver-park, as group "Culver Park"',
      },
    ]);
    expect(checkModel(grouped("Culver Park", "culver-park"))).toEqual(issues);
  });

  it("counts a reference with no group as the group Other", () => {
    const [issue] = checkContextGroups(grouped(undefined, "other"));
    expect(issue).toMatchObject({ level: "ERROR", id: "context-neighbour-3" });
    expect(issue!.message).toContain('"Other"');
    expect(issue!.message).toContain('"other"');
  });
});

describe("placement", () => {
  it("offsets a point by `at`", () => {
    const p = placePoint({ at: { x: mm(0), y: mm(8425) }, rotation: deg(0) }, { x: 1000, y: 500 });
    expect([p.x, p.y]).toEqual([1000, 8925]);
  });

  it("turns a point counter-clockwise about the origin, so +x points along +y at 90°", () => {
    const p = placePoint({ at: { x: mm(0), y: mm(0) }, rotation: deg(90) }, { x: 1000, y: 0 });
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(1000, 6);
  });
});

describe("the ground and a context model", () => {
  const reference = host().context![0]!;
  const placed = placedGround(reference, parse(neighbour));

  it("places the neighbour's footprint and extent beside the host", () => {
    // The party chimney and return straddle the line, so they reach over Elmstead's side of it (the cap, 75 mm
    // proud of a stack 345 mm each way, furthest).
    expect(placed.extent!.minY).toBeGreaterThanOrEqual(8425 - 345 - 75 - 1);
    // The far wall, plus the parapet coping's 20 mm overhang past it.
    expect(placed.extent!.maxY).toBeCloseTo(8425 + 7425 + 20, 0);
  });

  it("covers the neighbour and has a hole where it stands", () => {
    const surface = groundSurface(host(), [placed])!;
    const plain = groundSurface(host())!;
    expect(surface.maxY).toBeGreaterThan(plain.maxY);
    // The neighbour's floor is in a hole, and the street in front of it is ground.
    const holes = surface.polygons
      .flatMap((polygon) => polygon.slice(1))
      .map((ring) => ring.map(([x, y]) => v(x!, y!)));
    const inHole = (x: number, y: number) => holes.some((ring) => pointInPolygon(v(x, y), ring));
    expect(inHole(4000, 8425 + 4000)).toBe(true);
    expect(inHole(-4000, 8425 + 4000)).toBe(false);
  });

  it("keeps what the holes cut out as an infill, which the viewer shows while Context is off", () => {
    const infill = groundInfill(host(), [placed]);
    const inInfill = (x: number, y: number) =>
      infill.some(([outline]) =>
        pointInPolygon(
          v(x, y),
          outline!.map(([px, py]) => v(px!, py!)),
        ),
      );
    // Where the neighbour stands is infill, and the street in front of it is not.
    expect(inInfill(4000, 8425 + 4000)).toBe(true);
    expect(inInfill(-4000, 8425 + 4000)).toBe(false);
    expect(groundInfill(host(), [])).toEqual([]);
  });

  it("leaves the ground as it was without context", () => {
    expect(groundSurface(host(), [])).toEqual(groundSurface(host()));
  });
});

describe("the ground infill for each group", () => {
  /** The host with the neighbour twice, one frontage apart and so not overlapping, in the groups given. */
  const grouped = (...groups: (string | undefined)[]): BuildingModel => {
    const m = host();
    m.context = groups.map((group, i) =>
      contextModel(`context-neighbour-${i}`, `Neighbour ${i}`, "02-Sevenoaks", {
        at: pt(mm(0), mm(8425 + i * 10000)),
        ...(group === undefined ? {} : { group }),
      }),
    );
    return m;
  };
  const placedAll = (m: BuildingModel) => m.context!.map((r) => placedGround(r, parse(neighbour)));
  const inside = (polygons: ReturnType<typeof groundInfill>, x: number, y: number) =>
    polygons.some(([outline]) =>
      pointInPolygon(
        v(x, y),
        outline!.map(([px, py]) => v(px!, py!)),
      ),
    );

  it("carries each reference's group identifier, Other when it has none", () => {
    expect(placedAll(grouped("Picton Road", undefined)).map((c) => c.group)).toEqual(["picton-road", "other"]);
  });

  it("is one piece with the plain id for a model with no groups, or one", () => {
    for (const m of [grouped(undefined, undefined), grouped("Culver Park", "Culver Park")]) {
      const pieces = groundInfillPieces(m, placedAll(m));
      expect(pieces.map((p) => p.id)).toEqual([GROUND_INFILL_ELEMENT_ID]);
      expect(pieces[0]!.polygons).toEqual(groundInfill(m, placedAll(m)));
    }
  });

  it("is one piece for each group otherwise, cut by that group's references alone", () => {
    const m = grouped("Picton Road", "Culver Park");
    const [first, second] = placedAll(m);
    const pieces = groundInfillPieces(m, [first!, second!]);
    expect(pieces.map((p) => p.id)).toEqual([
      `${GROUND_INFILL_ELEMENT_ID}:picton-road`,
      `${GROUND_INFILL_ELEMENT_ID}:culver-park`,
    ]);
    expect(pieces[0]!.polygons).toEqual(groundInfill(m, [first!]));
    expect(pieces[1]!.polygons).toEqual(groundInfill(m, [second!]));
    // Each stands where its own neighbour does, and not where the other's does.
    expect(inside(pieces[0]!.polygons, 4000, 8425 + 4000)).toBe(true);
    expect(inside(pieces[0]!.polygons, 4000, 18425 + 4000)).toBe(false);
    expect(inside(pieces[1]!.polygons, 4000, 18425 + 4000)).toBe(true);
    expect(inside(pieces[1]!.polygons, 4000, 8425 + 4000)).toBe(false);
  });

  it("joins the references of a group into one piece, in the order the groups first appear", () => {
    const m = grouped("Picton Road", "Culver Park", "Picton Road");
    const pieces = groundInfillPieces(m, placedAll(m));
    expect(pieces.map((p) => p.id)).toEqual([
      `${GROUND_INFILL_ELEMENT_ID}:picton-road`,
      `${GROUND_INFILL_ELEMENT_ID}:culver-park`,
    ]);
    expect(inside(pieces[0]!.polygons, 4000, 28425 + 4000)).toBe(true);
  });

  it("is nothing without context", () => {
    expect(groundInfillPieces(host(), [])).toEqual([]);
  });

  const infillTags = (ifc: Uint8Array) =>
    [...new TextDecoder().decode(ifc).matchAll(/'(ground-context-infill[^']*)'/g)].map((match) => match[1]);

  it("is written to the IFC as a piece for each group, with the plain one for a model with no groups", async () => {
    const two = grouped("Picton Road", "Culver Park");
    expect(infillTags(await writeIfc(two, { fileName: "g.ifc", context: placedAll(two) }))).toEqual([
      "ground-context-infill:picton-road",
      "ground-context-infill:culver-park",
    ]);
    const none = grouped(undefined, undefined);
    expect(infillTags(await writeIfc(none, { fileName: "g.ifc", context: placedAll(none) }))).toEqual([
      "ground-context-infill",
    ]);
  });
});

describe("finding a context model by name", () => {
  it("finds the one model with that output name", () => {
    expect(findModel({ id: "r", model: "02-Sevenoaks" })).toEqual({ path: "models/elmstead/context/02-Sevenoaks" });
    expect(modelFolders()).toContain("models/elmstead");
  });

  it("reports a name no model has, and a revision, which is not supported yet", () => {
    expect(findModel({ id: "r", model: "nobody-lives-here" })).toMatchObject({
      issue: { level: "ERROR", id: "r", message: "no model under models/ is named nobody-lives-here" },
    });
    expect(findModel({ id: "r", model: "sevenoaks@lightwell" })).toHaveProperty("issue");
  });

  it("lists a model's references with where each is", () => {
    expect(referencedModels(host())).toEqual([
      { id: "context-neighbour", name: "02-Sevenoaks", found: { path: "models/elmstead/context/02-Sevenoaks" } },
    ]);
  });
});

describe("the context greys", () => {
  it("numbers each grey as a class of its own, after the wall's, and no other colour", () => {
    expect(contextToneIndex(GREY)).toBe(1);
    expect(contextToneIndex(0x123456)).toBe(0);
    const classes = Object.values(TONES).map(contextToneIndex);
    expect(classes.every((c) => c >= 1)).toBe(true);
  });

  it("draws a floor slab in the wall's grey, so its edge on the facade is no class change", () => {
    expect(TONES.IFCSLAB).toBe(GREY);
  });

  it("keeps windows and doors darker than walls and roofs, and every grey pale", () => {
    const light = (hex: number) => ((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255);
    expect(light(TONES.IFCWINDOW!)).toBeLessThan(light(TONES.IFCROOF!));
    expect(light(TONES.IFCROOF!)).toBeLessThan(light(GREY));
    expect(Math.min(...Object.values(TONES).map(light))).toBeGreaterThan(3 * 0xb0);
  });
});
