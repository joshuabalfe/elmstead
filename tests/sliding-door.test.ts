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
import { BuildingModelSchema, DoorGlazingSchema, DoorSchema, type BuildingModel } from "../src/shared/schema/schema.js";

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

  it("carry the PVC colour on a sliding door's framing when its design says pvc", async () => {
    const m = sliding(true);
    const comp = m.components!.doors.find((c) => c.id === "door-type-slider")!;
    comp.material = "pvc";
    const pvc = new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
    expect(pvc).toMatch(/IFCSURFACESTYLE\('doorPvc'/);
    comp.material = undefined;
    const wood = new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
    expect(wood).not.toMatch(/IFCSURFACESTYLE\('doorPvc'/);
  });
});

/** The patio design as first built (owner, 24 Dec 2026): four leaves, a 450 panel, one pane above. */
const plainDesign = {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40), solidHeight: mm(450) },
};
/** The patio design now (owner, 26 Dec 2026): a bar each way inside every leaf, four panes each,
 * and a 50 mm framework (stileWidth asked, railWidth chosen: head rail too). */
const patioDesign = {
  frame: { width: mm(60) },
  glazing: {
    columns: [1, 1, 1, 1],
    rows: [1, 1],
    rowColumns: [
      [1, 1],
      [1, 1],
    ],
    barWidth: mm(40),
    solidHeight: mm(450),
    railWidth: mm(50),
  },
};

describe("a sliding door's leaves are real leaves (owner, 24 Dec 2026)", () => {
  it("gives each column its own stiles, head rail, panel and glass, abutting stile to stile", () => {
    const div = doorDivision({ ...doorBase, sliding: true }, plainDesign);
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

  it("puts a bar each way inside every leaf through rowColumns (owner, 26 Dec 2026)", () => {
    const div = doorDivision({ ...doorBase, sliding: true }, patioDesign);
    expect(div.glazing).toHaveLength(16); // four leaves × four panes
    for (const p of div.glazing) {
      expect(p.w).toBe(mm(265)); // (570 − 40) / 2, the 50 mm stiles
      expect(p.h).toBe(mm(750)); // (1540 − 40) / 2, the 50 mm head rail
    }
    // Pane corners: two columns and two rows inside each leaf of 670.
    const xs = [...new Set(div.glazing.map((p) => p.x % 670))].sort((a, b) => a - b);
    const zs = [...new Set(div.glazing.map((p) => p.z))].sort((a, b) => a - b);
    expect(xs).toEqual([mm(110), mm(415)]);
    expect(zs).toEqual([mm(450), mm(1240)]);
    expect(div.members).toHaveLength(28); // per leaf: 2 stiles, head, panel, 1 vertical, 2 horizontals
    const verticals = div.members.filter((m) => m.w === mm(40) && m.h === mm(1540));
    expect(verticals).toHaveLength(4); // one per leaf, the full glass height
    const horizontals = div.members.filter((m) => m.h === mm(40));
    expect(horizontals).toHaveLength(8); // one per leaf per column
    for (const b of horizontals) expect(b.w).toBe(mm(265));
    // Leaves still meet stile to stile, now 100 mm of it: leaf 0's right pane to leaf 1's left.
    expect(div.glazing[4]!.x - (div.glazing[2]!.x + div.glazing[2]!.w)).toBe(mm(100));
    const area = [...div.members, ...div.glazing].reduce((a, r) => a + r.w * r.h, 0);
    expect(area).toBe(2680 * 2040);
  });

  it("takes railWidth for the whole framework, and the default bottom rail follows it", () => {
    const design = {
      frame: { width: mm(60) },
      glazing: { columns: [1], rows: [1], barWidth: mm(40), railWidth: mm(50) },
    };
    const div = doorDivision(doorBase, design);
    expect(div.glazing).toEqual([{ x: mm(110), z: mm(50), w: mm(2580), h: mm(1940) }]);
    expect(div.members.filter((m) => m.h === mm(50) && m.w === mm(2580))).toHaveLength(2); // head + bottom
    expect(div.members.filter((m) => m.w === mm(50) && m.h === mm(2040))).toHaveLength(2); // stiles
    expect(DoorGlazingSchema.parse({ columns: [1], rows: [1], barWidth: mm(40), railWidth: mm(50) })).toMatchObject({
      railWidth: mm(50),
    });
    expect(() => DoorGlazingSchema.parse({ columns: [1], rows: [1], barWidth: mm(40), railWidth: mm(0) })).toThrow();
  });

  it("keeps rows working within each leaf without rowColumns", () => {
    const two = { ...plainDesign, glazing: { ...plainDesign.glazing, rows: [1, 1] } };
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
    const div = doorDivision(doorBase, plainDesign);
    expect(div.glazing).toHaveLength(4); // one leaf, four panes across
    for (const p of div.glazing) {
      expect(p.w).toBe(mm(590)); // (2480 − 3×40) / 4
      expect(p.h).toBe(mm(1490));
    }
    expect(div.members.find((m) => m.h === mm(450))).toEqual({ x: mm(160), z: mm(0), w: mm(2480), h: mm(450) });
  });

  it("takes rowColumns per row on a non-sliding door too, like a window", () => {
    const design = {
      frame: { width: mm(60) },
      glazing: {
        columns: [1],
        rows: [1, 1],
        rowColumns: [[1], [1, 1]],
        barWidth: mm(40),
        solidHeight: mm(450),
      },
    };
    const div = doorDivision(doorBase, design);
    expect(div.glazing).toHaveLength(3); // one plate pane below, two above
    expect(div.glazing[0]).toEqual({ x: mm(160), z: mm(450), w: mm(2480), h: mm(725) });
    expect(div.glazing[1]).toEqual({ x: mm(160), z: mm(1215), w: mm(1220), h: mm(725) });
    expect(div.glazing[2]).toEqual({ x: mm(1420), z: mm(1215), w: mm(1220), h: mm(725) });
    // The top row's vertical spans only its row; the band above the plate pane is one segment.
    expect(div.members.filter((m) => m.w === mm(40) && m.h === mm(725))).toHaveLength(1);
    expect(div.members.filter((m) => m.h === mm(40) && m.w === mm(2480))).toHaveLength(1);
    const area = [...div.members, ...div.glazing].reduce((a, r) => a + r.w * r.h, 0);
    expect(area).toBe(2680 * 2040);
  });

  it("widens the band by the lower row's columns, all but the last segment (review)", () => {
    const design = {
      frame: { width: mm(60) },
      glazing: {
        columns: [1],
        rows: [1, 1],
        rowColumns: [[1, 1], [1]],
        barWidth: mm(40),
        solidHeight: mm(450),
      },
    };
    const div = doorDivision(doorBase, design);
    expect(div.glazing).toHaveLength(3); // two below, one plate above
    // The band above the two-pane row: first segment takes the crossing square, last does not.
    const bands = div.members.filter((m) => m.h === mm(40));
    expect(bands.map((b) => b.w)).toEqual([mm(1260), mm(1220)]);
    expect(bands.map((b) => b.x)).toEqual([mm(160), mm(1420)]);
    const area = [...div.members, ...div.glazing].reduce((a, r) => a + r.w * r.h, 0);
    expect(area).toBe(2680 * 2040);
  });

  it("rejects a door rowColumns whose length is not the rows'", () => {
    const g = { columns: [1], rows: [1, 1], barWidth: mm(40) };
    expect(DoorGlazingSchema.parse({ ...g, rowColumns: [[1], [1, 1]] })).toMatchObject({ rows: [1, 1] });
    expect(() => DoorGlazingSchema.parse({ ...g, rowColumns: [[1]] })).toThrow();
  });

  it("counts the leaf's own bars in the glass check, per its widest row", () => {
    const m = sliding(true);
    const d = m.storeys[0]!.openings.find((o) => o.kind === "door")!;
    d.width = mm(600); // leaves of 120: stiles 100 plus a 40 bar cannot fit
    const comp = m.components!.doors.find((c) => c.id === "door-type-slider")!;
    comp.glazing = patioDesign.glazing;
    const msg = checkComponents(m).find((i) => i.id === d.id && i.level === "ERROR")!.message;
    expect(msg).toContain("100 mm of stiles");
    expect(msg).toContain("40 mm of bars between 2 panes");
    expect(msg).toContain("narrowest leaf");
    expect(doorDivision({ ...doorBase, width: mm(600), sliding: true }, patioDesign).glazing).toHaveLength(0);
  });

  it("stays plain when a leaf is too small for its stiles, and the check says so", () => {
    const narrow = { ...doorBase, width: mm(900), sliding: true };
    const div = doorDivision(narrow, plainDesign);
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
