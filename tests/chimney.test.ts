/**
 * Chimney geometry, checks, revisions, IFC entity and volume, plan drawing, framing and colour.
 */
import { describe, expect, it } from "vitest";
import chimneyFixture from "./fixtures/chimney.js";
import { addTo, chimney, mm, pt, remove, replace, revise, type BuildingModel } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { checkChimneys, checkModel } from "../src/backend/checks/model.js";
import { expectedVolumes, ifcGeometry, roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { C } from "../src/shared/render/style.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { storeySectionTop, storeyTop } from "../src/frontend/lib/storeys.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { BuildingModelSchema, type Storey } from "../src/shared/schema/schema.js";
import {
  chimneyBottom,
  chimneyFootprint,
  chimneyGeometry,
  chimneyRun,
  chimneySpec,
  chimneyTop,
} from "../src/shared/geometry/chimney.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const fixture = parse(chimneyFixture);
const upper = (m: BuildingModel): Storey => m.storeys.find((s) => s.id === "storey-upper")!;
const chimneyOf = (m: BuildingModel, id = "chimney-left") => upper(m).chimneys!.find((c) => c.id === id)!;
const messages = (issues: { message: string }[]) => issues.map((i) => i.message);

const stack = (justification: "centre" | "left" | "right") =>
  chimney("chimney-end", pt(mm(0), mm(0)), pt(mm(1200), mm(0)), {
    thickness: mm(600),
    bottom: mm(-200),
    top: mm(5200),
    justification,
  });

describe("chimney geometry", () => {
  it("runs the stated length and rises from bottom to top", () => {
    const g = chimneyGeometry(chimneySpec(stack("left")));
    expect(g.run).toBe(1200);
    expect(g.height).toBe(5400);
    expect(g.volume).toBe(1200 * 600 * 5400);
    expect([g.bottom, g.top]).toEqual([-200, 5200]);
  });

  it("puts the body on the justified side of the run", () => {
    expect(chimneyFootprint(chimneySpec(stack("left")))).toEqual([
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 600 },
      { x: 0, y: 600 },
    ]);
    expect(chimneyFootprint(chimneySpec(stack("right")))).toEqual([
      { x: 0, y: -600 },
      { x: 1200, y: -600 },
      { x: 1200, y: 0 },
      { x: 0, y: 0 },
    ]);
    expect(chimneyFootprint(chimneySpec(stack("centre")))).toEqual([
      { x: 0, y: -300 },
      { x: 1200, y: -300 },
      { x: 1200, y: 300 },
      { x: 0, y: 300 },
    ]);
  });

  it("builds a vertical prism from the footprint", () => {
    const g = chimneyGeometry(chimneySpec(stack("left")));
    expect(g.body.solid.origin).toEqual({ x: 0, y: 0, z: -200 });
    expect(g.body.solid.z).toEqual({ x: 0, y: 0, z: 1 });
    expect(g.body.solid.depth).toBe(5400);
    expect(g.body.solid.outline).toEqual([
      { x: 0, y: 0 },
      { x: 1200, y: 0 },
      { x: 1200, y: 600 },
      { x: 0, y: 600 },
    ]);
  });

  it("puts a cap on the top and pots above it, leaving the body below", () => {
    const capped = chimney("chimney-capped", pt(mm(0), mm(0)), pt(mm(1200), mm(0)), {
      thickness: mm(600),
      bottom: mm(0),
      top: mm(5000),
      justification: "left",
      cap: { projection: mm(75), thickness: mm(150) },
      pots: { count: 2, diameter: mm(200), height: mm(400) },
    });
    const g = chimneyGeometry(chimneySpec(capped));
    // The body stops under the cap; the cap's upper face is the stack's `top`.
    expect(g.body.solid.depth).toBe(4850);
    expect(g.cap!.solid.origin).toEqual({ x: 0, y: 0, z: 4850 });
    expect(g.cap!.solid.depth).toBe(150);
    expect(g.cap!.solid.outline).toEqual([
      { x: -75, y: -75 },
      { x: 1275, y: -75 },
      { x: 1275, y: 675 },
      { x: -75, y: 675 },
    ]);
    // Two pots, centred along the run and centred across the stack.
    expect(g.pots.centres).toEqual([
      { x: 300, y: 300 },
      { x: 900, y: 300 },
    ]);
    expect(g.pots.radius).toBe(100);
    expect(g.volume).toBeCloseTo(1200 * 600 * 4850 + 1350 * 750 * 150 + 2 * Math.PI * 100 * 100 * 400, 6);
    // The pots are the highest point, and the cap is the widest plan outline.
    expect(g.top).toBe(5400);
    expect(g.bounds).toEqual([
      { x: 0, y: -75 },
      { x: 1200, y: -75 },
      { x: 1200, y: 675 },
      { x: 0, y: 675 },
    ]);
  });

  it("takes the cap and pots as optional", () => {
    const plain = chimneyGeometry(chimneySpec(stack("left")));
    expect(plain.cap).toBeUndefined();
    expect(plain.pots.centres).toEqual([]);
    expect(plain.pots.volume).toBe(0);
    expect(plain.bounds).toEqual(plain.footprint);
    expect(plain.top).toBe(5200);
  });

  it("returns an empty footprint and refuses a body for a zero run", () => {
    const zero = chimney("chimney-zero", pt(mm(0), mm(0)), pt(mm(0), mm(0)), {
      thickness: mm(600),
      bottom: mm(0),
      top: mm(5200),
      justification: "left",
    });
    expect(chimneyRun(chimneySpec(zero))).toBe(0);
    expect(chimneyFootprint(chimneySpec(zero))).toEqual([]);
    expect(() => chimneyGeometry(chimneySpec(zero))).toThrow(/zero-run chimney/);
  });

  it("reads the highest and lowest points even when the stack is inverted", () => {
    const inverted = { ...chimneySpec(stack("left")), top: 0, bottom: 500 };
    expect([chimneyTop(inverted), chimneyBottom(inverted)]).toEqual([500, 0]);
  });
});

describe("chimney checks", () => {
  it("accepts the fixture", () => {
    expect(checkChimneys(fixture)).toEqual([]);
    expect(checkModel(fixture).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("reports a chimney with no plan run and one whose top is not above its bottom", () => {
    const zero = parse(chimneyFixture);
    chimneyOf(zero).end = { ...chimneyOf(zero).start };
    expect(messages(checkChimneys(zero))).toContain("chimney has no plan run, so its thickness has no direction");
    const inverted = parse(chimneyFixture);
    chimneyOf(inverted).top = chimneyOf(inverted).bottom;
    expect(messages(checkChimneys(inverted))).toContain("chimney has no height: top is not above bottom");
  });

  it("accepts a stack that reaches below its storey", () => {
    const deep = parse(chimneyFixture);
    expect(chimneyOf(deep).bottom).toBe(-3200);
    expect(checkChimneys(deep)).toEqual([]);
  });

  it("reports a cap as deep as the stack and pots wider than its run", () => {
    const deepCap = parse(chimneyFixture);
    chimneyOf(deepCap, "chimney-high").cap!.thickness = mm(3000);
    expect(messages(checkChimneys(deepCap))).toContain("chimney cap is as deep as the stack, leaving no body below it");
    const widePots = parse(chimneyFixture);
    chimneyOf(widePots, "chimney-high").pots!.count = 7;
    expect(messages(checkChimneys(widePots))).toContain("chimney pots do not fit along the stack's run");
  });
});

describe("chimney revisions and diff", () => {
  it("adds, replaces and removes a chimney", () => {
    const added = chimney("chimney-added", pt(mm(1000), mm(2000)), pt(mm(2200), mm(2000)), {
      thickness: mm(600),
      bottom: mm(0),
      top: mm(4200),
      justification: "centre",
    });
    const replacement = { ...chimneyOf(fixture), top: mm(8100) };
    const r = revise(fixture, [
      addTo("storey-upper", { chimneys: [added] }),
      replace(replacement),
      remove("chimney-high"),
    ]);
    const d = diffModels(fixture, parse(r));
    expect(d.added.map((e) => [e.id, e.kind])).toEqual([["chimney-added", "chimney"]]);
    expect(d.changed.map((e) => [e.id, e.kind])).toEqual([["chimney-left", "chimney"]]);
    expect(d.removed.map((e) => [e.id, e.kind])).toEqual([["chimney-high", "chimney"]]);
  });
});

describe("chimney IFC", () => {
  it("writes one IfcChimney per stack, with its id and name, in its storey", async () => {
    const text = new TextDecoder().decode(await writeIfc(fixture, { fileName: "chimney.ifc" }));
    expect(text.match(/=IFCCHIMNEY\(/g)).toHaveLength(4);
    for (const id of ["chimney-left", "chimney-right", "chimney-centre", "chimney-high"])
      expect(text).toContain(`'${id}'`);
    expect(text).toContain("'Left stack'");
    expect(text).toContain(".NOTDEFINED.");
    const ref = (id: string) => text.match(new RegExp(`(#\\d+)=IFCCHIMNEY\\([^\\n]*'${id}'`))![1]!;
    const rel = [...text.matchAll(/=IFCRELCONTAINEDINSPATIALSTRUCTURE\([^\n]*\(([^)]*)\),(#\d+)\);/g)].find((m) =>
      m[1]!.split(",").includes(ref("chimney-left")),
    )!;
    expect(text.match(new RegExp(`${rel[2]}=IFCBUILDINGSTOREY\\([^\\n]*`))![0]).toContain("'Upper floor'");
  });

  it("writes the same bytes twice", async () => {
    const once = await writeIfc(fixture, { fileName: "chimney.ifc" });
    const twice = await writeIfc(fixture, { fileName: "chimney.ifc" });
    expect(new TextDecoder().decode(twice)).toBe(new TextDecoder().decode(once));
  });

  it("round-trips every stack's volume and reports a wrong one", async () => {
    const bytes = await writeIfc(fixture, { fileName: "chimney.ifc" });
    expect(await roundTripChecks(fixture, bytes)).toEqual([]);
    const geometry = await ifcGeometry(bytes);
    const expected = new Map(expectedVolumes(fixture).map((e) => [e.id, e]));
    for (const c of upper(fixture).chimneys!) {
      const mesh = geometry.get(c.id)!;
      const want = expected.get(c.id)!;
      expect(mesh.ifcType).toBe("IfcChimney");
      // A capped stack with pots is meshed: the pots become an inscribed polygon.
      const expectedVolume = want.meshed ? want.meshed(mesh) : want.volume;
      expect(Math.abs(mesh.volume - expectedVolume) / expectedVolume).toBeLessThan(1e-3);
    }
    const thicker = parse(chimneyFixture);
    chimneyOf(thicker, "chimney-right").thickness = mm(650);
    expect((await roundTripChecks(thicker, bytes)).map((i) => i.id)).toEqual(["chimney-right"]);
    const taller = parse(chimneyFixture);
    chimneyOf(taller, "chimney-centre").top = mm(4300);
    expect((await roundTripChecks(taller, bytes)).map((i) => i.id)).toEqual(["chimney-centre"]);
  });

  it("round-trips a stack whose volume is mostly pots", async () => {
    // Pots with no cap: the mesh is one box and one solid circle, so its triangle count is not a
    // whole number of hollow-circle sides, and the pots' tessellation dominates the volume.
    const potted = parse(chimneyFixture);
    Object.assign(chimneyOf(potted, "chimney-right"), {
      top: mm(300),
      thickness: mm(300),
      pots: { count: 1, diameter: mm(280), height: mm(900) },
    });
    const bytes = await writeIfc(potted, { fileName: "chimney-pots.ifc" });
    expect(await roundTripChecks(potted, bytes)).toEqual([]);
    const mesh = (await ifcGeometry(bytes)).get("chimney-right")!;
    const want = expectedVolumes(potted).find((e) => e.id === "chimney-right")!;
    expect(Math.abs(mesh.volume - want.meshed!(mesh)) / want.volume).toBeLessThan(1e-3);
  });

  it("expects each stack's volume under its id", () => {
    const byId = new Map(expectedVolumes(fixture).map((e) => [e.id, e]));
    for (const c of upper(fixture).chimneys!) {
      expect(byId.get(c.id)!.volume).toBeCloseTo(chimneyGeometry(chimneySpec(c)).volume, 6);
    }
    expect(byId.get("chimney-left")!.what).toBe("chimney");
    expect(byId.get("chimney-high")!.what).toBe("chimney (stack, cap and pots)");
  });

  it("keeps the chimney colour clear of every other IFC style", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const chimney = STYLES.chimney.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "chimney") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - chimney[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("chimney plan", () => {
  const groupOf = (svg: string, id: string): string =>
    svg.match(new RegExp(`<g class="chimney" data-id="${id}">[\\s\\S]*?</g>`))![0];

  it("draws each stack's footprint, with its id, in the chimney colour", () => {
    const svg = renderPlan(fixture, upper(fixture), { ids: true });
    for (const c of upper(fixture).chimneys!) {
      expect(svg).toContain(`class="chimney" data-id="${c.id}"`);
      expect(svg).toContain(`>${c.id}<`);
    }
    expect(groupOf(svg, "chimney-left")).toContain(`fill="${C.chimney}"`);
  });

  it("dashes a stack wholly above the cut", () => {
    const svg = renderPlan(fixture, upper(fixture), { ids: false });
    expect(groupOf(svg, "chimney-high")).toContain('stroke-dasharray="6 3"');
    expect(groupOf(svg, "chimney-high")).not.toContain(`fill="${C.chimney}"`);
  });

  it("draws no chimney on the ground storey", () => {
    const ground = fixture.storeys.find((s) => s.id === "storey-ground")!;
    expect(renderPlan(fixture, ground, { ids: false })).not.toContain('class="chimney"');
  });

  it("uses a plan colour the comparison skips, clear of the wall, structure and drainage colours", () => {
    expect(isIgnoredColour(C.chimney)).toBe(true);
    expect(C.chimney).not.toBe(C.wall);
    expect(C.chimney).not.toBe(C.structure);
    expect(C.chimney).not.toBe(C.drainage);
    expect(C.chimney).not.toBe(C.railing);
  });

  it("matches the committed reference drawings (update with: npx vitest run -u)", async () => {
    const ground = fixture.storeys.find((s) => s.id === "storey-ground")!;
    await expect(renderPlan(fixture, ground, { ids: false })).toMatchFileSnapshot(
      "__snapshots__/chimney.storey-ground.plan.svg",
    );
    await expect(renderPlan(fixture, upper(fixture), { ids: false })).toMatchFileSnapshot(
      "__snapshots__/chimney.storey-upper.plan.svg",
    );
  });
});

describe("chimney framing", () => {
  it("counts the stacks' tops and bottoms in the storey", () => {
    expect(storeyTop(upper(fixture), new Map())).toBe(11); // 8000 above the upper floor, plus 3000
    // The upper storey is topmost, so its section plane clears the stacks rather than cutting them.
    expect(storeySectionTop(upper(fixture), new Map())).toBe(11);
    // On a storey with another above it, the section plane stays at the walls.
    const withAttic = new Map([
      ["storey-upper", upper(fixture)],
      ["storey-attic", { ...upper(fixture), id: "storey-attic", elevation: mm(6000) }],
    ]);
    expect(storeySectionTop(upper(fixture), withAttic)).toBe(5.4);
  });

  it("frames the fixture's plan and heights", () => {
    expect(shownPlanExtent(fixture, () => true, false)).toEqual({ minX: 0, maxX: 6000, minY: -600, maxY: 5000 });
    expect(shownHeightRange(fixture, () => true, false)).toEqual({ bottom: -200, top: 11000 });
  });

  it("frames and draws a stack with no run instead of throwing on it", () => {
    const zero = parse(chimneyFixture);
    chimneyOf(zero).end = { ...chimneyOf(zero).start };
    expect(chimneyFootprint(chimneyOf(zero))).toEqual([]);
    expect(() => storeyTop(upper(zero), new Map())).not.toThrow();
    expect(() => shownPlanExtent(zero, () => true, false)).not.toThrow();
    expect(() => shownHeightRange(zero, () => true, false)).not.toThrow();
    expect(() => renderPlan(zero, upper(zero), { ids: false })).not.toThrow();
  });
});
