/**
 * The id walk: where idNodes places each element (its storey, its host), furnishings in it, and the
 * element-kind table it is driven by.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import cottage from "../models/examples/example-cottage/index.js";
import everyKind from "./fixtures/every-kind.js";
import twoStorey from "./fixtures/two-storey/index.js";
import {
  COMPONENT_COLLECTIONS,
  COMPONENT_KINDS,
  idNodes,
  STOREY_COLLECTIONS,
  STOREY_KINDS,
  type IdPlace,
} from "../src/shared/schema/ids.js";
import {
  BuildingModelSchema,
  ComponentsSchema,
  StoreySchema,
  type BuildingModel,
} from "../src/shared/schema/schema.js";

const model = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));

/** The keys of a zod object whose values are arrays, optional or not. */
const arrayKeys = (shape: Record<string, z.ZodType>): string[] =>
  Object.entries(shape)
    .filter(([, t]) => (t instanceof z.ZodOptional ? t.unwrap() : t) instanceof z.ZodArray)
    .map(([k]) => k)
    .sort();

describe("idNodes places", () => {
  it("names every collection of id-bearing elements the schema has", () => {
    // A new array on a storey or in components must be walked, or revise and the checks miss it.
    expect([...STOREY_COLLECTIONS].sort()).toEqual(arrayKeys(StoreySchema.shape));
    expect([...COMPONENT_COLLECTIONS].sort()).toEqual(arrayKeys(ComponentsSchema.shape));
  });

  it("gives each element and component the place it can be edited at", () => {
    const m = model(cottage);
    const door = idNodes(m).find((n) => n.element.id === "door-living")!;
    expect(door).toMatchObject({
      kind: "door",
      storey: "storey-ground",
      place: { storey: "storey-ground", collection: "openings" },
    });
    if (!("place" in door) || !("storey" in door.place)) throw new Error("door has no storey place");
    expect(m.storeys[0]!.openings[door.place.index]!.id).toBe("door-living");
    const component = idNodes(m).find((n) => n.kind === "window component")!;
    expect(component).toMatchObject({ place: { collection: "windows" } });
  });

  it("gives every editable kind a place, and storeys, stair segments, roof planes and the project none", () => {
    const nodes = idNodes(model(everyKind));
    const placed = new Set(nodes.filter((n) => "place" in n).map((n) => n.kind));
    const unplaced = new Set(nodes.filter((n) => !("place" in n)).map((n) => n.kind));
    expect([...placed].sort()).toEqual([
      "beam",
      "canopy",
      "chimney",
      "door",
      "door component",
      "dormer",
      "downpipe",
      "furnishing",
      "gutter",
      "railing",
      "recess",
      "roof",
      "roof window",
      "room",
      "slab",
      "stair",
      "surround",
      "tree",
      "truss",
      "wall",
      "window",
      "window component",
    ]);
    expect([...unplaced].sort()).toEqual([
      "building",
      "context model",
      "project",
      "roof plane",
      "site",
      "stair flight",
      "stair landing",
      "stair winder",
      "storey",
    ]);
  });

  it("walks a roof's planes directly after it, with its storey and no place of their own", () => {
    const m = model(twoStorey);
    const plane = (id: string, x: number) => ({
      id,
      outline: [
        { x, y: 0 },
        { x: x + 1000, y: 0 },
        { x: x + 1000, y: 1000 },
        { x, y: 1000 },
      ],
      eaves: { start: { x, y: 1000 }, end: { x, y: 0 } },
      eavesHeight: 0,
      pitch: 30,
      thickness: 200,
    });
    const first = m.storeys[1]!;
    first.roofs = BuildingModelSchema.shape.storeys.element.shape.roofs.parse([
      { id: "roof-main", planes: [plane("roof-plane-front", 0), plane("roof-plane-rear", 1000)] },
    ]);
    const walked = idNodes(m)
      .filter((n) => n.kind === "roof" || n.kind === "roof plane")
      .map((n) => [n.kind, n.element.id, "storey" in n ? n.storey : "-", "place" in n ? "placed" : "-"].join(" | "));
    expect(walked).toEqual([
      "roof | roof-main | storey-first | placed",
      "roof plane | roof-plane-front | storey-first | -",
      "roof plane | roof-plane-rear | storey-first | -",
    ]);
    const ids = idNodes(m).map((n) => n.element.id);
    expect(ids.indexOf("roof-plane-front")).toBe(ids.indexOf("roof-main") + 1);
  });

  it("walks a chimney as one element, with its storey and a place", () => {
    const m = model(twoStorey);
    const first = m.storeys[1]!;
    first.chimneys = BuildingModelSchema.shape.storeys.element.shape.chimneys.parse([
      {
        id: "chimney-end",
        start: { x: 0, y: 0 },
        end: { x: 1200, y: 0 },
        thickness: 600,
        bottom: -200,
        top: 5200,
        justification: "left",
      },
    ]);
    const node = idNodes(m).find((n) => n.kind === "chimney")!;
    expect(node).toMatchObject({
      kind: "chimney",
      storey: "storey-first",
      place: { storey: "storey-first", collection: "chimneys", index: 0 },
    });
    expect(node.element).toMatchObject({ id: "chimney-end" });
  });

  it("walks a roof window as an opening, with the roof window kind and a place", () => {
    const m = model(twoStorey);
    const first = m.storeys[1]!;
    first.openings.push(
      BuildingModelSchema.shape.storeys.element.shape.openings.element.parse({
        kind: "roofWindow",
        id: "roof-window-a",
        roofPlaneId: "roof-plane-front",
        offsetAlongEaves: 100,
        offsetUpSlope: 100,
        width: 500,
        height: 500,
      }),
    );
    const node = idNodes(m).find((n) => n.element.id === "roof-window-a")!;
    expect([node.kind, "storey" in node ? node.storey : "-", "place" in node]).toEqual([
      "roof window",
      "storey-first",
      true,
    ]);
  });
  it("walks a dormer as one element, with a place, and no derived parts", () => {
    const m = model(twoStorey);
    const first = m.storeys[1]!;
    first.dormers = BuildingModelSchema.shape.storeys.element.shape.dormers.parse([
      {
        id: "dormer-a",
        roofPlaneId: "roof-plane-front",
        offsetAlongEaves: 1000,
        offsetUpSlope: 500,
        width: 1500,
        depth: 1600,
        frontHeight: 1200,
        wallThickness: 100,
        roofThickness: 150,
        roof: { kind: "shed", pitch: 15 },
        window: { width: 900, height: 1000, sillHeight: 300 },
      },
    ]);
    const node = idNodes(m).find((n) => n.element.id === "dormer-a")!;
    expect([node.kind, "storey" in node ? node.storey : "-", "place" in node]).toEqual([
      "dormer",
      "storey-first",
      true,
    ]);
    if (!("place" in node) || !("storey" in node.place)) throw new Error("dormer has no storey place");
    expect(node.place.collection).toBe("dormers");
    expect(idNodes(m).some((n) => n.element.id === "dormer-a#front")).toBe(false);
  });
});

describe("furnishings in the id walk", () => {
  const furnished = () => {
    const m = model(cottage);
    m.storeys[0]!.furnishings = [
      { id: "sofa-a", kind: "sofa", at: { x: 1000, y: 1000 } },
      { id: "bath-a", kind: "bath", at: { x: 2000, y: 2000 } },
    ] as BuildingModel["storeys"][number]["furnishings"];
    return m;
  };

  it("yields each furnishing after the storey's railings, with its place", () => {
    const nodes = idNodes(furnished()).filter((n) => n.kind === "furnishing");
    expect(nodes.map((n) => n.element.id)).toEqual(["sofa-a", "bath-a"]);
    expect(nodes[1]).toMatchObject({
      storey: "storey-ground",
      place: { storey: "storey-ground", collection: "furnishings", index: 1 },
    });
    const all = idNodes(furnished());
    const lastOfStorey = all.findLastIndex(
      (n) => "storey" in n && n.storey === "storey-ground" && n.kind !== "furnishing" && n.kind !== "tree",
    );
    expect(all.findIndex((n) => n.kind === "furnishing")).toBeGreaterThan(lastOfStorey);
  });
});

describe("element-kind table", () => {
  it("covers every storey and component array in the schema", () => {
    // The `satisfies` in kinds.ts catches this at typecheck; this is its runtime mirror.
    expect(Object.keys(STOREY_KINDS).sort()).toEqual(arrayKeys(StoreySchema.shape));
    expect(Object.keys(COMPONENT_KINDS).sort()).toEqual(arrayKeys(ComponentsSchema.shape));
    expect([...STOREY_COLLECTIONS]).toEqual(Object.keys(STOREY_KINDS));
    expect([...COMPONENT_COLLECTIONS]).toEqual(Object.keys(COMPONENT_KINDS));
  });

  it("walks the two-storey fixture in model order", () => {
    const place = (p: IdPlace): string =>
      "storey" in p ? `${p.collection}[${p.index}]@${p.storey}` : `${p.collection}[${p.index}]`;
    const walked = idNodes(model(twoStorey)).map((n) =>
      [n.kind, n.element.id, "storey" in n ? n.storey : "-", "place" in n ? place(n.place) : "-"].join(" | "),
    );
    expect(walked).toEqual([
      "project | project-example-two-storey | - | -",
      "site | site-example | - | -",
      "building | building-example | - | -",
      "storey | storey-ground | storey-ground | -",
      "wall | wall-south | storey-ground | walls[0]@storey-ground",
      "wall | wall-east | storey-ground | walls[1]@storey-ground",
      "wall | wall-north | storey-ground | walls[2]@storey-ground",
      "wall | wall-west | storey-ground | walls[3]@storey-ground",
      "slab | slab-ground | storey-ground | slabs[0]@storey-ground",
      "room | room-hall | storey-ground | rooms[0]@storey-ground",
      "stair | stair-main | storey-ground | stairs[0]@storey-ground",
      "stair flight | stair-flight-lower | storey-ground | -",
      "stair landing | stair-landing-half | storey-ground | -",
      "stair flight | stair-flight-upper | storey-ground | -",
      "storey | storey-first | storey-first | -",
      "wall | wall-first-south | storey-first | walls[0]@storey-first",
      "wall | wall-first-east | storey-first | walls[1]@storey-first",
      "wall | wall-first-north | storey-first | walls[2]@storey-first",
      "wall | wall-first-west | storey-first | walls[3]@storey-first",
      "slab | slab-first | storey-first | slabs[0]@storey-first",
      "room | room-first | storey-first | rooms[0]@storey-first",
    ]);
  });
});
