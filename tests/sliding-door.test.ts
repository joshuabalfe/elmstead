/**
 * Sliding doors (elm-86): a door may say `sliding: true` — leaves in tracks on the plan with no
 * swing arc, a sliding IFC operation. Without the flag every door draws and writes exactly as before.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { checkComponents } from "../src/backend/checks/components.js";
import { doorDivision } from "../src/shared/geometry/door.js";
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

  it("keeps the end ticks inside a thin wall (review)", () => {
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    const w = m.storeys[0]!.walls.find((x) => x.id === d.wallId)!;
    w.thickness = mm(90); // outermost tracks 18 mm from each face: a full 20 mm tick would overshoot
    const g = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    const lengths = [...g.matchAll(/<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)"/g)].map((m2) =>
      Math.hypot(Number(m2[3]) - Number(m2[1]), Number(m2[4]) - Number(m2[2])),
    );
    const ticks = lengths.filter((l) => l < 10); // the leaf lines are ~90 px at 1 px = 10 mm
    expect(ticks).toHaveLength(8);
    // The two outer tracks sit 18 mm from a face, so their four ticks clamp to 36 mm; the middle
    // tracks keep the full 40 mm. Unclamped, none would be under 39 mm.
    const clamped = ticks.filter((l) => l < 3.9);
    expect(clamped).toHaveLength(4);
    for (const t of clamped) expect(t).toBeGreaterThan(3.4);
    for (const t of ticks) expect(t).toBeLessThanOrEqual(4.1);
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

/** The patio design: four equal leaves, a 450 panel, one pane above (owner, 24 Dec 2026). */
const patioDesign = {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40), solidHeight: mm(450) },
};

describe("a sliding door's leaves are real leaves (owner, 24 Dec 2026)", () => {
  it("gives each column its own stiles, head rail, panel and glass, abutting stile to stile", () => {
    const div = doorDivision({ ...doorBase, sliding: true }, patioDesign);
    expect(div.glazing).toHaveLength(4); // one pane per leaf, no horizontal bar
    expect(div.members).toHaveLength(16); // per leaf: two stiles, a head rail, the panel
    div.glazing.forEach((p, i) => {
      expect(p).toEqual({ x: mm(160 + 670 * i), z: mm(450), w: mm(470), h: mm(1490) });
    });
    const panels = div.members.filter((m) => m.h === mm(450));
    expect(panels).toHaveLength(4);
    panels.forEach((p, i) => expect(p).toEqual({ x: mm(160 + 670 * i), z: mm(0), w: mm(470), h: mm(450) }));
    // Adjacent leaves meet stile to stile: 200 mm of frame between neighbouring panes.
    expect(div.glazing[1]!.x - (div.glazing[0]!.x + div.glazing[0]!.w)).toBe(mm(200));
    // The pieces still tile the leaf space (the IFC volume check sums their areas).
    const area = [...div.members, ...div.glazing].reduce((a, r) => a + r.w * r.h, 0);
    expect(area).toBe(2680 * 2040);
  });

  it("keeps rows working within each leaf", () => {
    const two = { ...patioDesign, glazing: { ...patioDesign.glazing, rows: [1, 1] } };
    const div = doorDivision({ ...doorBase, sliding: true }, two);
    expect(div.glazing).toHaveLength(8);
    for (const p of div.glazing) {
      expect(p.w).toBe(mm(470));
      expect(p.h).toBe(mm(725));
    }
    // A horizontal bar inside each leaf, none between leaves.
    const hBars = div.members.filter((m) => m.h === mm(40));
    expect(hBars).toHaveLength(4);
    for (const b of hBars) expect(b.w).toBe(mm(470));
  });

  it("leaves a non-sliding door's glazed leaf exactly as before", () => {
    const div = doorDivision(doorBase, patioDesign);
    expect(div.glazing).toHaveLength(4); // one leaf, four panes across
    for (const p of div.glazing) {
      expect(p.w).toBe(mm(590)); // (2480 − 3×40) / 4
      expect(p.h).toBe(mm(1490));
    }
    expect(div.members.find((m) => m.h === mm(450))).toEqual({ x: mm(160), z: mm(0), w: mm(2480), h: mm(450) });
  });

  it("stays plain when a leaf is too small for its stiles, and the check says so", () => {
    const narrow = { ...doorBase, width: mm(900), sliding: true };
    const div = doorDivision(narrow, patioDesign);
    expect(div.members).toHaveLength(0);
    expect(div.glazing).toHaveLength(0);
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    d.width = mm(900);
    const issues = checkComponents(m).filter((i) => i.id === d.id);
    expect(issues.some((i) => i.level === "ERROR" && i.message.includes("narrowest leaf"))).toBe(true);
  });

  it("reports the narrowest leaf in whole mm and agrees with the geometry (review)", () => {
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    const comp = m.components!.doors.find((c) => c.id === "door-type-slider")!;
    // Unequal ratios: 580 / 3 is not whole mm, but the message rounds like every other check's.
    d.width = mm(700);
    comp.glazing = { columns: [1, 2], rows: [1], barWidth: mm(40), solidHeight: mm(450) };
    const msg = checkComponents(m).find((i) => i.id === d.id && i.level === "ERROR")!.message;
    expect(msg).toContain("193 mm");
    expect(msg).not.toContain(".3333");
    // Fractional ratios exactly at the no-glass boundary: the check and the division share the
    // snapped leaf spans, so they cannot sit on opposite sides of the plain fallback.
    d.width = mm(1000);
    comp.frame = undefined;
    comp.glazing = { columns: [4 / 3, 4 / 3, 4 / 3, 1], rows: [1], barWidth: mm(40), solidHeight: mm(450) };
    const errors = checkComponents(m).filter((i) => i.id === d.id && i.level === "ERROR");
    const div = doorDivision({ width: mm(1000), height: mm(2100), sliding: true }, comp);
    expect(errors.length > 0).toBe(div.glazing.length === 0);
  });
});
