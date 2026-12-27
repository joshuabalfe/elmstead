/**
 * The one-of-every-kind fixture covers every kind, and every kind reaches every stage: the IFC, the
 * round trip's expected volumes and the plan.
 */
import { describe, expect, it } from "vitest";
import everyKind from "./fixtures/every-kind.js";
import { checkModel } from "../src/backend/checks/model.js";
import { expectedVolumes, hasIfcBody, ifcGeometry } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { COMPONENT_COLLECTIONS, idNodes, STOREY_COLLECTIONS, type IdNode } from "../src/shared/schema/ids.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";

const model = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(everyKind)));

/** Every node kind. The `Record` makes a kind added to IdNode a type error here until it is listed. */
const EVERY_KIND = {
  project: true,
  site: true,
  building: true,
  storey: true,
  wall: true,
  door: true,
  window: true,
  "roof window": true,
  recess: true,
  slab: true,
  room: true,
  stair: true,
  "stair flight": true,
  "stair landing": true,
  "stair winder": true,
  railing: true,
  beam: true,
  truss: true,
  gutter: true,
  downpipe: true,
  chimney: true,
  canopy: true,
  surround: true,
  furnishing: true,
  tree: true,
  roof: true,
  "roof plane": true,
  dormer: true,
  "context model": true,
  "door component": true,
  "window component": true,
} satisfies Record<IdNode["kind"], true>;

describe("the every-kind fixture", () => {
  it("yields every node kind", () => {
    const kinds = new Set(idNodes(model()).map((n) => n.kind));
    expect([...kinds].sort()).toEqual(Object.keys(EVERY_KIND).sort());
  });

  it("has an element in every storey and component collection", () => {
    const m = model();
    for (const collection of STOREY_COLLECTIONS)
      expect(
        m.storeys.some((s) => (s[collection] ?? []).length > 0),
        collection,
      ).toBe(true);
    for (const collection of COMPONENT_COLLECTIONS)
      expect((m.components?.[collection] ?? []).length, collection).toBeGreaterThan(0);
  });

  it("has a doorway, which has no leaf, beside a door", () => {
    const doors = model()
      .storeys.flatMap((s) => s.openings)
      .filter((o) => o.kind === "door");
    expect(doors.some((d) => d.doorway)).toBe(true);
    expect(doors.some((d) => !d.doorway)).toBe(true);
  });

  it("passes the model checks", () => {
    expect(checkModel(model())).toEqual([]);
  });
});

/**
 * Whether the plan draws each kind, as an element with its id as a `data-id`, or why not. The
 * `Record` makes a new kind a type error here until it is decided.
 */
const PLAN_DRAWS = {
  project: "not drawn: not on a storey",
  site: "not drawn: not on a storey",
  building: "not drawn: not on a storey",
  storey: "not drawn: the sheet is the storey",
  wall: "drawn",
  door: "drawn",
  window: "drawn",
  "roof window": "not drawn: the plan is cut below the roof",
  recess: "drawn",
  slab: "drawn",
  room: "drawn",
  stair: "drawn",
  "stair flight": "drawn",
  "stair landing": "drawn",
  "stair winder": "drawn",
  railing: "drawn",
  beam: "drawn",
  truss: "drawn",
  gutter: "drawn",
  downpipe: "drawn",
  chimney: "drawn",
  canopy: "drawn",
  surround: "drawn",
  furnishing: "drawn",
  tree: "not drawn: proof of concept; trees have no plan symbol yet",
  roof: "not drawn: the plan is cut below the roof",
  "roof plane": "not drawn: the plan is cut below the roof",
  dormer: "drawn",
  "context model": "not drawn: not on a storey (the CLI draws it when it supplies the loaded models)",
  "door component": "not drawn: not on a storey",
  "window component": "not drawn: not on a storey",
} satisfies Record<IdNode["kind"], "drawn" | `not drawn: ${string}`>;

describe("every kind reaches every stage", () => {
  const m = model();
  const nodes = idNodes(m);
  const bodies = nodes.filter(hasIfcBody);

  it("has bodies of most kinds to check", () => {
    // A guard on the table: kinds with a body are most of the model, not none.
    expect(new Set(bodies.map((n) => n.kind)).size).toBeGreaterThan(15);
  });

  it("writes every element with a body to the IFC with geometry under its id", async () => {
    const geometry = await ifcGeometry(await writeIfc(m, { fileName: "every-kind.ifc" }));
    for (const n of bodies) {
      const g = geometry.get(n.element.id);
      expect(g, `${n.kind} ${n.element.id}`).toBeDefined();
      expect(g!.triangles, n.element.id).toBeGreaterThan(0);
      expect(g!.volume, n.element.id).toBeGreaterThan(0);
    }
  });

  it("expects a volume for exactly the elements with a body", () => {
    const expected = expectedVolumes(m).map((e) => e.id);
    expect(new Set(expected).size).toBe(expected.length);
    expect([...expected].sort()).toEqual(bodies.map((n) => n.element.id).sort());
  });

  it("draws every element of a kind the plan draws, on its storey's plan", () => {
    for (const storey of m.storeys) {
      const svg = renderPlan(m, storey, { ids: false });
      const drawn = new Set([...svg.matchAll(/data-id="([^"]+)"/g)].map((match) => match[1]));
      const onStorey = nodes.filter((n) => "storey" in n && n.storey === storey.id);
      for (const n of onStorey)
        expect(drawn.has(n.element.id), `${n.kind} ${n.element.id}`).toBe(PLAN_DRAWS[n.kind] === "drawn");
    }
  });
});
