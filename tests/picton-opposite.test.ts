/**
 * The terrace across Picton Road from Elmstead's (models/elmstead/context/picton-opposite.ts, in two runs: picton-opposite and picton-opposite-far): the first five houses,
 * simple two-storey houses with a front yard about 2 m deep and a bay, 7 m of road across from Elmstead's pavement, fading out beyond the fifth.
 */
import { describe, expect, it } from "vitest";
import far from "../models/elmstead/context/picton-opposite-far/index.js";
import first from "../models/elmstead/context/picton-opposite/index.js";
import {
  bayProjection,
  far as farRun,
  extDepthFor,
  extShare,
  extEaves,
  extWidth,
  frontY,
  gardenDepthAt,
  houseWidth,
  houses,
  middle as middleRun,
  nearKerb,
  rearY,
  roadWidth,
  seam,
  yardDepth,
  yardY,
} from "../models/elmstead/context/picton-opposite.js";
import { frontWidth } from "../models/elmstead/context/street-pavement.js";
import elmsteadSource from "../models/elmstead/index.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const model = parse(first);
const farModel = parse(far);
const walls = model.storeys.flatMap((s) => s.walls);

describe("the terrace across Picton Road", () => {
  it("is five 5.5 m houses, then a faded run of four more, 22 m long", () => {
    expect(houseWidth).toBe(5500);
    expect(houses).toBe(5);
    expect(middleRun).toEqual({ from: 0, to: 27500 });
    expect(farRun.from).toBe(middleRun.to);
    expect(farRun.to - farRun.from).toBe(22000);
  });

  it("stands 7 m of road and a 1.3 m pavement from Elmstead's pavement, with a yard 2 m deep and the house 8 m deep", () => {
    expect(roadWidth).toBe(7000);
    expect(yardY).toBe(nearKerb + roadWidth + Number(frontWidth));
    expect(frontY - yardY).toBe(yardDepth);
    expect(yardDepth).toBe(2000);
    expect(rearY - frontY).toBe(8000);
  });

  it("has a front and rear wall for each house, a gap of the seam between neighbours' and a wall on each boundary and end", () => {
    const fronts = walls.filter((w) => /^wall-picton-opposite-\d+-south$/.test(w.id));
    expect(fronts).toHaveLength(houses);
    const xs = fronts.map((w) => [w.start.x, w.end.x].sort((a, b) => a - b));
    for (let i = 1; i < xs.length; i++) expect(xs[i]![0]! - xs[i - 1]![1]!).toBe(seam);
    const dividers = walls.filter((w) => /wall-picton-opposite-(party|end)/.test(w.id));
    expect(dividers).toHaveLength(houses + 1);
    expect(dividers.some((w) => w.id.includes("end-west"))).toBe(true);
  });

  it("has a bay, two storeys high, with its own hipped roof, on every house", () => {
    expect(walls.filter((w) => /bay-\d+-\d$/.test(w.id))).toHaveLength(houses * 3);
    const upper = model.storeys[1]!;
    expect(upper.walls).toHaveLength(houses * 3);
    expect(upper.roofs).toHaveLength(houses);
    expect((model.storeys[0]!.roofs ?? []).filter((r) => r.id.includes("-bay-"))).toHaveLength(houses);
    for (const w of walls.filter((w) => /bay-\d+-1$/.test(w.id)))
      expect(Math.abs(w.start.y - frontY)).toBe(bayProjection);
  });

  it("has a gabled extension about two thirds of a house wide at the rear of every house, against its east party wall, its gable at the back", () => {
    expect(extWidth / houseWidth).toBeCloseTo(2 / 3, 2);
    const east = walls.filter((w) => /-ext-\d+-east$/.test(w.id));
    const north = walls.filter((w) => /-ext-\d+-north$/.test(w.id));
    expect(east).toHaveLength(houses);
    expect(walls.filter((w) => /-ext-\d+-west$/.test(w.id))).toHaveLength(houses);
    for (const w of north) {
      expect(Math.abs(w.start.x - w.end.x)).toBe(extWidth);
      expect(w.start.y).toBeGreaterThan(rearY);
      // The gable rises from the eaves at its ends to the ridge in the middle, which stands no higher than the main roof's eaves.
      const tops = w.profile!.map((q) => q.up);
      expect(tops[1]).toBeGreaterThan(tops[0]!);
      expect(tops[1]).toBeLessThanOrEqual(5000);
    }
    expect(extEaves).toBeLessThan(5000);
    // Each runs 80% of its garden's depth, measured at the middle of the house: deeper along the terrace as the garden is.
    expect(extShare).toBe(0.8);
    north.forEach((w, i) => {
      const b = (i + 1) * houseWidth;
      expect(w.start.y - rearY).toBe(extDepthFor(b));
      expect(w.start.y - rearY).toBe(Math.round(0.8 * gardenDepthAt(b - houseWidth / 2)));
      if (i > 0) expect(w.start.y).toBeGreaterThan(north[i - 1]!.start.y);
    });
    expect((model.storeys[0]!.roofs ?? []).filter((r) => /roof-picton-opposite-ext-\d+$/.test(r.id))).toHaveLength(
      houses,
    );
  });

  it("has side walls that meet the rear wall, leaving no gap", () => {
    for (const w of walls.filter((w) => /-ext-\d+-(east|west)$/.test(w.id))) {
      const ys = [w.start.y, w.end.y];
      // From the rear wall's outer face to the back wall's inner face.
      expect(Math.min(...ys)).toBe(rearY);
    }
  });

  it("has no wall that both runs build at their shared boundary", () => {
    const at = (m: typeof model, x: number) =>
      m.storeys[0]!.walls.filter((w) => w.start.x === x && w.end.x === x && /party|yard-side|end/.test(w.id));
    expect(at(model, farRun.from)).toHaveLength(2);
    expect(at(farModel, farRun.from)).toHaveLength(0);
  });

  it("has a low wall round each yard", () => {
    expect(walls.filter((w) => w.id.includes("-yard-") && !w.id.includes("side"))).toHaveLength(houses);
    expect(walls.filter((w) => w.id.includes("yard-side"))).toHaveLength(houses + 1);
  });

  it("has gardens behind that are 5 m deep behind the first house and 10 m behind the fifth, at an angle to the road", () => {
    const lawns = model.storeys[0]!.slabs.filter((s) => s.id.includes("-garden-"));
    expect(lawns).toHaveLength(houses);
    const depthAt = (lawn: (typeof lawns)[number], x: number) =>
      Math.max(...lawn.outline.filter((p) => p.x === x).map((p) => p.y)) - rearY;
    expect(depthAt(lawns[0]!, 0)).toBe(5000);
    expect(depthAt(lawns[houses - 1]!, (houses - 1) * houseWidth)).toBe(10000);
    expect(gardenDepthAt(houses * houseWidth)).toBeGreaterThan(10000);
    // Each fence runs the garden's depth at its party line, and the faded run does not double the first run's last.
    const fences = walls.filter((w) => w.id.includes("garden-fence"));
    expect(fences).toHaveLength(houses + 1);
    for (const f of fences) expect(f.end.y - rearY).toBe(gardenDepthAt(f.start.x));
    expect(
      farModel.storeys[0]!.walls.filter((w) => w.id.includes("garden-fence")).every((w) => w.start.x > farRun.from),
    ).toBe(true);
  });

  it("has a 2.2 m rear wall across the foot of each garden, along the angled boundary, inside it", () => {
    const rears = walls.filter((w) => w.id.includes("garden-rear"));
    expect(rears).toHaveLength(houses);
    for (const w of rears) {
      expect(w.height).toBe(2200);
      expect(w.start.y - rearY).toBe(gardenDepthAt(w.start.x));
      expect(w.end.y - rearY).toBe(gardenDepthAt(w.end.x));
      expect(w.justification).toBe("right");
    }
    // Each stands on a garden's far edge from one party line to the next, so together they run the terrace's length.
    expect(rears.map((w) => w.end.x - w.start.x)).toEqual(rears.map(() => houseWidth));
  });

  it("has a pavement that wraps round the first end wall, and none on the faded run", () => {
    const outline = model.storeys[0]!.slabs[0]!.outline;
    expect(Math.min(...outline.map((p) => p.x))).toBe(-800);
    expect(Math.max(...outline.map((p) => p.y))).toBe(rearY + gardenDepthAt(0));
    expect(Math.min(...parse(far).storeys[0]!.slabs[0]!.outline.map((p) => p.x))).toBe(farRun.from);
  });

  it("has no end wall at the faded run's near end, and an end wall at the far one", () => {
    const ids = farModel.storeys[0]!.walls.map((w) => w.id);
    expect(ids.some((id) => id.includes("end-west"))).toBe(false);
    expect(ids.some((id) => id.includes("end-east"))).toBe(true);
  });
});

describe("Elmstead's reference to it", () => {
  const context = parse(elmsteadSource).context ?? [];
  const near = context.find((c) => c.id === "context-picton-opposite")!;
  const farRef = context.find((c) => c.id === "context-picton-opposite-far")!;

  it("places both at Elmstead's origin, a quarter turn, in a group of their own", () => {
    for (const c of [near, farRef]) {
      expect(c.at).toEqual({ x: 0, y: 0 });
      expect(c.rotation).toBe(90);
      expect(c.group).toBe("Picton Road (Opposite)");
    }
  });

  it("fades the far run along the road, from the fifth house on", () => {
    expect(near.fade).toBeUndefined();
    expect(farRef.fade!.from.y).toBe(farRun.from);
    expect(farRef.fade!.to.y).toBe(farRun.to);
    expect(farRef.fade!.from.x).toBe(farRef.fade!.to.x);
    expect(farRef.fade!.from.x).toBeLessThan(-yardY);
  });
});
