/**
 * Gutter and downpipe geometry, checks (including the outlet link), plan drawing, framing,
 * revisions, IFC entities, volumes and the example cottage's demo.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import rainwater from "./fixtures/rainwater.js";
import {
  addTo,
  door,
  doorway,
  downpipe,
  gutter,
  mm,
  pt,
  remove,
  replace,
  revise,
  window as wallWindow,
  type BuildingModel,
} from "../src/backend/model/index.js";
import { diffModels } from "../src/shared/diff/index.js";
import { checkDownpipes, checkGutters, checkModel, checkOutlets } from "../src/backend/checks/model.js";
import {
  expectedVolumes,
  ifcGeometry,
  meshedSides,
  polygonAreaRatio,
  roundTripChecks,
} from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { C } from "../src/shared/render/style.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { renderFloor, renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { storeyTop } from "../src/frontend/lib/storeys.js";
import {
  downpipeBottom,
  downpipeFootprint,
  downpipeGeometry,
  downpipeSpec,
  downpipeTop,
} from "../src/shared/geometry/downpipe.js";
import {
  gutterBottom,
  gutterFootprint,
  gutterGeometry,
  gutterSectionArea,
  gutterSpec,
  gutterTop,
} from "../src/shared/geometry/gutter.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { isWallOpening } from "../src/shared/schema/openings.js";
import { BuildingModelSchema, type Storey } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const fixture = parse(rainwater);
const ground = (m: BuildingModel): Storey => m.storeys.find((s) => s.id === "storey-ground")!;
const upper = (m: BuildingModel): Storey => m.storeys.find((s) => s.id === "storey-upper")!;
const gutterOf = (m: BuildingModel) => upper(m).gutters![0]!;
const pipeOf = (m: BuildingModel) => ground(m).downpipes![0]!;
const holeOf = (m: BuildingModel) =>
  upper(m)
    .openings.filter(isWallOpening)
    .find((o) => o.id === "hole-parapet")!;
const messages = (issues: { message: string }[]) => issues.map((i) => i.message);

/** The fixture as raw JSON, for tests that break the schema on purpose. */
interface RawModel {
  storeys: { gutters?: Record<string, unknown>[]; downpipes?: Record<string, unknown>[] }[];
}
const rawModel = (): RawModel => structuredClone(rainwater) as unknown as RawModel;

describe("rainwater authoring", () => {
  const g = gutter("gutter-a", pt(mm(0), mm(0)), pt(mm(6000), mm(0)), {
    startBase: mm(450),
    endBase: mm(400),
    width: mm(120),
    depth: mm(100),
    thickness: mm(3),
    outletId: "hole-a",
    name: "Gutter A",
  });
  const p = downpipe("pipe-a", pt(mm(-60), mm(2000)), {
    top: mm(4850),
    bottom: mm(-100),
    diameter: mm(68),
    thickness: mm(2),
    outletId: "hole-a",
    name: "Pipe A",
  });

  it("builds a gutter with every field, and omits an absent name and outlet", () => {
    expect(g).toEqual({
      id: "gutter-a",
      name: "Gutter A",
      start: { x: 0, y: 0 },
      end: { x: 6000, y: 0 },
      startBase: 450,
      endBase: 400,
      width: 120,
      depth: 100,
      thickness: 3,
      outletId: "hole-a",
    });
    const bare = gutter("gutter-b", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), {
      startBase: mm(0),
      endBase: mm(0),
      width: mm(100),
      depth: mm(80),
      thickness: mm(2),
    });
    expect(bare).not.toHaveProperty("name");
    expect(bare).not.toHaveProperty("outletId");
  });

  it("builds a downpipe that reaches below its storey, and omits an absent name and outlet", () => {
    expect(p).toEqual({
      id: "pipe-a",
      name: "Pipe A",
      at: { x: -60, y: 2000 },
      top: 4850,
      bottom: -100,
      diameter: 68,
      thickness: 2,
      outletId: "hole-a",
    });
    const bare = downpipe("pipe-b", pt(mm(0), mm(0)), {
      top: mm(2000),
      bottom: mm(0),
      diameter: mm(68),
      thickness: mm(2),
    });
    expect(bare).not.toHaveProperty("name");
    expect(bare).not.toHaveProperty("outletId");
  });

  it("makes a doorway at the floor, or above it when given a sill height", () => {
    const wall = upper(fixture).walls[0]!;
    expect(doorway("doorway-a", wall, mm(0), { width: mm(900), height: mm(2100) })).toMatchObject({
      doorway: true,
      sillHeight: 0,
    });
    const hole = doorway("hole-b", wall, mm(0), { width: mm(100), height: mm(100), sillHeight: mm(450) });
    expect(hole).toMatchObject({ kind: "door", doorway: true, sillHeight: 450 });
    expect(hole).not.toHaveProperty("componentId");
    expect(hole).not.toHaveProperty("swing");
  });

  it("accepts gutters, downpipes and a raised doorway", () => {
    expect(BuildingModelSchema.safeParse(rainwater).success).toBe(true);
    const below = rawModel();
    below.storeys[0]!.downpipes![0]!.bottom = -200;
    expect(BuildingModelSchema.safeParse(below).success).toBe(true);
  });

  it.each([
    ["an unknown gutter field", (m: RawModel) => (m.storeys[1]!.gutters![0]!.slope = 2), "storeys.1.gutters.0"],
    [
      "a missing gutter thickness",
      (m: RawModel) => delete m.storeys[1]!.gutters![0]!.thickness,
      "storeys.1.gutters.0.thickness",
    ],
    ["a zero gutter depth", (m: RawModel) => (m.storeys[1]!.gutters![0]!.depth = 0), "storeys.1.gutters.0.depth"],
    [
      "a fractional gutter height",
      (m: RawModel) => (m.storeys[1]!.gutters![0]!.startBase = 600.5),
      "storeys.1.gutters.0.startBase",
    ],
    [
      "a missing downpipe diameter",
      (m: RawModel) => delete m.storeys[0]!.downpipes![0]!.diameter,
      "storeys.0.downpipes.0.diameter",
    ],
    [
      "a fractional downpipe diameter",
      (m: RawModel) => (m.storeys[0]!.downpipes![0]!.diameter = 68.5),
      "storeys.0.downpipes.0.diameter",
    ],
  ])("rejects %s, at the field", (_name, mutate, path) => {
    const m = rawModel();
    mutate(m);
    const result = BuildingModelSchema.safeParse(m);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((i) => i.path.join("."))).toContain(path);
  });
});

describe("gutter geometry", () => {
  const g = gutterOf(fixture);

  it("measures the run, the fall, the section and the volume", () => {
    const geometry = gutterGeometry(gutterSpec(g));
    expect(geometry.run).toBe(10000);
    expect(geometry.fall).toBe(50);
    expect(geometry.length).toBeCloseTo(Math.hypot(10000, 50), 9);
    // 120 × 100 outside less the 114 × 97 channel.
    expect(gutterSectionArea(g)).toBe(942);
    expect(geometry.area).toBe(942);
    expect(geometry.volume).toBeCloseTo(942 * Math.hypot(10000, 50), 6);
    expect(geometry.top).toBe(480);
    expect(geometry.bottom).toBe(330);
    expect(gutterTop(g)).toBe(480);
    expect(gutterBottom(g)).toBe(330);
  });

  it("extrudes the U section along the run, square to it", () => {
    const { solid } = gutterGeometry(gutterSpec(g));
    expect(solid.origin).toEqual({ x: 1000, y: 260, z: 380 });
    expect(solid.depth).toBeCloseTo(Math.hypot(10000, 50), 9);
    expect(solid.outline).toHaveLength(8);
    const [x, y, z] = [solid.x, solid.y, solid.z];
    const dot = (a: typeof x, b: typeof x) => a.x * b.x + a.y * b.y + a.z * b.z;
    for (const axis of [x, y, z]) expect(dot(axis, axis)).toBeCloseTo(1, 9);
    expect(dot(x, y)).toBeCloseTo(0, 9);
    expect(dot(y, z)).toBeCloseTo(0, 9);
    // The run falls, so Z points a little down along it.
    expect(z.x).toBeGreaterThan(0.99);
    expect(z.z).toBeLessThan(0);
  });

  it("centres the width on the plan line and includes it in the footprint", () => {
    const geometry = gutterGeometry(gutterSpec(g));
    expect(geometry.footprint.map((p) => p.y).sort((a, b) => a - b)).toEqual([200, 200, 320, 320]);
    expect(
      gutterFootprint(g)
        .map((p) => p.y)
        .sort((a, b) => a - b),
    ).toEqual([200, 200, 320, 320]);
  });

  it("keeps a level gutter's length equal to its plan run", () => {
    const level = { ...gutterSpec(g), endBase: g.startBase };
    const geometry = gutterGeometry(level);
    expect(geometry.length).toBe(10000);
    expect(geometry.fall).toBe(0);
  });

  it("throws for a zero plan run", () => {
    const zero = { ...gutterSpec(g), end: gutterSpec(g).start };
    expect(() => gutterGeometry(zero)).toThrow(/zero-run/);
  });
});

describe("downpipe geometry", () => {
  const d = pipeOf(fixture);

  it("measures the length, the bore and the volume", () => {
    const geometry = downpipeGeometry(downpipeSpec(d));
    expect(geometry.length).toBe(3060);
    expect(geometry.outerRadius).toBe(34);
    expect(geometry.innerRadius).toBe(32);
    expect(geometry.area).toBeCloseTo(Math.PI * (34 * 34 - 32 * 32), 9);
    expect(geometry.volume).toBeCloseTo(Math.PI * 132 * 3060, 6);
  });

  it("gives its plan bounding square and its heights, whichever way up the numbers run", () => {
    expect(
      downpipeFootprint(d)
        .map((p) => [p.x, p.y] as const)
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    ).toEqual([
      [10966, -74],
      [10966, -6],
      [11034, -74],
      [11034, -6],
    ]);
    expect([downpipeTop(d), downpipeBottom(d)]).toEqual([3060, 0]);
    expect([
      downpipeTop({ ...d, top: mm(0), bottom: mm(500) }),
      downpipeBottom({ ...d, top: mm(0), bottom: mm(500) }),
    ]).toEqual([500, 0]);
  });
});

describe("rainwater checks", () => {
  it("accepts the rainwater fixture and the example cottage", () => {
    expect(checkModel(fixture).filter((i) => i.level === "ERROR")).toEqual([]);
    expect(checkModel(parse(cottage)).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("reports a gutter with no run, one that rises to its outlet, and a wall that leaves no channel", () => {
    const zero = parse(rainwater);
    gutterOf(zero).end = { ...gutterOf(zero).start };
    expect(checkGutters(zero).map((i) => i.message)).toContain("gutter has no plan run, so its width has no direction");
    const rising = parse(rainwater);
    gutterOf(rising).endBase = mm(400);
    expect(messages(checkGutters(rising))).toEqual(["gutter rises towards its outlet at its end"]);
    const level = parse(rainwater);
    gutterOf(level).endBase = gutterOf(level).startBase;
    expect(checkGutters(level)).toEqual([]);
    const thick = parse(rainwater);
    gutterOf(thick).thickness = mm(60);
    expect(messages(checkGutters(thick))).toEqual(["its wall thickness leaves no channel"]);
    const deep = parse(rainwater);
    gutterOf(deep).thickness = mm(100);
    expect(messages(checkGutters(deep))).toEqual(["its wall thickness leaves no channel"]);
  });

  it("reports a downpipe with no length and a wall that leaves no bore", () => {
    const inverted = parse(rainwater);
    pipeOf(inverted).top = mm(0);
    expect(messages(checkDownpipes(inverted))).toEqual(["downpipe has no length: top is not above bottom"]);
    const thick = parse(rainwater);
    pipeOf(thick).thickness = mm(34);
    expect(messages(checkDownpipes(thick))).toEqual(["its wall thickness leaves no bore"]);
  });

  it("reports an id a gutter or downpipe shares with another element", () => {
    const wall = parse(rainwater);
    gutterOf(wall).id = "wall-parapet";
    expect(checkModel(wall).filter((i) => i.id === "wall-parapet" && /wall and a gutter/.test(i.message))).toHaveLength(
      1,
    );
    const pair = parse(rainwater);
    pipeOf(pair).id = "gutter-front";
    expect(checkModel(pair).filter((i) => /downpipe and a gutter/.test(i.message))).toHaveLength(1);
  });

  it("checks nothing against an opening when no outlet is named", () => {
    const m = parse(rainwater);
    delete gutterOf(m).outletId;
    delete pipeOf(m).outletId;
    gutterOf(m).end = pt(mm(5000), mm(5000));
    pipeOf(m).at = pt(mm(5000), mm(-5000));
    expect(checkOutlets(m)).toEqual([]);
  });

  it("reports an outlet that does not exist, is not a hole, or is on another storey", () => {
    const unknown = parse(rainwater);
    gutterOf(unknown).outletId = "ghost";
    pipeOf(unknown).outletId = "ghost";
    expect(messages(checkOutlets(unknown))).toEqual([
      "its outlet ghost does not exist",
      "its outlet ghost does not exist",
    ]);
    const notHole = parse(rainwater);
    upper(notHole).openings.push(
      door("door-x", upper(notHole).walls[0]!, mm(500), { width: mm(500), height: mm(600) }),
    );
    gutterOf(notHole).outletId = "door-x";
    pipeOf(notHole).outletId = "door-x";
    expect(messages(checkOutlets(notHole))).toEqual([
      "its outlet door-x is not a hole (a doorway)",
      "its outlet door-x is not a hole (a doorway)",
    ]);
    const wrongStorey = parse(rainwater);
    ground(wrongStorey).gutters = [gutterOf(wrongStorey)];
    delete upper(wrongStorey).gutters;
    expect(messages(checkOutlets(wrongStorey))).toEqual(["its outlet hole-parapet is not on its storey"]);
  });

  it("reports a roof window named as an outlet as not a hole, not as missing", () => {
    const m = parse(rainwater);
    upper(m).openings.push({
      kind: "roofWindow",
      id: "roof-window-x",
      roofPlaneId: "plane-x",
      offsetAlongEaves: mm(0),
      offsetUpSlope: mm(0),
      width: mm(500),
      height: mm(500),
    });
    gutterOf(m).outletId = "roof-window-x";
    pipeOf(m).outletId = "roof-window-x";
    expect(messages(checkOutlets(m))).toEqual([
      "its outlet roof-window-x is not a hole (a doorway)",
      "its outlet roof-window-x is not a hole (a doorway)",
    ]);
  });

  it("reports a gutter that has moved from its hole, or whose hole is below its floor or above its top", () => {
    const moved = parse(rainwater);
    gutterOf(moved).end = pt(mm(10000), mm(260));
    expect(messages(checkOutlets(moved))).toEqual(["it does not reach its outlet hole-parapet"]);
    const awayFromWall = parse(rainwater);
    gutterOf(awayFromWall).end = pt(mm(11000), mm(2000));
    expect(messages(checkOutlets(awayFromWall))).toEqual(["it does not reach its outlet hole-parapet"]);
    const below = parse(rainwater);
    holeOf(below).sillHeight = mm(300);
    expect(messages(checkOutlets(below))).toEqual(["its outlet hole-parapet is below its floor"]);
    const above = parse(rainwater);
    holeOf(above).sillHeight = mm(500);
    holeOf(above).height = mm(100);
    pipeOf(above).top = mm(3300); // keep the pipe reaching the raised sill, so only the gutter is wrong
    expect(messages(checkOutlets(above))).toEqual(["its outlet hole-parapet is above its top"]);
  });

  it("accepts a hole whose sill is exactly at the gutter's floor or exactly at its top", () => {
    const { endBase, thickness, depth } = gutterOf(fixture);
    const atFloor = parse(rainwater);
    holeOf(atFloor).sillHeight = mm(endBase + thickness);
    expect(checkOutlets(atFloor)).toEqual([]);
    const atTop = parse(rainwater);
    holeOf(atTop).sillHeight = mm(endBase + depth);
    pipeOf(atTop).top = mm(3140); // reaches the raised sill too
    expect(checkOutlets(atTop)).toEqual([]);
  });

  it("reports a wall window named as an outlet as not a hole", () => {
    const m = parse(rainwater);
    upper(m).openings.push(
      wallWindow("window-x", upper(m).walls[0]!, mm(500), { width: mm(500), height: mm(500), sillHeight: mm(300) }),
    );
    gutterOf(m).outletId = "window-x";
    pipeOf(m).outletId = "window-x";
    expect(messages(checkOutlets(m))).toEqual([
      "its outlet window-x is not a hole (a doorway)",
      "its outlet window-x is not a hole (a doorway)",
    ]);
  });

  it("leaves a hole on a missing or zero-length wall to the opening and wall checks", () => {
    const missing = parse(rainwater);
    holeOf(missing).wallId = "wall-ghost";
    expect(checkOutlets(missing)).toEqual([]);
    expect(checkModel(missing).some((i) => i.id === "hole-parapet")).toBe(true);
    const zero = parse(rainwater);
    const wall = upper(zero).walls[0]!;
    wall.end = { ...wall.start };
    expect(checkOutlets(zero)).toEqual([]);
    expect(checkModel(zero).some((i) => i.id === wall.id)).toBe(true);
  });

  it("lets a gutter run along its wall and end beside it, in either direction of the wall", () => {
    // The fixture's gutter ends 60 mm from the wall's face, so its end is not inside the wall.
    expect(checkOutlets(fixture)).toEqual([]);
    const reversed = parse(rainwater);
    const wall = upper(reversed).walls[0]!;
    // Run the wall east to west: its left face is now south, and the gutter lies on its right.
    [wall.start, wall.end] = [wall.end, wall.start];
    wall.justification = "right";
    holeOf(reversed).offsetAlongWall = mm(950);
    expect(checkOutlets(reversed)).toEqual([]);
  });

  it("reports a downpipe that is beside its hole, inside its wall, too far from it, or too short", () => {
    const beside = parse(rainwater);
    pipeOf(beside).at = pt(mm(11500), mm(-40));
    expect(messages(checkOutlets(beside))).toEqual(["it is not under its outlet hole-parapet"]);
    const inside = parse(rainwater);
    pipeOf(inside).at = pt(mm(11000), mm(100));
    expect(messages(checkOutlets(inside))).toEqual(["it is not clear of its wall"]);
    const far = parse(rainwater);
    pipeOf(far).at = pt(mm(11000), mm(-500));
    expect(messages(checkOutlets(far))).toEqual(["it is not under its outlet hole-parapet"]);
    const short = parse(rainwater);
    pipeOf(short).top = mm(2900);
    expect(messages(checkOutlets(short))).toEqual(["it does not reach its outlet hole-parapet"]);
  });

  it("accepts a downpipe on either face of its wall, since the model has no outside", () => {
    const inner = parse(rainwater);
    // 6 mm past the wall's inner face (y = 200), still under the hole.
    pipeOf(inner).at = pt(mm(11000), mm(240));
    expect(checkOutlets(inner)).toEqual([]);
  });

  it("works out a downpipe's reach from the two storeys' elevations", () => {
    const m = parse(rainwater);
    // The sill is 340 mm above the upper floor, 2700 mm up: 3040 mm from the ground.
    pipeOf(m).top = mm(3040);
    expect(checkOutlets(m)).toEqual([]);
    pipeOf(m).top = mm(3039);
    expect(messages(checkOutlets(m))).toEqual(["it does not reach its outlet hole-parapet"]);
  });
});

describe("rainwater plan", () => {
  it("draws a gutter and a downpipe, each solid where any part is at or below the cut", () => {
    const upperPlan = renderPlan(fixture, upper(fixture), { ids: true });
    expect(upperPlan).toContain('class="gutter" data-id="gutter-front"');
    expect(upperPlan).toContain(">gutter-front<");
    expect(upperPlan).toContain(`fill="${C.drainage}"`);
    const groundPlan = renderPlan(fixture, ground(fixture), { ids: true });
    expect(groundPlan).toContain('class="downpipe" data-id="downpipe-front"');
    expect(groundPlan).toContain(">downpipe-front<");
    expect(groundPlan).toMatch(/<circle [^>]*r="3\.4"/);
    expect(groundPlan).toContain(`fill="${C.drainage}"`);
    expect(upperPlan).not.toContain('class="downpipe"');
    expect(groundPlan).not.toContain('class="gutter"');
  });

  /** The SVG group a plan draws for one element. */
  const groupOf = (svg: string, kind: "gutter" | "downpipe", id: string): string =>
    svg.match(new RegExp(`<g class="${kind}" data-id="${id}">[\\s\\S]*?</g>`))![0];

  it("dashes a gutter or downpipe wholly above the cut", () => {
    const overhead = parse(rainwater);
    gutterOf(overhead).startBase = mm(1500);
    gutterOf(overhead).endBase = mm(1450);
    pipeOf(overhead).bottom = mm(1500);
    const plan = (s: Storey) => renderPlan(overhead, s, { ids: false });
    const gutterGroup = groupOf(plan(upper(overhead)), "gutter", "gutter-front");
    expect(gutterGroup).toContain('stroke-dasharray="6 3"');
    expect(gutterGroup).not.toContain(`fill="${C.drainage}"`);
    const pipeGroup = groupOf(plan(ground(overhead)), "downpipe", "downpipe-front");
    expect(pipeGroup).toContain(`stroke="${C.drainage}"`);
    expect(pipeGroup).not.toContain(`fill="${C.drainage}"`);
  });

  it("fills a gutter or downpipe that straddles the cut, and takes a downpipe's lowest end", () => {
    const straddling = parse(rainwater);
    gutterOf(straddling).startBase = mm(1000);
    gutterOf(straddling).endBase = mm(1000);
    gutterOf(straddling).depth = mm(400); // its underside is below the cut and its top above it
    pipeOf(straddling).top = mm(0); // an inverted pipe: its lowest end is `top`
    pipeOf(straddling).bottom = mm(3000);
    const plan = (s: Storey) => renderPlan(straddling, s, { ids: false });
    expect(groupOf(plan(upper(straddling)), "gutter", "gutter-front")).toContain(`fill="${C.drainage}"`);
    expect(groupOf(plan(ground(straddling)), "downpipe", "downpipe-front")).toContain(`fill="${C.drainage}"`);
  });

  it("draws the raised hole as an uncut opening over the parapet", () => {
    expect(renderPlan(fixture, upper(fixture), { ids: false })).toMatch(
      /class="door" data-id="hole-parapet" data-cut="false"/,
    );
  });

  it("widens the sheet to hold an outlying downpipe but leaves the viewer overlay alone", () => {
    const outlying = parse(rainwater);
    ground(outlying).downpipes!.push(
      downpipe("downpipe-out", pt(mm(-1000), mm(2000)), {
        top: mm(2000),
        bottom: mm(0),
        diameter: mm(68),
        thickness: mm(2),
      }),
    );
    const without = parse(rainwater);
    delete ground(without).downpipes;
    delete upper(without).gutters;
    const width = (m: BuildingModel, s: Storey) => Number(renderPlan(m, s, { ids: false }).match(/width="(\d+)"/)![1]);
    expect(width(outlying, ground(outlying))).toBeGreaterThan(width(fixture, ground(fixture)));
    // renderFloor and renderWallTops share makeView with the sheet but leave drainage out.
    expect(renderFloor(ground(fixture)).svg).toBe(renderFloor(ground(without)).svg);
    expect(renderWallTops(ground(fixture)).svg).toBe(renderWallTops(ground(without)).svg);
    expect(renderFloor(upper(fixture)).svg).toBe(renderFloor(upper(without)).svg);
  });

  it("uses a plan colour the comparison skips, clear of the wall and structure colours", () => {
    expect(isIgnoredColour(C.drainage)).toBe(true);
    expect(C.drainage).not.toBe(C.wall);
    expect(C.drainage).not.toBe(C.structure);
  });

  it("matches the committed reference drawings (update with: npx vitest run -u)", async () => {
    await expect(renderPlan(fixture, ground(fixture), { ids: false })).toMatchFileSnapshot(
      "__snapshots__/rainwater.storey-ground.plan.svg",
    );
    await expect(renderPlan(fixture, upper(fixture), { ids: false })).toMatchFileSnapshot(
      "__snapshots__/rainwater.storey-upper.plan.svg",
    );
  });
});

describe("rainwater framing", () => {
  it("counts the downpipe and gutter in the storey top", () => {
    expect(storeyTop(ground(fixture), new Map())).toBe(3.06); // the pipe, above the 2400 mm walls
    expect(storeyTop(upper(fixture), new Map())).toBe(3.4); // the 700 mm parapet, above the gutter's top
    const tall = parse(rainwater);
    gutterOf(tall).startBase = mm(900);
    expect(storeyTop(upper(tall), new Map())).toBe(3.7);
  });

  it("frames and draws a gutter with no run instead of throwing on it", () => {
    const zero = parse(rainwater);
    gutterOf(zero).end = { ...gutterOf(zero).start };
    expect(gutterFootprint(gutterOf(zero))).toEqual([]);
    expect(() => storeyTop(upper(zero), new Map())).not.toThrow();
    expect(() => shownPlanExtent(zero, () => true, false)).not.toThrow();
    expect(() => shownHeightRange(zero, () => true, false)).not.toThrow();
    expect(() => renderPlan(zero, upper(zero), { ids: false })).not.toThrow();
    expect(checkGutters(zero).map((i) => i.message)).toContain("gutter has no plan run, so its width has no direction");
  });

  it("includes footprints and heights in the shown bounds", () => {
    expect(shownPlanExtent(fixture, () => true, false)).toEqual({ minX: 0, maxX: 12000, minY: -74, maxY: 6000 });
    const outlying = parse(rainwater);
    pipeOf(outlying).at = pt(mm(-1000), mm(2000));
    expect(shownPlanExtent(outlying, () => true, false)!.minX).toBe(-1034);
    expect(shownHeightRange(fixture, () => true, false)).toEqual({ bottom: -150, top: 3400 });
    const deep = parse(rainwater);
    pipeOf(deep).bottom = mm(-500);
    expect(shownHeightRange(deep, () => true, false)!.bottom).toBe(-500);
    const high = parse(rainwater);
    pipeOf(high).top = mm(5000);
    expect(shownHeightRange(high, () => true, false)!.top).toBe(5000);
  });
});

describe("rainwater revisions and diff", () => {
  it("adds, replaces and removes a gutter and a downpipe", () => {
    const added = gutter("gutter-added", pt(mm(1000), mm(4000)), pt(mm(5000), mm(4000)), {
      startBase: mm(400),
      endBase: mm(380),
      width: mm(100),
      depth: mm(80),
      thickness: mm(2),
    });
    const replacement = { ...gutterOf(fixture), depth: mm(120) };
    const r = revise(fixture, [
      addTo("storey-upper", { gutters: [added] }),
      replace(replacement),
      remove("downpipe-front"),
    ]);
    const d = diffModels(fixture, parse(r));
    expect(d.added.map((e) => [e.id, e.kind])).toEqual([["gutter-added", "gutter"]]);
    expect(d.changed.map((e) => [e.id, e.kind])).toEqual([["gutter-front", "gutter"]]);
    expect(d.removed.map((e) => [e.id, e.kind])).toEqual([["downpipe-front", "downpipe"]]);
  });

  it("reports an outlet left dangling by removing its hole", () => {
    const r = parse(revise(fixture, [remove("hole-parapet")]));
    expect(messages(checkOutlets(r))).toEqual([
      "its outlet hole-parapet does not exist",
      "its outlet hole-parapet does not exist",
    ]);
  });
});

describe("rainwater IFC", () => {
  it("writes pipe segments, and a hole with no filling", async () => {
    const text = new TextDecoder().decode(await writeIfc(fixture, { fileName: "rainwater.ifc" }));
    expect(text.match(/=IFCPIPESEGMENT\(/g)).toHaveLength(2);
    expect(text).toContain("'gutter-front'");
    expect(text).toContain("'downpipe-front'");
    expect(text).toContain(".GUTTER.");
    expect(text).toContain(".RIGIDSEGMENT.");
    expect(text).toContain("=IFCCIRCLEHOLLOWPROFILEDEF(");
    expect(text).toMatch(/=IFCOPENINGELEMENT\([^\n]*'hole-parapet'/);
    expect(text).not.toContain("=IFCDOOR(");
    expect(text).not.toContain("=IFCRELFILLSELEMENT(");
    expect(text).toContain("'Parapet gutter'");
    expect(text).toContain("'Front downpipe'");
  });

  it("contains each pipe segment in its own storey", async () => {
    const text = new TextDecoder().decode(await writeIfc(fixture, { fileName: "rainwater.ifc" }));
    const ref = (id: string) => text.match(new RegExp(`(#\\d+)=IFCPIPESEGMENT\\([^\\n]*'${id}'`))![1]!;
    const storeyOf = (id: string) => {
      const rel = [...text.matchAll(/=IFCRELCONTAINEDINSPATIALSTRUCTURE\([^\n]*\(([^)]*)\),(#\d+)\);/g)].find((m) =>
        m[1]!.split(",").includes(ref(id)),
      );
      const storey = text.match(new RegExp(`${rel![2]}=IFCBUILDINGSTOREY\\([^\\n]*`))![0];
      return storey.includes("'Ground floor'") ? "ground" : storey.includes("'Upper floor'") ? "upper" : storey;
    };
    expect(storeyOf("gutter-front")).toBe("upper");
    expect(storeyOf("downpipe-front")).toBe("ground");
  });

  it("round-trips the gutter's volume and the downpipe's meshed volume", async () => {
    expect(await roundTripChecks(fixture, await writeIfc(fixture, { fileName: "rainwater.ifc" }))).toEqual([]);
  });

  it("reports a wrong gutter wall and a wrong downpipe length", async () => {
    const thicker = parse(rainwater);
    const bytes = await writeIfc(thicker, { fileName: "rainwater.ifc" });
    gutterOf(thicker).thickness = mm(4);
    const wrongGutter = await roundTripChecks(thicker, bytes);
    expect(wrongGutter.map((i) => i.id)).toEqual(["gutter-front"]);
    const longer = parse(rainwater);
    pipeOf(longer).top = mm(3160);
    const wrongPipe = await roundTripChecks(longer, bytes);
    expect(wrongPipe.map((i) => i.id)).toEqual(["downpipe-front"]);
  });

  it("expects the gutter's volume and a meshed downpipe under each id", () => {
    const byId = new Map(expectedVolumes(fixture).map((e) => [e.id, e]));
    expect(byId.get("gutter-front")).toMatchObject({
      volume: gutterGeometry(gutterSpec(gutterOf(fixture))).volume,
      what: "gutter",
    });
    const pipe = byId.get("downpipe-front")!;
    expect(pipe.what).toBe("downpipe");
    // An 11-sided mesh (88 triangles) covers 0.9465 of the circle: web-ifc's tessellation, measured.
    const meshed = pipe.meshed!({
      tag: "downpipe-front",
      ifcType: "IFCPIPESEGMENT",
      volume: 0,
      triangles: 88,
      parts: 1,
    });
    expect(Math.abs(meshed / pipe.volume - 0.9465)).toBeLessThan(1e-4);
  });

  it("reads a polygon's sides from a triangle count, and refuses a count that is not one", () => {
    expect(meshedSides({ triangles: 88 })).toBe(11);
    expect(meshedSides({ triangles: 24 })).toBe(3);
    expect(meshedSides({ triangles: 90 })).toBeUndefined(); // not a whole number of sides
    expect(meshedSides({ triangles: 16 })).toBeUndefined(); // two sides is not a polygon
    expect(meshedSides({ triangles: 0 })).toBeUndefined();
  });

  it("measures the downpipe's real mesh as a whole polygon", async () => {
    const geometry = await ifcGeometry(await writeIfc(fixture, { fileName: "rainwater.ifc" }));
    expect(meshedSides(geometry.get("downpipe-front")!)).toBe(11);
  });

  it("measures a polygon's share of its circle", () => {
    expect(polygonAreaRatio(4)).toBeCloseTo(2 / Math.PI, 12);
    expect(polygonAreaRatio(11)).toBeCloseTo(0.9465, 4);
    expect(polygonAreaRatio(1000)).toBeCloseTo(1, 4);
  });

  it("keeps the drainage colour clear of every other IFC style", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const drainage = STYLES.drainage.rgb.map(toLinear);
    for (const [name, { rgb }] of Object.entries(STYLES)) {
      if (name === "drainage") continue;
      const d = Math.hypot(...rgb.map((c, i) => toLinear(c) - drainage[i]!));
      expect(d, name).toBeGreaterThanOrEqual(0.02);
    }
  });
});

describe("the example cottage's demo rainwater goods", () => {
  const model = parse(cottage);
  const attic = model.storeys.find((s) => s.id === "storey-attic")!;
  const groundFloor = model.storeys.find((s) => s.id === "storey-ground")!;

  it("hangs a gutter on each eave, falling to a downpipe at its low end", () => {
    expect(attic.gutters!.map((g) => g.id)).toEqual(["gutter-front", "gutter-rear"]);
    expect(groundFloor.downpipes!.map((d) => d.id)).toEqual(["downpipe-front", "downpipe-rear"]);
    for (const g of attic.gutters!) expect(g.endBase).toBeLessThan(g.startBase);
    const [front, rear] = attic.gutters!;
    const [frontPipe, rearPipe] = groundFloor.downpipes!;
    expect(frontPipe!.at.x).toBeGreaterThan(front!.end.x - 100);
    expect(rearPipe!.at.x).toBeLessThan(rear!.end.x + 100);
    // From the low end's underside (the attic floor is 2700 mm up) down to the ground.
    for (const d of groundFloor.downpipes!) expect([d.top, d.bottom]).toEqual([2550, 0]);
  });

  it("draws on the plans and round-trips through IFC", async () => {
    expect(renderPlan(model, attic, { ids: false })).toContain('class="gutter" data-id="gutter-rear"');
    expect(renderPlan(model, groundFloor, { ids: false })).toContain('class="downpipe" data-id="downpipe-front"');
    expect(await roundTripChecks(model, await writeIfc(model, { fileName: "cottage.ifc" }))).toEqual([]);
  });
});
