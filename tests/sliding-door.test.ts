/**
 * Sliding doors (elm-86): a door may say `sliding: true` — leaves in tracks on the plan with no
 * swing arc, SLIDING in the IFC. Without the flag every door draws and writes exactly as before.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import { mm } from "../src/backend/model/index.js";
import { BuildingModelSchema, DoorSchema, type BuildingModel } from "../src/shared/schema/schema.js";

const doorBase = {
  kind: "door" as const,
  id: "door-test",
  wallId: "wall-test",
  offsetAlongWall: mm(0),
  width: mm(2800),
  height: mm(2100),
  sillHeight: mm(0),
};

/** The cottage with its first door sliding (and optionally a four-leaf glazed design). */
function sliding(glazed: boolean): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
  d.sliding = true;
  if (glazed) {
    d.componentId = "door-type-slider";
    m.components!.doors.push({
      id: "door-type-slider",
      name: "Slider",
      frame: { width: mm(60) },
      glazing: { columns: [1, 1, 1, 1], rows: [1, 1], barWidth: mm(40), solidHeight: mm(450) },
    });
  }
  return m;
}

const doorGroup = (svg: string, id: string) =>
  svg.match(new RegExp(`<g class="door" data-id="${id}"[^>]*>[\\s\\S]*?</g>`))?.[0] ?? "";

describe("sliding doors", () => {
  it("validate: sliding alone passes, with a swing or a doorway it fails", () => {
    expect(DoorSchema.parse({ ...doorBase, sliding: true })).toMatchObject({ sliding: true });
    expect(() => DoorSchema.parse({ ...doorBase, sliding: true, swing: { hinge: "start", side: "left" } })).toThrow();
    expect(() => DoorSchema.parse({ ...doorBase, sliding: true, doorway: true })).toThrow();
  });

  it("draw leaves in tracks with no arc, and a swinging door's symbol is unchanged", () => {
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    const svg = renderPlan(m, m.storeys[0]!, { ids: false });
    const g = doorGroup(svg, d.id);
    expect(g).toContain('data-sliding="true"');
    expect(g.match(/<line /g)).toHaveLength(12); // four leaves, a tick at each end
    expect(g).not.toContain("<polyline"); // no swing arc
    delete d.sliding;
    const swung = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    expect(swung).toContain("<polyline"); // the arc is back
    expect(swung.match(/<line /g)).toHaveLength(1); // the open leaf
  });

  it("carries the leaves in the wall-top gap, so the top view is not a bare hole", () => {
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    const tops = renderWallTops(m.storeys[0]!, m.components);
    const g = doorGroup(tops.svg, d.id);
    expect(g).toContain('data-sliding="true"');
    expect(g.match(/<line /g)).toHaveLength(12);
    delete d.sliding;
    expect(doorGroup(renderWallTops(m.storeys[0]!, m.components).svg, d.id)).toBe(""); // a swinging door: gap only
  });

  it("write the sliding operation on the door and on a wholly sliding component's type", async () => {
    const m = sliding(true);
    const text = new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
    expect(text).toContain(".DOUBLE_DOOR_SLIDING."); // four leaves
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    d.sliding = undefined;
    const swung = new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
    expect(swung).not.toContain("SLIDING");
    expect(swung).toContain("SINGLE_SWING_LEFT");
  });
});
