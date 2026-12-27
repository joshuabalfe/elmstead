/** The shared surround geometry against hand-computed values, on the surround fixture's walls. */
import { describe, expect, it } from "vitest";
import {
  SURROUND_EMBED,
  surroundBottom,
  surroundFootprint,
  surroundGeometry,
  surroundTop,
} from "../src/shared/geometry/surround.js";
import { addTo, mm, remove, replace, revise, surround } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { idNodes } from "../src/shared/schema/ids.js";
import { expectedVolumes, ifcGeometry, roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { C } from "../src/shared/render/style.js";
import { renderFloor, renderPlan } from "../src/shared/render/plan.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { roofPartIds, storeyTop } from "../src/frontend/lib/storeys.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import fixture from "./fixtures/surround.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const model = parse(fixture);
const storey = model.storeys[0]!;
const wallOf = (id: string) => storey.walls.find((w) => w.id === id)!;
const surroundOf = (id: string) => storey.surrounds!.find((s) => s.id === id)!;

describe("surroundGeometry", () => {
  it("derives a U of two jambs and a head at the floor, embedded into the wall", () => {
    const g = surroundGeometry(wallOf("wall-south"), surroundOf("surround-front"));
    expect(g.side).toBe("right");
    expect(g.boxes.map((b) => b.along)).toEqual([
      [800, 1000],
      [2000, 2200],
      [800, 2200],
    ]);
    expect(g.boxes.map((b) => b.up)).toEqual([
      [0, 2100],
      [0, 2100],
      [2100, 2300],
    ]);
    // The south wall's line is its outside face: 20 mm in, 20 mm proud.
    for (const b of g.boxes) expect(b.across).toEqual([-20, SURROUND_EMBED]);
    expect(g.top).toBe(2300);
    expect(g.bottom).toBe(0);
  });

  it("sums the non-overlapping boxes into the volume", () => {
    const g = surroundGeometry(wallOf("wall-south"), surroundOf("surround-front"));
    expect(g.volume).toBe((2 * 200 * 2100 + 1400 * 200) * 40);
  });

  it("derives a full ring above the floor", () => {
    const g = surroundGeometry(wallOf("wall-west"), surroundOf("surround-west"));
    expect(g.boxes.map((b) => b.up)).toEqual([
      [900, 2100],
      [900, 2100],
      [2100, 2300],
      [700, 900],
    ]);
    expect(g.boxes[3]!.along).toEqual([800, 2400]);
    expect(g.volume).toBe((2 * 200 * 1200 + 1600 * 200 + 1600 * 200) * 40);
    expect(g.top).toBe(2300);
    expect(g.bottom).toBe(700);
  });

  it("stands a left-face band out to the left of its wall", () => {
    const g = surroundGeometry(wallOf("wall-porch"), surroundOf("surround-porch"));
    expect(g.side).toBe("left");
    // The porch's body is to its right, so its left face is the wall line: 20 mm in, 20 mm out.
    for (const b of g.boxes) expect(b.across).toEqual([-SURROUND_EMBED, 20]);
  });

  it("gives the outer plan rectangle as the footprint", () => {
    expect(surroundFootprint(wallOf("wall-south"), surroundOf("surround-front"))).toEqual([
      { x: 800, y: 20 },
      { x: 2200, y: 20 },
      { x: 2200, y: -20 },
      { x: 800, y: -20 },
    ]);
    // The west wall runs south from (0, 4800): along becomes -y, across becomes +x.
    expect(surroundFootprint(wallOf("wall-west"), surroundOf("surround-west"))).toEqual([
      { x: 20, y: 4000 },
      { x: 20, y: 2400 },
      { x: -20, y: 2400 },
      { x: -20, y: 4000 },
    ]);
  });

  it("tops and bottoms match the geometry", () => {
    expect(surroundTop(surroundOf("surround-front"))).toBe(2300);
    expect(surroundBottom(surroundOf("surround-front"))).toBe(0);
    expect(surroundTop(surroundOf("surround-west"))).toBe(2300);
    expect(surroundBottom(surroundOf("surround-west"))).toBe(700);
  });
});

describe("surround ids, revisions and diff", () => {
  it("walks each band once, with its storey and place, and no node for a strip", () => {
    const nodes = idNodes(model).filter((n) => n.kind === "surround");
    expect(nodes.map((n) => n.element.id)).toEqual(["surround-front", "surround-west", "surround-porch"]);
    expect(nodes[0]).toMatchObject({
      storey: "storey-ground",
      place: { storey: "storey-ground", collection: "surrounds", index: 0 },
    });
    expect(idNodes(model).map((n) => n.kind)).not.toContain("strip");
  });

  it("adds, replaces and removes a surround in a revision, and diffs each status", () => {
    const added = surround("surround-added", storey.walls[0]!, "south", mm(3000), {
      width: mm(1200),
      height: mm(2000),
      proud: mm(20),
      bandWidth: mm(150),
    });
    const replacement = { ...storey.surrounds![0]!, proud: mm(30) };
    const r = revise(model, [
      addTo("storey-ground", { surrounds: [added] }),
      replace(replacement),
      remove("surround-porch"),
    ]);
    const d = diffModels(model, parse(r));
    expect(d.added.map((e) => [e.id, e.kind])).toEqual([["surround-added", "surround"]]);
    expect(d.changed.map((e) => [e.id, e.kind])).toEqual([["surround-front", "surround"]]);
    expect(d.removed.map((e) => [e.id, e.kind])).toEqual([["surround-porch", "surround"]]);
  });
});

describe("surround IFC", () => {
  const surroundOf = (m: BuildingModel, id: string) => m.storeys[0]!.surrounds!.find((s) => s.id === id)!;

  it("writes one IfcCovering MOLDING per band, with its id and name, in its storey, covering its wall", async () => {
    const text = new TextDecoder().decode(await writeIfc(model, { fileName: "surround.ifc" }));
    expect(text.match(/=IFCCOVERING\([^\n]*\.MOLDING\./g)).toHaveLength(3);
    for (const id of ["surround-front", "surround-west", "surround-porch"]) expect(text).toContain(`'${id}'`);
    expect(text).toContain("'Door architrave'");
    const ref = (id: string) => text.match(new RegExp(`(#\\d+)=IFCCOVERING\\([^\\n]*'${id}'`))![1]!;
    const rel = [...text.matchAll(/=IFCRELCONTAINEDINSPATIALSTRUCTURE\([^\n]*\(([^)]*)\),(#\d+)\);/g)].find((m) =>
      m[1]!.split(",").includes(ref("surround-front")),
    )!;
    expect(text.match(new RegExp(`${rel[2]}=IFCBUILDINGSTOREY\\([^\\n]*`))![0]).toContain("'Ground floor'");
    const covers = [...text.matchAll(/=IFCRELCOVERSBLDGELEMENTS\([^\n]*,(#\d+),\((#\d+)\)\);/g)].map((m) => [
      m[1]!,
      m[2]!,
    ]);
    const wallRef = text.match(/(#\d+)=IFCWALL\([^\n]*'wall-south'/)![1]!;
    expect(covers).toContainEqual([wallRef, ref("surround-front")]);
  });

  it("writes the same bytes twice", async () => {
    const once = await writeIfc(model, { fileName: "surround.ifc" });
    const twice = await writeIfc(model, { fileName: "surround.ifc" });
    expect(new TextDecoder().decode(twice)).toBe(new TextDecoder().decode(once));
  });

  it("round-trips every band's volume and reports a wrong one", async () => {
    const bytes = await writeIfc(model, { fileName: "surround.ifc" });
    expect(await roundTripChecks(model, bytes)).toEqual([]);
    const geometry = await ifcGeometry(bytes);
    const expected = new Map(expectedVolumes(model).map((e) => [e.id, e]));
    for (const s of storey.surrounds!) {
      const mesh = geometry.get(s.id)!;
      expect(mesh.ifcType).toBe("IfcCovering");
      expect(Math.abs(mesh.volume - expected.get(s.id)!.volume) / expected.get(s.id)!.volume).toBeLessThan(1e-3);
    }
    // A U is three boxes, a ring four: twelve triangles each.
    expect(geometry.get("surround-front")!.triangles).toBe(36);
    expect(geometry.get("surround-west")!.triangles).toBe(48);
    const lessProud = parse(fixture);
    surroundOf(lessProud, "surround-front").proud = mm(10);
    expect((await roundTripChecks(lessProud, bytes)).map((i) => i.id)).toEqual(["surround-front"]);
    const narrower = parse(fixture);
    surroundOf(narrower, "surround-front").bandWidth = mm(150);
    expect((await roundTripChecks(narrower, bytes)).map((i) => i.id)).toEqual(["surround-front"]);
  });

  it("keeps the surround colour clear of every other IFC style", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const surround = STYLES.surround.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "surround") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - surround[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("surround plan", () => {
  const groupOf = (svg: string, id: string): string =>
    svg.match(new RegExp(`<g class="surround" data-id="${id}">[\\s\\S]*?</g>`))![0];
  const without = parse(fixture);
  without.storeys[0]!.surrounds = [];

  it("draws each band's strips, with its id, in the surround colour", () => {
    const svg = renderPlan(model, storey, { ids: true });
    for (const s of storey.surrounds!) {
      expect(svg).toContain(`class="surround" data-id="${s.id}"`);
      expect(svg).toContain(`>${s.id}<`);
    }
    expect(groupOf(svg, "surround-front")).toContain(`fill="${C.surround}"`);
  });

  it("draws jambs solid at the cut and the head dashed above it", () => {
    const svg = renderPlan(model, storey, { ids: false });
    const g = groupOf(svg, "surround-front");
    expect(g).toContain(`fill="${C.surround}"`);
    expect(g).toContain('stroke-dasharray="6 3"');
    // The ring's bottom band is at the cut too; the porch U's head is above it.
    expect(groupOf(svg, "surround-west")).toContain(`fill="${C.surround}"`);
  });

  it("widens the plan sheet but not the viewer's overlay", () => {
    const height = (svg: string) => Number(svg.match(/height="([\d.]+)"/)![1]);
    expect(height(renderPlan(model, storey, { ids: false }))).toBeGreaterThan(
      height(renderPlan(without, without.storeys[0]!, { ids: false })),
    );
    const overlay = renderFloor(storey).svg;
    expect(overlay).not.toContain('class="surround"');
    expect(overlay).toBe(renderFloor(without.storeys[0]!).svg);
  });

  it("uses a plan colour the comparison skips, clear of the wall, structure and canopy colours", () => {
    expect(isIgnoredColour(C.surround)).toBe(true);
    expect(C.surround).not.toBe(C.wall);
    expect(C.surround).not.toBe(C.structure);
    expect(C.surround).not.toBe(C.drainage);
    expect(C.surround).not.toBe(C.railing);
    expect(C.surround).not.toBe(C.chimney);
    expect(C.surround).not.toBe(C.canopy);
  });

  it("matches the committed reference drawing (update with: npx vitest run -u)", async () => {
    await expect(renderPlan(model, storey, { ids: false })).toMatchFileSnapshot(
      "__snapshots__/surround.storey-ground.plan.svg",
    );
  });
});

describe("surround framing", () => {
  it("counts the bands' tops and bottoms in the storey", () => {
    expect(shownHeightRange(model, () => true, false)!.bottom).toBe(-150);
    const higher = parse(fixture);
    higher.storeys[0]!.surrounds!.find((s) => s.id === "surround-front")!.height = mm(2300);
    expect(storeyTop(higher.storeys[0]!, new Map())).toBe(2.5);
    expect(shownHeightRange(higher, () => true, false)!.top).toBe(2500);
  });

  it("frames the proud bands in the plan extent", () => {
    expect(shownPlanExtent(model, () => true, false)).toEqual({ minX: -20, maxX: 6000, minY: -20, maxY: 6150 });
  });

  it("is not a roof part, so roof selection neither draws nor hides it", () => {
    expect([...roofPartIds(model)]).not.toContain("surround-front");
  });
});
