/**
 * Rolling doors (elm-90): a door may say `rolling: true` — a roller shutter. Its leaf is a slatted
 * curtain, the plan draws a curtain line with guide blocks and no swing arc, and the IFC operation
 * is ROLLINGUP. Without the flag every door draws and writes exactly as before.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { expectedVolumes } from "../src/backend/ifc/roundtrip.js";
import { checkComponents } from "../src/backend/checks/components.js";
import { doorDivision } from "../src/shared/geometry/door.js";
import { renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import { mm } from "../src/backend/model/index.js";
import { BuildingModelSchema, DoorSchema, type BuildingModel, type Door } from "../src/shared/schema/schema.js";

const doorBase = {
  kind: "door" as const,
  id: "door-test",
  wallId: "wall-test",
  offsetAlongWall: mm(0),
  width: mm(3000),
  height: mm(2200),
  sillHeight: mm(0),
};

const rollerDesign = { id: "door-type-roller", name: "Roller shutter", frame: { width: mm(60) } };

/** The cottage with its first door rolling, on a framed roller design. */
function rolling(): { m: BuildingModel; d: Door } {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const d = m.storeys[0]!.openings.find((o): o is Door => o.kind === "door" && !o.doorway)!;
  d.rolling = true;
  delete d.swing;
  d.componentId = rollerDesign.id;
  m.components!.doors.push({ ...rollerDesign });
  return { m, d };
}

const doorGroup = (svg: string, id: string) =>
  svg.match(new RegExp(`<g class="door" data-id="${id}"[^>]*>[\\s\\S]*?</g>`))?.[0] ?? "";

const ifcText = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));

describe("rolling doors", () => {
  it("validate: rolling alone passes; with a swing, a doorway or sliding it fails", () => {
    expect(DoorSchema.parse({ ...doorBase, rolling: true })).toMatchObject({ rolling: true });
    expect(() => DoorSchema.parse({ ...doorBase, rolling: true, swing: { hinge: "start", side: "left" } })).toThrow();
    expect(() => DoorSchema.parse({ ...doorBase, rolling: true, doorway: true })).toThrow();
    expect(() => DoorSchema.parse({ ...doorBase, rolling: true, sliding: true })).toThrow();
  });

  it("divide the leaf into 21 slats and 20 grooves on a 100 mm pitch, the top slat 140 mm", () => {
    const div = doorDivision({ ...doorBase, rolling: true }, rollerDesign);
    expect(div.leaf).toEqual({ x: 60, z: 0, w: 2880, h: 2140 });
    expect(div.glazing).toHaveLength(0);
    expect(div.members).toHaveLength(21);
    expect(div.panels).toHaveLength(20);
    const slats = [...div.members].sort((a, b) => a.z - b.z);
    for (const s of slats.slice(0, -1)) expect(s.h).toBe(90);
    expect(slats.at(-1)).toEqual({ x: 60, z: 2000, w: 2880, h: 140 });
    for (const g of div.panels) expect(g.h).toBe(10);
    // The pieces tile the leaf: full width each, heights adding up with no gap or overlap.
    const pieces = [...div.members, ...div.panels].sort((a, b) => a.z - b.z);
    let z = 0;
    for (const p of pieces) {
      expect(p.x).toBe(60);
      expect(p.w).toBe(2880);
      expect(p.z).toBe(z);
      z += p.h;
    }
    expect(z).toBe(2140);
  });

  it("keep a sliver-free head for any height, and take the rolling branch over panelled", () => {
    for (const h of [2100, 2150, 2199, 2241]) {
      const div = doorDivision({ ...doorBase, height: mm(h), rolling: true }, undefined, true);
      const top = [...div.members].sort((a, b) => a.z - b.z).at(-1)!;
      expect(top.h).toBeGreaterThanOrEqual(100);
      expect(top.h).toBeLessThan(200);
      expect(div.members.length).toBe(Math.floor(h / 100));
    }
  });

  it("give a leaf the frame fills no slats at all (review)", () => {
    const div = doorDivision({ ...doorBase, height: mm(60), rolling: true }, rollerDesign);
    expect(div.leaf.h).toBe(0);
    expect(div.members).toEqual([]);
    expect(div.panels).toEqual([]);
  });

  it("name a rolling door's expected round-trip volume as a rolling curtain (review)", () => {
    const { m, d } = rolling();
    const v = expectedVolumes(m).find((e) => e.id === d.id)!;
    expect(v.what).toBe("door (rolling curtain)");
    const div = doorDivision(d, rollerDesign);
    const area = (rs: { w: number; h: number }[]) => rs.reduce((a, r) => a + r.w * r.h, 0);
    expect(v.volume).toBeCloseTo(area(div.members) * 50 + area(div.panels) * 20 + area(div.frame) * 70, 6);
  });

  it("leave a door without rolling divided as before", () => {
    const plain = doorDivision(doorBase, rollerDesign);
    expect(plain.members).toHaveLength(0);
    expect(plain.panels).toHaveLength(0);
  });

  it("draw a curtain line with two guide blocks and no arc; a hinged door is unchanged", () => {
    const { m, d } = rolling();
    const g = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    expect(g).toContain('data-rolling="true"');
    expect(g.match(/<line /g)).toHaveLength(1);
    expect(g.match(/<polygon /g)).toHaveLength(2);
    expect(g).not.toContain("<polyline");
    d.rolling = undefined;
    const swung = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    expect(swung).toContain("<polyline");
    expect(swung).not.toContain("data-rolling");
  });

  it("leave a sliding door's plan symbol and IFC operation as before (review)", async () => {
    const { m, d } = rolling();
    d.rolling = undefined;
    d.sliding = true;
    const g = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    expect(g).toContain('data-sliding="true"');
    expect(g).not.toContain("data-rolling");
    expect(g).not.toContain("<polygon "); // ticks, not guide blocks
    const text = await ifcText(m);
    expect(text).not.toContain(".ROLLINGUP.");
    expect(text).toContain(".DOUBLE_DOOR_SLIDING."); // two leaves without a glazing design
  });

  it("carry the curtain in the wall-top gap, so the top view is not a bare hole", () => {
    const { m, d } = rolling();
    const g = doorGroup(renderWallTops(m.storeys[0]!, m.components).svg, d.id);
    expect(g).toContain('data-rolling="true"');
    d.rolling = undefined;
    expect(doorGroup(renderWallTops(m.storeys[0]!, m.components).svg, d.id)).toBe("");
  });

  it("write ROLLINGUP on the door and on a wholly rolling component's type", async () => {
    const { m } = rolling();
    const text = await ifcText(m);
    expect(text.match(/\.ROLLINGUP\./g)).toHaveLength(2); // the IfcDoor and its IfcDoorType
  });

  it("write NOTDEFINED on a type shared by a rolling and a hinged door", async () => {
    const { m, d } = rolling();
    const other = m.storeys
      .flatMap((s) => s.openings)
      .find((o): o is Door => o.kind === "door" && !o.doorway && o.id !== d.id)!;
    other.componentId = rollerDesign.id;
    const text = await ifcText(m);
    expect(text.match(/\.ROLLINGUP\./g)).toHaveLength(1); // only the rolling IfcDoor
    const type = text.split("\n").find((l) => l.includes("=IFCDOORTYPE(") && l.includes("'door-type-roller'"))!;
    expect(type).toContain(".NOTDEFINED.");
  });

  it("report a glazed design on a rolling door, and accept a plain one", () => {
    const { m, d } = rolling();
    expect(checkComponents(m).filter((i) => i.id === d.id && i.level === "ERROR")).toEqual([]);
    m.components!.doors.find((c) => c.id === rollerDesign.id)!.glazing = {
      columns: [1],
      rows: [1],
      barWidth: mm(40),
    };
    const errors = checkComponents(m).filter((i) => i.id === d.id && i.level === "ERROR");
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toContain("a rolling door's design has no glazing");
  });
});
