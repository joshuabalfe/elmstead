/**
 * Door frames; doorways: no component/swing, plan gap without leaf/swing, opening-only IFC.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import glazedDoors from "./fixtures/glazed-doors.js";
import { checkComponents } from "../src/backend/checks/components.js";
import { checkOpenings } from "../src/backend/checks/model.js";
import { doorDivision, INSET_PANEL_THICKNESS, isInternalDoor, RAIL_WIDTH } from "../src/shared/geometry/door.js";
import { PANEL_THICKNESS } from "../src/shared/geometry/window.js";
import { ifcGuid } from "../src/backend/ifc/guid.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { doorway, doorComponent, mm } from "../src/backend/model/index.js";
import { doorGeometry, renderFloor, renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import type { Rect } from "../src/shared/geometry/window.js";
import {
  BuildingModelSchema,
  DoorComponentSchema,
  type BuildingModel,
  type Door,
} from "../src/shared/schema/schema.js";

/** The cottage with its external doors given a frame. */
function framed(width: number): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  m.components!.doors[0]!.frame = { width: mm(width) };
  return m;
}

/** The cottage with a plain doorway in its west wall: no leaf, frame or swing. */
function withDoorway(): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const storey = m.storeys[0]!;
  const wall = storey.walls.find((w) => w.id === "wall-west")!;
  storey.openings.push(doorway("doorway-west", wall, mm(500), { width: mm(900), height: mm(2100) }));
  return BuildingModelSchema.parse(JSON.parse(JSON.stringify(m)));
}

describe("doorways", () => {
  it("is a door opening with no component or swing", () => {
    const m = withDoorway();
    const o = m.storeys[0]!.openings.find((o) => o.id === "doorway-west")!;
    expect(o).toMatchObject({ kind: "door", doorway: true, sillHeight: 0, width: 900, height: 2100 });
    expect(o).not.toHaveProperty("componentId");
    expect(o).not.toHaveProperty("swing");
    expect(checkOpenings(m)).toEqual([]);
  });

  it("rejects a component or swing on a doorway", () => {
    const swingModel = withDoorway();
    const swing = swingModel.storeys[0]!.openings.find((o): o is Door => o.kind === "door" && o.id === "doorway-west")!;
    swing.swing = { hinge: "start", side: "left" };
    expect(checkOpenings(swingModel)).toContainEqual({
      level: "ERROR",
      id: "doorway-west",
      message: "a doorway has no component or swing",
    });

    const componentModel = withDoorway();
    const component = componentModel.storeys[0]!.openings.find((o) => o.id === "doorway-west")!;
    component.componentId = "door-type-internal";
    expect(checkOpenings(componentModel)).toContainEqual({
      level: "ERROR",
      id: "doorway-west",
      message: "a doorway has no component or swing",
    });
  });

  it("draws the opening but no leaf or swing, in the plan and the floor overlay", () => {
    const m = withDoorway();
    const storey = m.storeys[0]!;
    const plan = renderPlan(m, storey, { ids: false });
    // The plan draws the opening's gap but no leaf or swing.
    expect(plan).not.toContain('class="door" data-id="doorway-west"');
    expect([...plan.matchAll(/class="wall" data-id="wall-west"/g)]).toHaveLength(2);
    expect(renderWallTops(storey, m.components).svg).toContain('class="door-gap" data-id="doorway-west"');
    expect(renderFloor(storey, m.components).svg).not.toContain("doorway-west");
  });

  it("writes the opening to IFC with no door or filling, and the wall still rounds-trips", async () => {
    const m = withDoorway();
    const plain = await writeIfc(BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage))), { fileName: "t.ifc" });
    const ifc = await writeIfc(m, { fileName: "t.ifc" });
    expect(await roundTripChecks(m, ifc)).toEqual([]);
    const text = new TextDecoder().decode(ifc);
    const base = new TextDecoder().decode(plain);
    const count = (s: string, re: RegExp) => [...s.matchAll(re)].length;
    expect(count(text, /IFCOPENINGELEMENT\(/g)).toBe(count(base, /IFCOPENINGELEMENT\(/g) + 1);
    expect(count(text, /IFCDOOR\(/g)).toBe(count(base, /IFCDOOR\(/g));
    expect(count(text, /IFCRELFILLSELEMENT\(/g)).toBe(count(base, /IFCRELFILLSELEMENT\(/g));
    expect(text).toContain(`('${ifcGuid("doorway-west")}'`);
    const openingLine = text.split("\n").find((l) => l.includes("IFCOPENINGELEMENT(") && l.includes("'doorway-west'"));
    // The Name also contains the id; only the tag immediately before .OPENING. proves the Tag is set.
    expect(openingLine ?? "").toMatch(/,'doorway-west',\.OPENING\.\);\r?$/);
  });
});

describe("door frames", () => {
  it("surround the leaf with jambs and a head, tiling the opening", () => {
    const { leaf, frame } = doorDivision({ width: mm(1000), height: mm(2100) }, { frame: { width: mm(50) } });
    expect(frame).toHaveLength(3);
    expect(leaf).toEqual({ x: 50, z: 0, w: 900, h: 2050 });
    expect([leaf, ...frame].reduce((a, r) => a + r.w * r.h, 0)).toBe(1000 * 2100);
  });

  it("leave the leaf filling an opening that has no frame", () => {
    expect(doorDivision({ width: mm(1000), height: mm(2100) })).toEqual({
      leaf: { x: 0, z: 0, w: 1000, h: 2100 },
      frame: [],
      members: [],
      panels: [],
      glazing: [],
    });
  });

  it("must leave room for a leaf", () => {
    const m = framed(500);
    expect(checkComponents(m)[0]).toMatchObject({
      level: "ERROR",
      id: "door-front",
      message: "1000 mm of frame leaves no leaf across: the door is only 900 mm wide",
    });
  });

  it("inset the plan leaf and swing by the frame", () => {
    const m = framed(50);
    const storey = m.storeys[0]!;
    const door = storey.openings.find((o): o is Door => o.kind === "door" && o.id === "door-front")!;
    const wall = storey.walls.find((w) => w.id === door.wallId)!;
    expect(doorGeometry(wall, door).leaf).toBe(900);
    expect(doorGeometry(wall, door, 50).leaf).toBe(800);
  });

  it("are written to IFC with their volume, and every door still meshes", async () => {
    const m = framed(50);
    const ifc = await writeIfc(m, { fileName: "t.ifc" });
    expect(await roundTripChecks(m, ifc)).toEqual([]);
    const text = new TextDecoder().decode(ifc);
    // Each framed external door is a leaf plus three frame pieces in one body representation.
    const bodies = [...text.matchAll(/IFCSHAPEREPRESENTATION\([^,]+,'Body','SweptSolid',\(([^)]*)\)\)/g)].map(
      (x) => x[1]!.split(",").length,
    );
    expect(bodies.filter((n) => n === 4)).toHaveLength(2);
  });
});

const area = (rs: readonly { w: number; h: number }[]): number => rs.reduce((a, r) => a + r.w * r.h, 0);
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.h && b.z < a.z + a.h;

describe("four-panel doors", () => {
  const size = { width: mm(800), height: mm(2100) };

  it("divide a leaf into stiles, rails, muntins and four panels that tile it", () => {
    const { leaf, members, panels } = doorDivision(size, undefined, true);
    expect(panels).toHaveLength(4);
    expect(members).toHaveLength(2 + 3 + 2); // two stiles, three rails, a muntin in each row
    expect(area([...members, ...panels])).toBeCloseTo(leaf.w * leaf.h, 6);
    const pieces = [...members, ...panels];
    pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
    for (const p of pieces) {
      expect(p.x).toBeGreaterThanOrEqual(leaf.x - 1e-9);
      expect(p.x + p.w).toBeLessThanOrEqual(leaf.x + leaf.w + 1e-9);
      expect(p.z + p.h).toBeLessThanOrEqual(leaf.z + leaf.h + 1e-9);
    }
    for (const m of members) expect(Math.min(m.w, m.h)).toBe(RAIL_WIDTH);
  });

  it("makes the upper panels taller than the lower, and the two columns equal", () => {
    const { panels } = doorDivision(size, undefined, true);
    const bottom = Math.min(...panels.map((p) => p.z));
    const lower = panels.filter((p) => p.z === bottom);
    const upper = panels.filter((p) => p.z !== bottom);
    expect(lower).toHaveLength(2);
    expect(upper).toHaveLength(2);
    expect(lower[0]!.w).toBeCloseTo(lower[1]!.w, 6);
    expect(upper[0]!.h).toBeGreaterThan(lower[0]!.h);
  });

  it("sit inside the frame, so the frame, members and panels tile the opening", () => {
    const d = doorDivision(size, { frame: { width: mm(30) } }, true);
    expect(d.leaf).toEqual({ x: 30, z: 0, w: 740, h: 2070 });
    expect(area([...d.frame, ...d.members, ...d.panels])).toBeCloseTo(800 * 2100, 6);
  });

  it("are left off a leaf too small for a panel, and off a door that is not panelled", () => {
    expect(doorDivision({ width: mm(300), height: mm(2100) }, undefined, true).panels).toEqual([]);
    expect(doorDivision({ width: mm(800), height: mm(300) }, undefined, true).panels).toEqual([]);
    expect(doorDivision(size).panels).toEqual([]);
  });
});

describe("glazed doors", () => {
  const size = { width: mm(900), height: mm(2100) };
  const design = { glazing: { columns: [1, 1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) } };

  it("divides a leaf into stiles, a head rail, a solid lower leaf and panes that tile it", () => {
    const { leaf, members, panels, glazing } = doorDivision(size, design);
    expect(panels).toEqual([]);
    expect(glazing).toHaveLength(3);
    expect(area([...members, ...glazing])).toBeCloseTo(leaf.w * leaf.h, 6);
    const pieces = [...members, ...glazing];
    pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
    expect(Math.min(...glazing.map((p) => p.z))).toBe(leaf.z + 900);
    expect(Math.max(...glazing.map((p) => p.z + p.h))).toBe(leaf.z + leaf.h - RAIL_WIDTH);
    for (const p of glazing) expect(p.x).toBeGreaterThanOrEqual(leaf.x + RAIL_WIDTH - 1e-9);
  });

  it("defaults the solid lower leaf to the bottom rail", () => {
    const { leaf, members, glazing } = doorDivision(size, {
      glazing: { columns: [1], rows: [1, 1], barWidth: mm(60) },
    });
    expect(glazing).toHaveLength(2);
    expect(Math.min(...glazing.map((p) => p.z))).toBe(leaf.z + RAIL_WIDTH);
    expect(members.every((m) => m.w > 0 && m.h > 0)).toBe(true);
  });

  it("sits inside the frame, so frame, members and panes tile the opening", () => {
    const d = doorDivision(size, { frame: { width: mm(50) }, ...design });
    expect(d.leaf).toEqual({ x: 50, z: 0, w: 800, h: 2050 });
    expect(area([...d.frame, ...d.members, ...d.glazing])).toBeCloseTo(900 * 2100, 6);
  });

  it("stays plain when the stiles and bars leave no glass", () => {
    const narrow = doorDivision(
      { width: mm(250), height: mm(2100) },
      { glazing: { columns: [1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(100) } },
    );
    expect(narrow.glazing).toEqual([]);
    expect(narrow.members).toEqual([]);
    const short = doorDivision(
      { width: mm(900), height: mm(900) },
      { glazing: { columns: [1], rows: [1], barWidth: mm(60), solidHeight: mm(800) } },
    );
    expect(short.glazing).toEqual([]);
    expect(short.members).toEqual([]);
  });

  it("parses the documented glazed door component", () => {
    const design = doorComponent("door-type-basement-front", "Basement front door", {
      glazing: { columns: [1, 1, 1], rows: [1], barWidth: mm(60), solidHeight: mm(900) },
    });
    expect(DoorComponentSchema.parse(design)).toEqual(design);
  });

  it("wins over the four-panel leaf", () => {
    const d = doorDivision(size, design, true);
    expect(d.panels).toEqual([]);
    expect(d.glazing).toHaveLength(3);
  });
});

describe("glazed door checks", () => {
  const model = () => BuildingModelSchema.parse(JSON.parse(JSON.stringify(glazedDoors)));
  const doorOf = (m: BuildingModel, id: string): Door =>
    m.storeys[0]!.openings.find((o): o is Door => o.kind === "door" && o.id === id)!;

  it("reports no issue when the glass fits", () => {
    expect(checkComponents(model())).toEqual([]);
  });

  it("reports a leaf too narrow for its stiles and bars", () => {
    const m = model();
    doorOf(m, "door-half-glazed").width = mm(250);
    expect(checkComponents(m)).toContainEqual({
      level: "ERROR",
      id: "door-half-glazed",
      message:
        "200 mm of stiles and 60 mm of bars between 2 panes leave no glass across: the door's leaf is only 250 mm wide",
    });
  });

  it("reports a leaf too short for its solid lower leaf and head rail", () => {
    const m = model();
    doorOf(m, "door-half-glazed").height = mm(900);
    expect(checkComponents(m)).toContainEqual({
      level: "ERROR",
      id: "door-half-glazed",
      message: "900 mm of solid leaf and 100 mm head rail leave no glass up: the door's leaf is only 900 mm high",
    });
  });

  it("reports only the frame error when the frame leaves no leaf", () => {
    const m = model();
    m.components!.doors.find((c) => c.id === "door-type-half-glazed")!.frame = { width: mm(500) };
    const issues = checkComponents(m);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ level: "ERROR", id: "door-half-glazed" });
  });
});

describe("which doors are internal", () => {
  const storey = cottage.storeys[0]!;
  const door = (id: string): Door => storey.openings.find((o): o is Door => o.kind === "door" && o.id === id)!;
  const internal = (id: string, rooms = storey.rooms): boolean =>
    isInternalDoor(
      storey.walls.find((w) => w.id === door(id).wallId)!,
      door(id),
      rooms,
    );

  it("is true for a door with a room on each side of its wall", () => {
    expect(internal("door-living")).toBe(true);
    expect(internal("door-bathroom")).toBe(true);
  });

  it("is false for an external door, which has outdoors on one side", () => {
    expect(internal("door-front")).toBe(false);
    expect(internal("door-back")).toBe(false);
  });

  it("is false when a room on one side is missing, or there are no rooms", () => {
    const lacking = storey.rooms.filter((r) => r.id !== "room-living");
    expect(internal("door-living", lacking)).toBe(false);
    expect(internal("door-living", [])).toBe(false);
  });
});

describe("four-panel doors in IFC", () => {
  /** The number of swept solids in each IfcDoor's body, by door id. */
  const pieces = (text: string): Map<string, number> => {
    const solids = new Map<string, number>();
    for (const m of text.matchAll(/#(\d+)=IFCDOOR\('[^']*',\$,'([^']*)',\$,\$,#\d+,#(\d+),/g)) {
      const shape = text.match(new RegExp(`#${m[3]}=IFCPRODUCTDEFINITIONSHAPE\\(\\$,\\$,\\(#(\\d+)\\)\\)`))!;
      const body = text.match(
        new RegExp(`#${shape[1]}=IFCSHAPEREPRESENTATION\\([^,]+,'Body','SweptSolid',\\(([^)]*)\\)\\)`),
      )!;
      solids.set(m[2]!, body[1]!.split(",").length);
    }
    return solids;
  };

  it("writes the internal doors as framework and panels, and the external doors as a plain leaf", async () => {
    const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    const ifc = await writeIfc(m, { fileName: "t.ifc" });
    const solids = pieces(new TextDecoder().decode(ifc));
    expect(solids.get("door-living")).toBe(7 + 4);
    expect(solids.get("door-bathroom")).toBe(7 + 4);
    expect(solids.get("door-front")).toBe(1);
    // The framework is door-coloured and the recessed panels a darker brown.
    const text = new TextDecoder().decode(ifc);
    expect(text).toMatch(/IFCSURFACESTYLE\('doorPanel'/);
    expect(text).toMatch(/IFCSURFACESTYLE\('door'/);
    expect(solids.get("door-back")).toBe(1);
  });

  it("passes the round-trip volume check, with and without a frame", async () => {
    for (const frame of [0, 30]) {
      const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
      if (frame) m.components!.doors.find((c) => c.id.includes("internal"))!.frame = { width: mm(frame) };
      const ifc = await writeIfc(m, { fileName: "t.ifc" });
      expect(await roundTripChecks(m, ifc)).toEqual([]);
    }
  });

  it("expects the framework at the leaf's depth and the panels thinner", () => {
    expect(INSET_PANEL_THICKNESS).toBeLessThan(PANEL_THICKNESS);
  });

  it("writes glazed leaves with framing and glazing-coloured panes", async () => {
    const ifc = await writeIfc(glazedDoors, { fileName: "t.ifc" });
    const text = new TextDecoder().decode(ifc);
    const solids = pieces(text);
    // Each leaf tiles into two stiles, a head rail, the solid lower leaf, one bar and two panes.
    expect(solids.get("door-half-glazed")).toBe(7);
    expect(solids.get("door-full-glazed")).toBe(7);
    expect(text).toMatch(/IFCSURFACESTYLE\('glazing'/);
    expect(text).toMatch(/IFCSURFACESTYLE\('door'/);
    expect(await roundTripChecks(glazedDoors, ifc)).toEqual([]);
  });
});

describe("door materials in IFC", () => {
  /** The surface style name of each piece of each IfcDoor's body, by door id. */
  const doorStyles = (text: string): Map<string, string[]> => {
    const nameOf = new Map<string, string>();
    for (const m of text.matchAll(/#(\d+)=IFCSURFACESTYLE\('([^']*)'/g)) nameOf.set(m[1]!, m[2]!);
    const styleOf = new Map<string, string>();
    for (const m of text.matchAll(/#\d+=IFCSTYLEDITEM\(#(\d+),\(#(\d+)\)/g)) styleOf.set(m[1]!, nameOf.get(m[2]!)!);
    const styles = new Map<string, string[]>();
    for (const m of text.matchAll(/#(\d+)=IFCDOOR\('[^']*',\$,'([^']*)',\$,\$,#\d+,#(\d+),/g)) {
      const shape = text.match(new RegExp(`#${m[3]}=IFCPRODUCTDEFINITIONSHAPE\\(\\$,\\$,\\(#(\\d+)\\)\\)`))!;
      const body = text.match(
        new RegExp(`#${shape[1]}=IFCSHAPEREPRESENTATION\\([^,]+,'Body','SweptSolid',\\(([^)]*)\\)\\)`),
      )!;
      styles.set(
        m[2]!,
        body[1]!.split(",").map((s) => styleOf.get(s.trim().slice(1))!),
      );
    }
    return styles;
  };

  it("styles a pvc door's framing and panels with the PVC colours", async () => {
    const glazed = BuildingModelSchema.parse(JSON.parse(JSON.stringify(glazedDoors)));
    glazed.components!.doors.find((c) => c.id === "door-type-full-glazed")!.material = "pvc";
    const styles = doorStyles(new TextDecoder().decode(await writeIfc(glazed, { fileName: "t.ifc" })));
    // Five framing members, then the two panes; pvc framing on one door, wood on the other.
    expect(styles.get("door-full-glazed")).toEqual([...Array(5).fill("doorPvc"), "glazing", "glazing"]);
    expect(styles.get("door-half-glazed")).toEqual([...Array(5).fill("door"), "glazing", "glazing"]);

    const cottagePvc = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    cottagePvc.components!.doors.find((c) => c.id === "door-type-internal")!.material = "pvc";
    const internal = doorStyles(new TextDecoder().decode(await writeIfc(cottagePvc, { fileName: "t.ifc" }))).get(
      "door-living",
    )!;
    expect(internal.filter((s) => s === "doorPvc")).toHaveLength(7);
    expect(internal.filter((s) => s === "doorPvcPanel")).toHaveLength(4);

    // A pvc door with neither glazing nor panels is one plain pvc leaf.
    const cottageExternalPvc = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    cottageExternalPvc.components!.doors.find((c) => c.id === "door-type-external")!.material = "pvc";
    const external = doorStyles(new TextDecoder().decode(await writeIfc(cottageExternalPvc, { fileName: "t.ifc" })));
    expect(external.get("door-front")).toEqual(["doorPvc"]);
    expect(external.get("door-back")).toEqual(["doorPvc"]);
  });

  it("writes a wood door, or one whose material is omitted, with the existing colours", async () => {
    const explicit = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    for (const c of explicit.components!.doors) c.material = "wood";
    const base = new TextDecoder().decode(await writeIfc(cottage, { fileName: "t.ifc" }));
    expect(new TextDecoder().decode(await writeIfc(explicit, { fileName: "t.ifc" }))).toBe(base);
    const styles = doorStyles(base);
    expect(styles.get("door-living")).toContain("door");
    expect(styles.get("door-living")).toContain("doorPanel");
    expect(base).not.toMatch(/IFCSURFACESTYLE\('doorPvc'/);
  });
});
