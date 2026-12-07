/**
 * Beam and truss geometry, checks, plan drawing, framing, revisions and IFC entities and volumes.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import structural from "./fixtures/structural.js";
import { addTo, beam, mm, pt, remove, replace, revise, truss, type BuildingModel } from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { checkBeams, checkModel, checkTrusses } from "../src/backend/checks/model.js";
import { expectedVolumes } from "../src/backend/ifc/roundtrip.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { C } from "../src/shared/render/style.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { renderFloor, renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { storeyTop } from "../src/frontend/lib/storeys.js";
import { beamGeometry, beamSpec, beamTop, beamBottom, beamFootprint } from "../src/shared/geometry/beam.js";
import { trussGeometry, trussMembers, trussTop, trussBottom, trussVolume } from "../src/shared/geometry/truss.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { BuildingModelSchema, type Storey } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const fixture = parse(structural);
const storey = (m: BuildingModel): Storey => m.storeys[0]!;
const beamOf = (m: BuildingModel, id: string) => storey(m).beams!.find((b) => b.id === id)!;

const level = beam("beam-level", pt(mm(0), mm(1000)), pt(mm(12000), mm(1000)), {
  startTop: mm(2400),
  endTop: mm(2400),
  width: mm(200),
  depth: mm(300),
  name: "Level beam",
});
const sloped = beam("beam-sloped", pt(mm(0), mm(3000)), pt(mm(6000), mm(3000)), {
  startTop: mm(1200),
  endTop: mm(2400),
  width: mm(150),
  depth: mm(200),
  name: "Sloped beam",
});
const collar = truss("truss-a", pt(mm(9000), mm(0)), pt(mm(9000), mm(6000)), pt(mm(9000), mm(3000)), {
  baseTop: mm(0),
  apexTop: mm(2400),
  collarTop: mm(1500),
  width: mm(150),
  depth: mm(200),
  name: "Collar truss",
});

describe("beam and truss authoring", () => {
  it("builds a beam with every field and omits an absent name", () => {
    expect(level).toEqual({
      id: "beam-level",
      name: "Level beam",
      start: { x: 0, y: 1000 },
      end: { x: 12000, y: 1000 },
      startTop: 2400,
      endTop: 2400,
      width: 200,
      depth: 300,
    });
    expect(
      beam("beam-b", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), {
        startTop: mm(0),
        endTop: mm(0),
        width: mm(100),
        depth: mm(100),
      }),
    ).not.toHaveProperty("name");
  });

  it("builds a collar truss with every field and omits an absent name", () => {
    expect(collar).toEqual({
      id: "truss-a",
      name: "Collar truss",
      start: { x: 9000, y: 0 },
      end: { x: 9000, y: 6000 },
      apex: { x: 9000, y: 3000 },
      baseTop: 0,
      apexTop: 2400,
      collarTop: 1500,
      width: 150,
      depth: 200,
    });
    expect(
      truss("truss-b", pt(mm(0), mm(0)), pt(mm(6000), mm(0)), pt(mm(3000), mm(0)), {
        baseTop: mm(0),
        apexTop: mm(2400),
        collarTop: mm(1200),
        width: mm(100),
        depth: mm(100),
      }),
    ).not.toHaveProperty("name");
  });

  it("accepts beams and trusses in the schema and rejects unknown fields", () => {
    expect(BuildingModelSchema.safeParse(structural).success).toBe(true);
    const bad = structuredClone(structural) as any;
    bad.storeys[0].beams[0].height = 2400;
    expect(BuildingModelSchema.safeParse(bad).success).toBe(false);
  });
});

describe("beam geometry", () => {
  it("measures a level beam's top, bottom and volume", () => {
    const g = beamGeometry(beamSpec(level));
    expect(g.run).toBe(12000);
    expect(g.rise).toBe(0);
    expect(g.length).toBe(12000);
    expect(g.verticalDepth).toBe(300);
    expect(g.volume).toBe(12000 * 200 * 300);
    expect(g.top).toBe(2400);
    expect(g.bottom).toBe(2100);
    expect(beamTop(level)).toBe(2400);
    expect(beamBottom(level)).toBe(2100);
  });

  it("measures a sloped beam along the top face, not the plan run", () => {
    const g = beamGeometry(beamSpec(sloped));
    const length = Math.hypot(6000, 1200);
    const verticalDepth = (200 * length) / 6000;
    expect(g.run).toBe(6000);
    expect(g.rise).toBe(1200);
    expect(g.length).toBeCloseTo(length, 9);
    expect(g.verticalDepth).toBeCloseTo(verticalDepth, 9);
    expect(g.volume).toBeCloseTo(length * 150 * 200, 6);
    expect(g.top).toBe(2400);
    expect(g.bottom).toBeCloseTo(1200 - verticalDepth, 9);
  });

  it("centres the width on the plan line and includes it in the footprint", () => {
    const g = beamGeometry(beamSpec(level));
    // Eastward, so the left normal is north: the footprint is 100 mm either side of y = 1000.
    expect(g.footprint.map((p) => p.y).sort((a, b) => a - b)).toEqual([900, 900, 1100, 1100]);
    expect(g.solid.origin.y).toBe(1100);
    expect(g.solid.depth).toBe(200);
    expect(
      beamFootprint(level)
        .map((p) => p.y)
        .sort((a, b) => a - b),
    ).toEqual([900, 900, 1100, 1100]);
  });

  it("throws for a zero plan run", () => {
    const zero = beam("beam-zero", pt(mm(1000), mm(1000)), pt(mm(1000), mm(1000)), {
      startTop: mm(0),
      endTop: mm(0),
      width: mm(100),
      depth: mm(100),
    });
    expect(() => beamGeometry(beamSpec(zero))).toThrow(/zero-run/);
  });
});

describe("truss geometry", () => {
  it("derives two chord members and a collar between their top lines", () => {
    const members = trussMembers(collar);
    expect(members.map((m) => m.id)).toEqual(["truss-a#chord-start", "truss-a#chord-end", "truss-a#collar"]);
    expect(members.map((m) => m.name)).toEqual(["truss-a start chord", "truss-a end chord", "truss-a collar"]);
    expect(members[2]!.beam.start).toEqual({ x: 9000, y: 1875 });
    expect(members[2]!.beam.end).toEqual({ x: 9000, y: 4125 });
  });

  it("sums the three member volumes and keeps the collar level", () => {
    const g = trussGeometry(collar);
    const chordLength = Math.hypot(3000, 2400);
    expect(g.start.length).toBeCloseTo(chordLength, 9);
    expect(g.end.length).toBeCloseTo(chordLength, 9);
    expect(g.collar.length).toBeCloseTo(2250, 9);
    expect(g.volume).toBeCloseTo(chordLength * 150 * 200 * 2 + 2250 * 150 * 200, 6);
    expect(trussVolume(collar)).toBeCloseTo(g.volume, 6);
    expect(g.top).toBe(2400);
    expect(trussTop(collar)).toBe(2400);
    expect(g.bottom).toBeCloseTo(-((200 * chordLength) / 3000), 9);
    expect(trussBottom(collar)).toBeCloseTo(g.bottom, 9);
  });

  it("derives the collar from an asymmetric apex", () => {
    const asymmetric = truss("truss-asymmetric", pt(mm(0), mm(0)), pt(mm(6000), mm(0)), pt(mm(2000), mm(0)), {
      baseTop: mm(0),
      apexTop: mm(2400),
      collarTop: mm(1200),
      width: mm(100),
      depth: mm(100),
    });
    const g = trussGeometry(asymmetric);
    // t = 1200/2400 = 0.5: the intersections are 1000 mm and 4000 mm along the run.
    expect(g.members[2]!.beam.start).toEqual({ x: 1000, y: 0 });
    expect(g.members[2]!.beam.end).toEqual({ x: 4000, y: 0 });
    expect(g.collar.length).toBeCloseTo(3000, 9);
  });
});

describe("structural checks", () => {
  it("accepts the structural fixture", () => {
    expect(checkModel(fixture).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("reports a beam with no plan run", () => {
    const m = parse(structural);
    m.storeys[0]!.beams!.push(
      beam("beam-zero", pt(mm(500), mm(500)), pt(mm(500), mm(500)), {
        startTop: mm(0),
        endTop: mm(0),
        width: mm(100),
        depth: mm(100),
      }),
    );
    expect(checkBeams(m)).toEqual([
      { level: "ERROR", id: "beam-zero", message: "beam has no plan run, so its width has no direction" },
    ]);
  });

  it("reports a zero-span truss", () => {
    const m = parse(structural);
    m.storeys[0]!.trusses = [
      truss("truss-zero", pt(mm(1000), mm(1000)), pt(mm(1000), mm(1000)), pt(mm(1000), mm(1000)), {
        baseTop: mm(0),
        apexTop: mm(2400),
        collarTop: mm(1200),
        width: mm(100),
        depth: mm(100),
      }),
    ];
    expect(checkTrusses(m)).toEqual([
      { level: "ERROR", id: "truss-zero", message: "truss has no span between its feet" },
    ]);
  });

  it("reports an apex off the line and outside the feet", () => {
    const off = parse(structural);
    off.storeys[0]!.trusses![0]!.apex = pt(mm(9020), mm(1500));
    expect(checkTrusses(off).map((i) => i.message)).toEqual(["its apex is not on the start–end line"]);
    const outside = parse(structural);
    outside.storeys[0]!.trusses![0]!.apex = pt(mm(9000), mm(7000));
    expect(checkTrusses(outside).map((i) => i.message)).toEqual(["its apex is not between its feet"]);
  });

  it("reports a flat truss and a collar with no room", () => {
    const flat = parse(structural);
    flat.storeys[0]!.trusses![0]!.apexTop = mm(0);
    expect(checkTrusses(flat).map((i) => i.message)).toEqual(["its apex is not above its feet"]);
    const above = parse(structural);
    above.storeys[0]!.trusses![0]!.collarTop = mm(2500);
    expect(checkTrusses(above).map((i) => i.message)).toEqual(["its collar is above the apex"]);
    const equal = parse(structural);
    equal.storeys[0]!.trusses![0]!.collarTop = mm(2400);
    expect(checkTrusses(equal).map((i) => i.message)).toEqual(["the collar leaves no room between the chords"]);
    const low = parse(structural);
    low.storeys[0]!.trusses![0]!.collarTop = mm(200);
    expect(checkTrusses(low).map((i) => i.message)).toEqual(["its collar is at or below its feet"]);
  });
});

describe("structural plan", () => {
  it("draws a beam and a truss group, using solid where the cut meets them", () => {
    const svg = renderPlan(fixture, storey(fixture), { ids: true });
    expect(svg).toContain('class="beam" data-id="beam-level"');
    expect(svg).toContain('class="beam" data-id="beam-sloped"');
    expect(svg).toContain('class="truss" data-id="truss-a"');
    expect(svg).toContain(">truss-a<");
    expect(svg).toContain('stroke-dasharray="6 3"');
    expect(svg).toContain(`fill="${C.structure}"`);
  });

  it("widens the sheet to hold a member's width but leaves the viewer overlay alone", () => {
    const outlying = parse(structural);
    outlying.storeys[0]!.beams!.push(
      beam("beam-outlying", pt(mm(-1000), mm(2000)), pt(mm(-1000), mm(4000)), {
        startTop: mm(0),
        endTop: mm(0),
        width: mm(200),
        depth: mm(100),
      }),
    );
    const without = parse(structural);
    delete without.storeys[0]!.beams;
    delete without.storeys[0]!.trusses;
    const width = (m: BuildingModel) => Number(renderPlan(m, storey(m), { ids: false }).match(/width="(\d+)"/)![1]);
    expect(width(outlying)).toBeGreaterThan(width(fixture));
    expect(width(fixture)).toBe(width(without));
    // renderFloor and renderWallTops share makeView with the sheet but leave structure out.
    expect(renderFloor(storey(fixture)).svg).toBe(renderFloor(storey(without)).svg);
    expect(renderWallTops(storey(fixture)).svg).toBe(renderWallTops(storey(without)).svg);
  });

  it("uses a plan colour the comparison skips and the wall colour it does not", () => {
    expect(isIgnoredColour(C.structure)).toBe(true);
    expect(C.structure).not.toBe(C.wall);
  });

  it("matches the committed reference drawing (update with: npx vitest run -u)", async () => {
    await expect(renderPlan(fixture, storey(fixture), { ids: false })).toMatchFileSnapshot(
      "__snapshots__/structural.storey-structural.plan.svg",
    );
  });
});

describe("structural framing", () => {
  it("counts the truss in the storey top", () => {
    expect(storeyTop(storey(fixture), new Map())).toBe(2.4);
  });

  it("includes member widths and undersides in the shown bounds", () => {
    expect(shownPlanExtent(fixture, () => true, false)).toEqual({ minX: 0, maxX: 12000, minY: 0, maxY: 6000 });
    const outlying = parse(structural);
    outlying.storeys[0]!.beams!.push(
      beam("beam-outlying", pt(mm(-1000), mm(2000)), pt(mm(-1000), mm(4000)), {
        startTop: mm(0),
        endTop: mm(0),
        width: mm(200),
        depth: mm(100),
      }),
    );
    expect(shownPlanExtent(outlying, () => true, false)!.minX).toBe(-1100);
    const range = shownHeightRange(fixture, () => true, false)!;
    expect(range.top).toBe(2400);
    expect(range.bottom).toBeCloseTo(-((200 * Math.hypot(3000, 2400)) / 3000), 6);
  });
});

describe("structural revisions and diff", () => {
  it("adds, replaces and removes a beam and a truss", () => {
    const added = beam("beam-added", pt(mm(0), mm(5000)), pt(mm(6000), mm(5000)), {
      startTop: mm(0),
      endTop: mm(0),
      width: mm(100),
      depth: mm(100),
    });
    const replacement = { ...beamOf(fixture, "beam-level"), depth: mm(400) };
    const r = revise(fixture, [
      addTo("storey-structural", { beams: [added] }),
      replace(replacement),
      remove("truss-a"),
    ]);
    const d = diffModels(fixture, parse(r));
    expect(d.added.map((e) => [e.id, e.kind])).toEqual([["beam-added", "beam"]]);
    expect(d.changed.map((e) => [e.id, e.kind])).toEqual([["beam-level", "beam"]]);
    expect(d.removed.map((e) => [e.id, e.kind])).toEqual([["truss-a", "truss"]]);
  });
});

describe("structural IFC", () => {
  it("writes beams, a truss assembly and its three members", async () => {
    const text = new TextDecoder().decode(await writeIfc(fixture, { fileName: "structural.ifc" }));
    expect(text.match(/=IFCBEAM\(/g)).toHaveLength(2);
    expect(text.match(/=IFCELEMENTASSEMBLY\(/g)).toHaveLength(1);
    expect(text.match(/=IFCMEMBER\(/g)).toHaveLength(3);
    expect(text).toContain("'beam-level'");
    expect(text).toContain("'truss-a',.SITE.,.TRUSS.");
    expect(text.match(/'truss-a'/g)).toHaveLength(4); // the assembly and three members
    expect(text).toContain("'truss-a start chord'");
    expect(text).toContain("'truss-a end chord'");
    expect(text).toContain("'truss-a collar'");
    expect(text).toContain(".RAFTER.");
    expect(text).toContain(".COLLAR.");
  });

  it("round-trips the beams and the truss's summed volume", async () => {
    expect(await roundTripChecks(fixture, await writeIfc(fixture, { fileName: "structural.ifc" }))).toEqual([]);
  });

  it("expects each beam's and the truss's volume under its id", () => {
    const byId = new Map(expectedVolumes(fixture).map((e) => [e.id, e]));
    expect(byId.get("beam-level")).toEqual({
      id: "beam-level",
      volume: beamGeometry(beamSpec(level)).volume,
      what: "beam",
    });
    expect(byId.get("truss-a")).toEqual({
      id: "truss-a",
      volume: trussVolume(collar),
      what: "truss (two top chords and collar)",
    });
  });

  it("keeps the structure colour clear of every other IFC style", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const structure = STYLES.structure.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "structure") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - structure[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("the example cottage's demo truss", () => {
  const attic = cottage.storeys.find((s) => s.id === "storey-attic")!;

  it("sits in the middle of the attic, under the ridge, with its collar at ceiling height", () => {
    const t = attic.trusses![0]!;
    expect(t.id).toBe("truss-attic");
    expect([t.start.x, t.end.x, t.apex.x]).toEqual([4000, 4000, 4000]);
    expect([t.start.y, t.end.y, t.apex.y]).toEqual([0, 6000, 3000]);
    expect(t.apexTop).toBe(2200);
    expect(t.collarTop).toBe(1800);
    expect(t.baseTop).toBe(0);
    expect(checkModel(cottage).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("draws on the attic plan and frames a taller truss to its apex", () => {
    const plan = renderPlan(cottage, attic, { ids: true });
    expect(plan).toContain('class="truss" data-id="truss-attic"');
    expect(plan).toContain(">truss-attic<");
    // The attic's gable walls already reach the ridge, so raise the demo truss to show that the
    // truss's own apex joins the framed height.
    const taller = parse(cottage);
    const t = taller.storeys.find((s) => s.id === attic.id)!.trusses![0]!;
    t.apexTop = mm(3000);
    t.collarTop = mm(2000);
    const range = shownHeightRange(taller, (id) => id === attic.id, false)!;
    expect(range.top).toBe(attic.elevation + 3000);
  });

  it("round-trips through IFC with the truss's summed volume", async () => {
    expect(await roundTripChecks(cottage, await writeIfc(cottage, { fileName: "cottage.ifc" }))).toEqual([]);
  });
});
