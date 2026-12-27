/** The shared canopy geometry against hand-computed values, on the canopy fixture's walls. */
import { describe, expect, it } from "vitest";
import {
  CANOPY_EMBED,
  canopyBottom,
  canopyFootprint,
  canopyGeometry,
  canopyTop,
} from "../src/shared/geometry/canopy.js";
import { expectedVolumes, ifcGeometry, roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { addTo, canopy, mm, remove, replace, revise } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { idNodes } from "../src/shared/schema/ids.js";
import { C } from "../src/shared/render/style.js";
import { renderFloor, renderPlan } from "../src/shared/render/plan.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { roofPartIds, storeySectionTop, storeyTop } from "../src/frontend/lib/storeys.js";
import everyKind from "./fixtures/every-kind.js";
import fixture from "./fixtures/canopy.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const model = parse(fixture);
const storey = model.storeys[0]!;
const wallOf = (id: string) => storey.walls.find((w) => w.id === id)!;
const canopyOf = (id: string) => storey.canopies!.find((c) => c.id === id)!;

describe("canopyGeometry", () => {
  it("derives the board box in the wall's frame, embedded into the wall", () => {
    const g = canopyGeometry(wallOf("wall-south"), canopyOf("canopy-front"));
    expect(g.side).toBe("right");
    expect(g.board.along).toEqual([800, 2300]);
    // The south wall's line is its outside face (justification left): 20 mm in, 250 mm out.
    expect(g.board.across).toEqual([-250, CANOPY_EMBED]);
    expect(g.board.bottom).toBe(2000);
    expect(g.board.top).toBe(2200);
  });

  it("derives two console profiles, one inset from each end", () => {
    const g = canopyGeometry(wallOf("wall-south"), canopyOf("canopy-front"));
    expect(g.corbels.map((c) => c.along)).toEqual([
      [840, 960],
      [2140, 2260],
    ]);
    // Back at +20, top at 2000 out to -200, front down half the drop to 1775, chamfer to the back.
    expect(g.corbels[0]!.profile).toEqual([
      { x: 20, y: 1550 },
      { x: 20, y: 2000 },
      { x: -200, y: 2000 },
      { x: -200, y: 1775 },
    ]);
    expect(g.corbels[0]!.area).toBe(220 * 450 * 0.75);
  });

  it("sums the board box and the two console prisms into the volume", () => {
    const g = canopyGeometry(wallOf("wall-south"), canopyOf("canopy-front"));
    expect(g.volume).toBe(1500 * 270 * 200 + 2 * (220 * 450 * 0.75) * 120);
    expect(g.top).toBe(2200);
    expect(g.bottom).toBe(1550);
  });

  it("derives a plain board without corbels", () => {
    const g = canopyGeometry(wallOf("wall-west"), canopyOf("canopy-west"));
    expect(g.corbels).toEqual([]);
    expect(g.board.along).toEqual([1000, 2200]);
    expect(g.board.across).toEqual([-200, CANOPY_EMBED]);
    expect(g.volume).toBe(1200 * 220 * 150);
    expect(g.bottom).toBe(2000);
    expect(g.top).toBe(2150);
  });

  it("stands a left-face hood out to the left of its wall", () => {
    const g = canopyGeometry(wallOf("wall-porch"), canopyOf("canopy-porch"));
    expect(g.side).toBe("left");
    // The porch's body is to its right, so its left face is the wall line: 20 mm in, 200 mm out.
    expect(g.board.across).toEqual([-CANOPY_EMBED, 200]);
    expect(g.volume).toBe(800 * 220 * 150 + 2 * (170 * 300 * 0.75) * 100);
    expect(g.bottom).toBe(1700);
  });

  it("gives the board's plan rectangle as the footprint, corbels within it", () => {
    expect(canopyFootprint(wallOf("wall-south"), canopyOf("canopy-front"))).toEqual([
      { x: 800, y: 20 },
      { x: 2300, y: 20 },
      { x: 2300, y: -250 },
      { x: 800, y: -250 },
    ]);
    // The west wall runs south from (0, 4800): along becomes -y, across becomes +x.
    expect(canopyFootprint(wallOf("wall-west"), canopyOf("canopy-west"))).toEqual([
      { x: 20, y: 3800 },
      { x: 20, y: 2600 },
      { x: -200, y: 2600 },
      { x: -200, y: 3800 },
    ]);
  });

  it("tops and bottoms match the geometry", () => {
    const c = canopyOf("canopy-front");
    expect(canopyTop(c)).toBe(2200);
    expect(canopyBottom(c)).toBe(1550);
    const plain = canopyOf("canopy-west");
    expect(canopyTop(plain)).toBe(2150);
    expect(canopyBottom(plain)).toBe(2000);
  });
});
describe("canopy IFC", () => {
  const canopyOf = (m: BuildingModel, id: string) => m.storeys[0]!.canopies!.find((c) => c.id === id)!;

  it("writes one IfcCovering ROOFING per hood, with its id and name, in its storey, covering its wall", async () => {
    const text = new TextDecoder().decode(await writeIfc(model, { fileName: "canopy.ifc" }));
    expect(text.match(/=IFCCOVERING\(/g)).toHaveLength(3);
    expect(text.match(/=IFCCOVERING\([^\n]*\.ROOFING\./g)).toHaveLength(3);
    for (const id of ["canopy-front", "canopy-west", "canopy-porch"]) expect(text).toContain(`'${id}'`);
    expect(text).toContain("'Front hood'");
    const ref = (id: string) => text.match(new RegExp(`(#\\d+)=IFCCOVERING\\([^\\n]*'${id}'`))![1]!;
    const rel = [...text.matchAll(/=IFCRELCONTAINEDINSPATIALSTRUCTURE\([^\n]*\(([^)]*)\),(#\d+)\);/g)].find((m) =>
      m[1]!.split(",").includes(ref("canopy-front")),
    )!;
    expect(text.match(new RegExp(`${rel[2]}=IFCBUILDINGSTOREY\\([^\\n]*`))![0]).toContain("'Ground floor'");
    const covers = [...text.matchAll(/=IFCRELCOVERSBLDGELEMENTS\([^\n]*,(#\d+),\((#\d+)\)\);/g)].map((m) => [
      m[1]!,
      m[2]!,
    ]);
    const wallRef = text.match(/(#\d+)=IFCWALL\([^\n]*'wall-south'/)![1]!;
    expect(covers).toContainEqual([wallRef, ref("canopy-front")]);
  });

  it("writes the same bytes twice", async () => {
    const once = await writeIfc(model, { fileName: "canopy.ifc" });
    const twice = await writeIfc(model, { fileName: "canopy.ifc" });
    expect(new TextDecoder().decode(twice)).toBe(new TextDecoder().decode(once));
  });

  it("round-trips every hood's volume and reports a wrong one", async () => {
    const bytes = await writeIfc(model, { fileName: "canopy.ifc" });
    expect(await roundTripChecks(model, bytes)).toEqual([]);
    const geometry = await ifcGeometry(bytes);
    const expected = new Map(expectedVolumes(model).map((e) => [e.id, e]));
    for (const c of storey.canopies!) {
      const mesh = geometry.get(c.id)!;
      expect(mesh.ifcType).toBe("IfcCovering");
      expect(Math.abs(mesh.volume - expected.get(c.id)!.volume) / expected.get(c.id)!.volume).toBeLessThan(1e-3);
    }
    // The board and two consoles: three extruded quads, twelve triangles each.
    expect(geometry.get("canopy-front")!.triangles).toBe(36);
    expect(geometry.get("canopy-west")!.triangles).toBe(12);
    const shallower = parse(fixture);
    canopyOf(shallower, "canopy-front").projection = mm(200);
    expect((await roundTripChecks(shallower, bytes)).map((i) => i.id)).toEqual(["canopy-front"]);
    const thinner = parse(fixture);
    canopyOf(thinner, "canopy-front").depth = mm(150);
    expect((await roundTripChecks(thinner, bytes)).map((i) => i.id)).toEqual(["canopy-front"]);
  });

  it("keeps the canopy colour clear of every other IFC style", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const canopy = STYLES.canopy.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "canopy") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - canopy[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("canopy plan", () => {
  const groupOf = (svg: string, id: string): string =>
    svg.match(new RegExp(`<g class="canopy" data-id="${id}">[\\s\\S]*?</g>`))![0];
  const without = parse(fixture);
  without.storeys[0]!.canopies = [];

  it("draws each hood's footprint, with its id, in the canopy colour", () => {
    const svg = renderPlan(model, storey, { ids: true });
    for (const c of storey.canopies!) {
      expect(svg).toContain(`class="canopy" data-id="${c.id}"`);
      expect(svg).toContain(`>${c.id}<`);
    }
    expect(groupOf(svg, "canopy-front")).toContain(`stroke="${C.canopy}"`);
  });

  it("dashes a hood wholly above the cut", () => {
    const svg = renderPlan(model, storey, { ids: false });
    expect(groupOf(svg, "canopy-front")).toContain('stroke-dasharray="6 3"');
    expect(groupOf(svg, "canopy-front")).not.toContain(`fill="${C.canopy}"`);
  });

  it("widens the plan sheet but not the viewer's overlay", () => {
    const height = (svg: string) => Number(svg.match(/height="([\d.]+)"/)![1]);
    expect(height(renderPlan(model, storey, { ids: false }))).toBeGreaterThan(
      height(renderPlan(without, without.storeys[0]!, { ids: false })),
    );
    const overlay = renderFloor(storey).svg;
    expect(overlay).not.toContain('class="canopy"');
    expect(overlay).toBe(renderFloor(without.storeys[0]!).svg);
  });

  it("uses a plan colour the comparison skips, clear of the wall, structure and drainage colours", () => {
    expect(isIgnoredColour(C.canopy)).toBe(true);
    expect(C.canopy).not.toBe(C.wall);
    expect(C.canopy).not.toBe(C.structure);
    expect(C.canopy).not.toBe(C.drainage);
    expect(C.canopy).not.toBe(C.railing);
    expect(C.canopy).not.toBe(C.chimney);
  });

  it("matches the committed reference drawing (update with: npx vitest run -u)", async () => {
    await expect(renderPlan(model, storey, { ids: false })).toMatchFileSnapshot(
      "__snapshots__/canopy.storey-ground.plan.svg",
    );
  });
});

describe("canopy framing", () => {
  it("counts the hoods' tops and bottoms in the storey", () => {
    expect(shownHeightRange(model, () => true, false)).toEqual({ bottom: -150, top: 2400 });
    const higher = parse(fixture);
    higher.storeys[0]!.canopies!.find((c) => c.id === "canopy-front")!.bottom = mm(2300);
    expect(storeyTop(higher.storeys[0]!, new Map())).toBe(2.5);
    expect(storeySectionTop(higher.storeys[0]!, new Map())).toBe(2.5);
    expect(shownHeightRange(higher, () => true, false)!.top).toBe(2500);
  });

  it("frames the projecting boards in the plan extent", () => {
    expect(shownPlanExtent(model, () => true, false)).toEqual({ minX: -200, maxX: 6000, minY: -250, maxY: 6000 });
  });

  it("is not a roof part, so roof selection neither draws nor hides it", () => {
    expect([...roofPartIds(model)]).not.toContain("canopy-front");
    expect([...roofPartIds(parse(everyKind))]).not.toContain("canopy-east");
  });
});

describe("canopy ids, revisions and diff", () => {
  it("walks each hood once, with its storey and place, and no node for a corbel", () => {
    const nodes = idNodes(model).filter((n) => n.kind === "canopy");
    expect(nodes.map((n) => n.element.id)).toEqual(["canopy-front", "canopy-west", "canopy-porch"]);
    expect(nodes[0]).toMatchObject({
      storey: "storey-ground",
      place: { storey: "storey-ground", collection: "canopies", index: 0 },
    });
    expect(idNodes(model).map((n) => n.kind)).not.toContain("corbel");
  });

  it("adds, replaces and removes a canopy in a revision, and diffs each status", () => {
    const added = canopy("canopy-added", storey.walls[0]!, "south", mm(3000), {
      width: mm(1200),
      bottom: mm(2000),
      projection: mm(200),
      depth: mm(150),
    });
    const replacement = { ...storey.canopies![0]!, depth: mm(250) };
    const r = revise(model, [
      addTo("storey-ground", { canopies: [added] }),
      replace(replacement),
      remove("canopy-porch"),
    ]);
    const d = diffModels(model, parse(r));
    expect(d.added.map((e) => [e.id, e.kind])).toEqual([["canopy-added", "canopy"]]);
    expect(d.changed.map((e) => [e.id, e.kind])).toEqual([["canopy-front", "canopy"]]);
    expect(d.removed.map((e) => [e.id, e.kind])).toEqual([["canopy-porch", "canopy"]]);
  });
});
