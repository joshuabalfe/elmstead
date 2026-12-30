/**
 * The pavement (models/elmstead/context/pavement-picton-road and pavement-culver-park): one pavement, split by
 * street, and Elmstead's context in the two groups of those streets (openspec change elm-105-add-context-groups).
 *
 * Picton Road's runs along the front of the terrace, from Elmstead to the far end of Bay House (No 5), outside the
 * front railings, turns Elmstead's front corner and runs back along its end wall and the tapered boundary, to the garden's rear
 * wall. Culver Park's is the rest: on from the garden's rear wall beside the plot of the street behind, to that street's front, where
 * it turns the corner and runs along the front of that street's houses. Both are placed at Elmstead's origin and as wide as the
 * owner asked.
 */
import { describe, expect, it } from "vitest";
import culverParkSource from "../models/elmstead/context/pavement-culver-park/index.js";
import pictonRoadSource from "../models/elmstead/context/pavement-picton-road/index.js";
import { firstHouseSizes } from "../models/elmstead/context/back-street.js";
import { houseDepth } from "../models/elmstead/context/picton-road-terrace.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreD, coreW, frontRailingGap } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
type P = { x: number; y: number };
/** The back street's front: the street line of its first house's plot. */
const streetX = gardenOuterX + firstHouseSizes.plotLength;
const endY = coreD + 4 * houseDepth;
const picton: P[] = parse(pictonRoadSource).storeys[0]!.slabs[0]!.outline;
const culver: P[] = parse(culverParkSource).storeys[0]!.slabs[0]!.outline;
const xs = (o: P[]) => o.map((p) => p.x);
const ys = (o: P[]) => o.map((p) => p.y);
const area = (o: P[]) =>
  Math.abs(o.reduce((s, p, i) => s + (p.x * o[(i + 1) % o.length]!.y - o[(i + 1) % o.length]!.x * p.y), 0)) / 2;

/** The one pavement as it was before it was split by street: the outline the two have to add up to. */
const WHOLE: P[] = [
  [-2200, -800],
  [9046, -800],
  [55000, 1656],
  [55000, 38125],
  [53700, 38125],
  [53700, 2388],
  [9025, 0],
  [-900, 0],
  [-900, 38125],
  [-2200, 38125],
].map(([x, y]) => ({ x: x!, y: y! }));

/** How far a point is from the boundary line, which the back street's plot continues. */
const awayFromBoundary = (p: P) => {
  const dx = gardenOuterX - coreW;
  return Math.abs((p.x - coreW) * gardenTaper - p.y * dx) / Math.hypot(dx, gardenTaper);
};

describe("the pavement, by street", () => {
  it("is two models placed at Elmstead's origin, one in the group of each street, and no longer one", () => {
    const context = parse(elmsteadSource).context ?? [];
    expect(context.find((c) => c.model === "pavement")).toBeUndefined();
    expect(context.find((c) => c.model === "pavement-picton-road")).toMatchObject({
      id: "context-pavement-picton-road",
      at: { x: 0, y: 0 },
      rotation: 0,
      group: "Picton Road",
    });
    expect(context.find((c) => c.model === "pavement-culver-park")).toMatchObject({
      id: "context-pavement-culver-park",
      at: { x: 0, y: 0 },
      rotation: 0,
      group: "Culver Park",
    });
  });

  it("is cut at the garden's rear wall, where the two meet along one edge and do not overlap", () => {
    expect(Math.max(...xs(picton))).toBe(gardenOuterX);
    expect(Math.min(...xs(culver))).toBe(gardenOuterX);
    // The cut runs straight across the pavement, from its outer edge to the boundary's end at the wall, so each has both ends of it.
    const cutOf = (o: P[]) =>
      o
        .filter((p) => p.x === gardenOuterX)
        .map((p) => p.y)
        .sort((a, b) => a - b);
    const [outer, inner] = cutOf(picton);
    expect(cutOf(picton)).toHaveLength(2);
    expect(cutOf(culver)).toEqual([outer, inner]);
    // Its inner end is where the boundary wall meets the garden's rear wall.
    expect(inner).toBe(gardenTaper);
  });

  it("adds up to the pavement it was, to within a millimetre of its outer edge", () => {
    const whole = area(WHOLE);
    expect(Math.abs(area(picton) + area(culver) - whole) / whole).toBeLessThan(0.001);
    // The cut's outer point is the old straight edge's at the wall, rounded to the millimetre; nothing else of either is off the old outline.
    const [from, to] = [WHOLE[1]!, WHOLE[2]!];
    const edgeAtWall = from.y + ((gardenOuterX - from.x) / (to.x - from.x)) * (to.y - from.y);
    const outer = picton.find((p) => p.x === gardenOuterX && p.y < gardenTaper)!;
    expect(Math.abs(outer.y - edgeAtWall)).toBeLessThan(1);
    const allowed = new Set([
      ...WHOLE.map((p) => `${p.x},${p.y}`),
      `${outer.x},${outer.y}`,
      `${gardenOuterX},${gardenTaper}`,
    ]);
    for (const p of [...picton, ...culver]) expect(allowed.has(`${p.x},${p.y}`), `${p.x},${p.y}`).toBe(true);
  });
});

describe("the Picton Road pavement", () => {
  it("starts outside the front railings, 1300 mm wide, and reaches the end of No 5", () => {
    expect(Math.max(...ys(picton))).toBe(endY);
    expect(Math.max(...xs(picton).filter((x, i) => x < 0 && ys(picton)[i] === endY))).toBe(-frontRailingGap);
    expect(Math.min(...xs(picton))).toBe(-frontRailingGap - 1300);
  });

  it("is 800 mm wide along Elmstead's end wall and beside the tapered boundary, and stops at the garden's rear wall", () => {
    expect(Math.min(...ys(picton))).toBe(-800);
    expect(picton).toContainEqual({ x: coreW, y: 0 });
    // Its outer vertex at the garden's rear wall stands 800 mm from the boundary's line, which the back street's plot continues.
    const outer = picton.find((p) => p.x === gardenOuterX && p.y < gardenTaper)!;
    expect(awayFromBoundary(outer)).toBeCloseTo(800, 0);
    expect(Math.max(...xs(picton))).toBe(gardenOuterX);
  });
});

describe("the Culver Park pavement", () => {
  it("starts at the garden's rear wall and keeps its 800 mm beside the plot of the street behind, on to its front", () => {
    expect(culver).toContainEqual({ x: gardenOuterX, y: gardenTaper });
    // Its outer corner where it turns into the street's front stands 800 mm from the boundary's line, which the plot continues.
    const corner = culver.find((p) => p.x === streetX + 1300 && p.y < coreD)!;
    expect(awayFromBoundary(corner)).toBeCloseTo(800, 0);
    // Its inner edge is the boundary itself, from the garden's rear wall to the street line.
    const inner = culver.find((p) => p.x === streetX && p.y < coreD)!;
    expect(awayFromBoundary(inner)).toBeCloseTo(0, 0);
  });

  it("runs 1300 mm along the front of the street's houses, to level with the end of No 5", () => {
    expect(Math.max(...xs(culver))).toBe(streetX + 1300);
    expect(culver).toContainEqual({ x: streetX + 1300, y: endY });
    expect(culver).toContainEqual({ x: streetX, y: endY });
  });
});
