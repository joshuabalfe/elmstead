/**
 * The Trafalgar Road terrace (models/elmstead/context/trafalgar-terrace.ts, in three runs: trafalgar-road, -west and -east): plain two-storey houses with no
 * doors or windows, their front wall 7.5 m from Elmstead's end wall (owner), under a gabled roof whose ridge runs along the road, fading out at each end.
 */
import { describe, expect, it } from "vitest";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreW } from "../models/elmstead/shared.js";
import east from "../models/elmstead/context/trafalgar-road-east/index.js";
import middle from "../models/elmstead/context/trafalgar-road/index.js";
import west from "../models/elmstead/context/trafalgar-road-west/index.js";
import {
  east as eastRun,
  extDepth,
  extensionKinds,
  extensions,
  gardenDepth,
  houseWidth,
  middle as middleRun,
  runOn,
  seam,
  west as westRun,
} from "../models/elmstead/context/trafalgar-terrace.js";
import elmsteadSource from "../models/elmstead/index.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const runs = [
  { name: "trafalgar-road-west", model: parse(west), run: westRun },
  { name: "trafalgar-road", model: parse(middle), run: middleRun },
  { name: "trafalgar-road-east", model: parse(east), run: eastRun },
];
const storeyOf = (m: ReturnType<typeof parse>) => m.storeys[0]!;
const midStorey = storeyOf(runs[1]!.model);
const wall = (id: string) => midStorey.walls.find((w) => w.id === id)!;
/** The boundary's move in from Elmstead's end wall's line at plan x. */
const shiftAt = (x: number) => Math.round((Math.max(0, x - coreW) * gardenTaper) / (gardenOuterX - coreW));

describe("the Trafalgar Road terrace", () => {
  const ctx = (name: string) => (parse(elmsteadSource).context ?? []).find((c) => c.model === name)!;

  it("is three runs placed at Elmstead's origin, the middle solid and the other two fading out away from it", () => {
    expect(ctx("trafalgar-road")).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
    expect(ctx("trafalgar-road").fade).toBeUndefined();
    const w = ctx("trafalgar-road-west");
    const e = ctx("trafalgar-road-east");
    expect(w).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
    expect(e).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
    // Solid where each meets the middle run, gone `runOn` further out.
    expect([w.fade!.from.x, w.fade!.to.x]).toEqual([middleRun.from, middleRun.from - runOn]);
    expect([e.fade!.from.x, e.fade!.to.x]).toEqual([middleRun.to, middleRun.to + runOn]);
  });

  it("runs meet end to end on house boundaries and have no doors or windows", () => {
    expect(westRun.to).toBe(middleRun.from);
    expect(middleRun.to).toBe(eastRun.from);
    for (const { model, run } of runs) {
      const s = storeyOf(model);
      expect(s.openings).toEqual([]);
      expect(model.components?.doors).toEqual([]);
      expect(model.components?.windows).toEqual([]);
      expect(Math.abs((run.from - coreW) % houseWidth)).toBe(0);
    }
  });

  it("has its front wall's outer face 7.5 m from Elmstead's end wall (owner), level with it", () => {
    // The walls' lines are their outer faces (see `box` in back-street.ts).
    const front = wall("wall-trafalgar-0-north");
    expect([front.start.y, front.end.y]).toEqual([-7500, -7500]);
    const west0 = storeyOf(runs[0]!.model).walls.find((w) => w.id === "wall-trafalgar-west-0-north")!;
    expect([west0.start.y, west0.end.y]).toEqual([-7500, -7500]);
  });

  /** A run's front (`north`) or rear (`south`) walls, one for each house, from the west. */
  const facade = (run: (typeof runs)[number], side: "north" | "south") =>
    storeyOf(run.model)
      .walls.filter((w) => new RegExp(`^wall-trafalgar(-west|-east)?-\\d+-${side}$`).test(w.id))
      .sort((a, b) => Math.min(a.start.x, a.end.x) - Math.min(b.start.x, b.end.x));
  const xRange = (w: { start: { x: number }; end: { x: number } }) => [
    Math.min(w.start.x, w.end.x),
    Math.max(w.start.x, w.end.x),
  ];

  it("follows the taper of the garden past the end wall, keeping its 8 m depth", () => {
    expect(shiftAt(eastRun.to)).toBeGreaterThan(0);
    const front = facade(runs[2]!, "north").at(-1)!;
    const rear = facade(runs[2]!, "south").at(-1)!;
    // The last house of the east run ends at the terrace's end, with no gap, `shift` in from Elmstead's end wall's line.
    expect(front.start).toMatchObject({ x: eastRun.to, y: -7500 + shiftAt(eastRun.to) });
    expect(rear.end).toMatchObject({ x: eastRun.to, y: -15500 + shiftAt(eastRun.to) });
    // Level with the end wall, before the taper starts.
    expect(facade(runs[0]!, "north")[0]!.end.y).toBe(-7500);
    expect(facade(runs[0]!, "south")[0]!.start.y).toBe(-15500);
  });

  it("has a thin gap in the front and rear walls over every party wall, and none at the ends of the terrace", () => {
    const fronts = runs.flatMap((r) => facade(r, "north"));
    expect(fronts).toHaveLength((eastRun.to - westRun.from) / houseWidth);
    const spans = fronts.map(xRange);
    expect(spans[0]?.[0]).toBe(westRun.from);
    expect(spans.at(-1)?.[1]).toBe(eastRun.to);
    spans.slice(1).forEach((sp, i) => expect((sp[0] ?? 0) - (spans[i]?.[1] ?? 0)).toBe(seam));
  });

  it("is two storeys, in two blocks where it crosses the end wall's far corner", () => {
    expect(facade(runs[1]!, "north")[0]!.height).toBe(5000);
    // The taper starts on a party wall: the house either side of it is level with the end wall or tapers.
    const mid = facade(runs[1]!, "north");
    const levelOnes = mid.filter((w) => w.start.y === -7500 && w.end.y === -7500);
    expect(levelOnes).toHaveLength(5);
    expect(mid.length - levelOnes.length).toBeGreaterThan(5);
  });

  it("has an 800 mm pavement along its front, bending with it", () => {
    const paving = midStorey.slabs.find((sl) => sl.id === "slab-trafalgar-pavement")!;
    expect(paving.material).toBe("paving");
    const ys = (x: number) => paving.outline.filter((q) => q.x === x).map((q) => q.y);
    expect(ys(middleRun.from)).toEqual([-7500, -6700]);
    expect(ys(coreW)).toEqual([-7500, -6700]);
    expect(ys(middleRun.to)).toEqual([-7500 + shiftAt(middleRun.to), -6700 + shiftAt(middleRun.to)]);
  });

  it("varies the extensions along the terrace, never the same kind twice running", () => {
    expect(extensions.length).toBeGreaterThan(10);
    const names = new Set(extensionKinds.map((k) => k.name));
    expect(new Set(extensions.map((e) => e.kind)).size).toBeGreaterThanOrEqual(5);
    extensions.forEach((e, i) => {
      expect(names.has(e.kind)).toBe(true);
      const kind = extensionKinds.find((k) => k.name === e.kind)!;
      expect({ width: e.xb - e.xa, height: e.height }).toEqual({ width: kind.width, height: kind.height });
      // None straddles the corner where the taper starts or a run's end, and each ends on a house boundary, its east party wall.
      expect(coreW > e.xa && coreW < e.xb).toBe(false);
      for (const x of [westRun.to, eastRun.from]) expect(x > e.xa && x < e.xb).toBe(false);
      expect(Math.abs((e.xb - coreW) % houseWidth)).toBe(0);
      // A house next to the one before it has a different kind.
      const prev = extensions[i - 1];
      if (prev && e.xb - prev.xb === houseWidth) expect(e.kind).not.toBe(prev.kind);
    });
    // Not a cycle: the kinds do not repeat with a period of two, three or four houses all the way along.
    const seq = extensions.map((e) => e.kind);
    for (const period of [2, 3, 4]) expect(seq.every((kind, i) => i < period || kind === seq[i - period])).toBe(false);
  });

  it("puts each extension in the run its house is in, with a flat roof just over its walls' eaves, 3 m deep", () => {
    const placed = runs.flatMap(({ model }) => storeyOf(model).slabs.filter((sl) => sl.id.includes("-ext-roof-")));
    expect(placed).toHaveLength(extensions.length);
    for (const e of extensions) {
      const roof = placed.find((sl) => sl.id.endsWith(`-ext-roof-${e.id}`))!;
      expect(roof.elevationOffset).toBe(e.height + 150);
      const ys = roof.outline.map((q) => q.y);
      const rearAt = (x: number) => -15500 + shiftAt(x);
      expect(Math.max(...roof.outline.filter((q) => q.x === e.xa).map((q) => q.y))).toBe(rearAt(e.xa));
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThanOrEqual(extDepth);
    }
  });

  it("has a roof of its own for each house, with a thin gap over every party wall", () => {
    const roofs = runs.flatMap(({ model }) => storeyOf(model).roofs ?? []);
    const houses = (eastRun.to - westRun.from) / houseWidth;
    // A house the corner where the taper starts falls in is one house in one block, as is every other.
    expect(roofs).toHaveLength(houses);
    for (const r of roofs) expect(r.planes).toHaveLength(2);
    // Between neighbours the gap is `seam` wide: one roof ends half of it short of the party wall and the next starts half of it past.
    const xsOf = (r: (typeof roofs)[number]) => r.planes.flatMap((pl) => pl.outline.map((q) => q.x));
    const spans = roofs.map((r) => [Math.min(...xsOf(r)), Math.max(...xsOf(r))] as const).sort((a, b) => a[0] - b[0]);
    const gaps = spans.slice(1).map((sp, i) => sp[0] - spans[i]![1]);
    expect(gaps.every((g) => g === seam)).toBe(true);
    expect(gaps).toHaveLength(houses - 1);
  });

  it("has a dividing wall on every house boundary, and an end wall at each end, so nobody can see in", () => {
    const dividers = runs.flatMap(({ model }) =>
      storeyOf(model).walls.filter((w) => /-(party-\d+|end-west|end-east)$/.test(w.id)),
    );
    const xs = dividers.map((w) => w.start.x).sort((a, b) => a - b);
    // One wall for every boundary from the west end to the east end, none twice.
    const expected: number[] = [];
    for (let x = westRun.from; x <= eastRun.to; x += houseWidth) expected.push(x);
    expect(xs).toEqual(expected);
    // Each wall stands across the block: from the rear wall to the front wall, to the roof's gable, its ends at the eaves.
    for (const w of dividers) {
      expect(w.start.x).toBe(w.end.x);
      expect(Math.abs(w.end.y - w.start.y)).toBeGreaterThan(7500);
      expect(w.profile?.[0]?.up).toBeGreaterThan(5000);
      expect(w.profile?.[1]?.up).toBeGreaterThan(w.profile?.[0]?.up ?? 0);
    }
    expect(dividers.find((w) => w.id === "wall-trafalgar-west-end-west")!.start.x).toBe(westRun.from);
    expect(dividers.find((w) => w.id === "wall-trafalgar-east-end-east")!.start.x).toBe(eastRun.to);
  });

  it("gives each house a 20 m lawn behind its rear wall, with a fence between neighbours' gardens", () => {
    const lawns = runs.flatMap(({ model }) => storeyOf(model).slabs.filter((sl) => sl.id.includes("-garden-")));
    const houses = (eastRun.to - westRun.from) / houseWidth;
    expect(lawns).toHaveLength(houses);
    for (const lawn of lawns) {
      expect(lawn.material).toBe("grass");
      const xs = lawn.outline.map((q) => q.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBe(houseWidth);
      // Behind the rear wall, level with it at one edge, 20 m deep at the other.
      const west = lawn.outline.filter((q) => q.x === Math.min(...xs)).map((q) => q.y);
      expect(Math.max(...west) - Math.min(...west)).toBe(gardenDepth);
      const rear = Math.max(...west);
      expect(rear).toBe(-15500 + shiftAt(Math.min(...xs)));
    }
    expect(gardenDepth).toBe(20000);
    // A fence on every party line between two gardens, none at the two ends of the terrace.
    const fences = runs.flatMap(({ model }) => storeyOf(model).walls.filter((w) => w.id.includes("-garden-fence-")));
    expect(fences).toHaveLength(houses - 1);
    for (const f of fences) {
      expect(f.start.x).toBe(f.end.x);
      expect(Math.abs(f.start.y - f.end.y)).toBe(gardenDepth);
      expect(f.height).toBe(1800);
    }
  });

  it("has a 2.2 m rear wall across the foot of each garden, level with the lawn's far edge", () => {
    const rears = runs.flatMap(({ model }) => storeyOf(model).walls.filter((w) => w.id.includes("-garden-rear-")));
    const houses = (eastRun.to - westRun.from) / houseWidth;
    expect(rears).toHaveLength(houses);
    for (const w of rears) {
      expect(w.height).toBe(2200);
      expect(w.end.x - w.start.x).toBe(houseWidth);
      expect(w.start.y).toBe(-15500 + shiftAt(w.start.x) - gardenDepth);
      expect(w.end.y).toBe(-15500 + shiftAt(w.end.x) - gardenDepth);
    }
  });

  it("gives an extension a west wall of its own when its neighbour's east wall is lower, so it is not open above it", () => {
    let shorter = 0;
    for (const { model } of runs) {
      const walls = storeyOf(model).walls;
      const inRun = extensions.filter((e) => walls.some((w) => w.id.endsWith(`-ext-${e.id}-south`)));
      inRun.forEach((e, i) => {
        const before = inRun[i - 1];
        if (!before || before.xb !== e.xa) return;
        const west = walls.some((w) => w.id.endsWith(`-ext-${e.id}-west`));
        // Shared only with a neighbour at least as tall.
        expect(west).toBe(before.height < e.height);
        if (before.height < e.height) shorter++;
      });
    }
    // The terrace has such a pair, so this checks something.
    expect(shorter).toBeGreaterThan(0);
  });
});
