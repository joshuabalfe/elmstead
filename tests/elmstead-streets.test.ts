/**
 * Elmstead's street names: the three declared streets, the plan labels on every storey, and IFC
 * output left untouched by the streets.
 */
import { describe, expect, it } from "vitest";
import elmsteadSource from "../models/elmstead/index.js";
import { checkStreets } from "../src/backend/checks/model.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const model = BuildingModelSchema.parse(JSON.parse(JSON.stringify(elmsteadSource)));

describe("Elmstead's streets", () => {
  it("declares Picton Road, Culver Park and Trafalgar Road with their carriageway runs and widths", () => {
    expect(model.streets).toEqual([
      {
        id: "street-picton-road",
        name: "Picton Road",
        from: { x: -5700, y: 0 },
        to: { x: -5700, y: 45550 },
        width: 7000,
      },
      {
        id: "street-culver-park",
        name: "Culver Park",
        from: { x: 57000, y: 0 },
        to: { x: 57000, y: 38125 },
        width: 5000,
      },
      {
        id: "street-trafalgar-road",
        name: "Trafalgar Road",
        from: { x: -15975, y: -3750 },
        to: { x: 69025, y: -543 },
        bend: { x: 9025, y: -3750 },
        width: 5900,
      },
    ]);
    expect(checkStreets(model)).toEqual([]);
  });

  it("draws Picton Road and Trafalgar Road on every storey plan, never Culver Park", () => {
    for (const storey of model.storeys) {
      const svg = renderPlan(model, storey, { ids: false });
      expect(svg, storey.id).toContain('data-id="street-picton-road"');
      expect(svg, storey.id).toContain('data-id="street-trafalgar-road"');
      expect(svg, storey.id).not.toContain('data-id="street-culver-park"');
    }
  });

  it("leaves the IFC bytes unchanged", async () => {
    const without = { ...model };
    delete without.streets;
    const [withStreets, plain] = await Promise.all([
      writeIfc(model, { fileName: "elmstead.ifc" }),
      writeIfc(without, { fileName: "elmstead.ifc" }),
    ]);
    expect(Buffer.compare(Buffer.from(withStreets), Buffer.from(plain))).toBe(0);
  }, 120_000);
});
