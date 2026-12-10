/**
 * A cottage with a ground-material slab 1 m below the ground level, 1 m past its extent: the
 * fixture for a sunken area cut out of the ground, shared by the ground and sun test groups.
 */
import { mm, pt } from "../../src/backend/model/index.js";
import { buildingPlanExtent } from "../../src/shared/geometry/ground.js";
import { model, publish } from "./viewer-page.js";

export async function publishedSunken() {
  const cottage = await model("models/examples/example-cottage");
  const extent = buildingPlanExtent(cottage)!;
  const x0 = extent.maxX + 1000;
  const y0 = extent.minY + 1000;
  const m = structuredClone(cottage);
  m.storeys.push({
    id: "storey-sunken",
    name: "Sunken",
    elevation: mm(-1000),
    walls: [],
    openings: [],
    rooms: [],
    slabs: [
      {
        id: "slab-sunken",
        outline: [
          pt(mm(x0), mm(y0)),
          pt(mm(x0 + 2000), mm(y0)),
          pt(mm(x0 + 2000), mm(y0 + 2000)),
          pt(mm(x0), mm(y0 + 2000)),
        ],
        thickness: mm(100),
        elevationOffset: mm(0),
        material: "ground",
      },
    ],
  });
  await publish("test-ground-sunken", m);
  return {
    centre: [x0 + 1000, y0 + 1000] as [number, number],
    beside: [x0 - 500, y0 + 1000] as [number, number],
    /** The cottage's storeys, so the sunken one stays hidden and the hole is empty. */
    storeys: cottage.storeys.map((s) => s.id).join(","),
  };
}
