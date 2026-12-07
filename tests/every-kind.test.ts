/**
 * The one-of-every-kind fixture covers every kind, and every kind reaches every stage: the IFC, the
 * round trip's expected volumes and the plan.
 */
import { describe, expect, it } from "vitest";
import everyKind from "./fixtures/every-kind.js";
import { checkModel } from "../src/backend/checks/model.js";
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
  furnishing: true,
  roof: true,
  "roof plane": true,
  dormer: true,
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
