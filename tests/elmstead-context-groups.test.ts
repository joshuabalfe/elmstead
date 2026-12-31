/**
 * Elmstead's context in the groups of its streets (openspec change elm-105-add-context-groups): which entry is in which group,
 * including the faded No 6, 6 Culver Park and the pavement carried on past No 5, which is a model for each street.
 */
import { describe, expect, it } from "vitest";
import nextCulverParkSource from "../models/elmstead/context/06-pavement-culver-park/index.js";
import nextPictonRoadSource from "../models/elmstead/context/06-pavement-picton-road/index.js";
import pictonRoadSource from "../models/elmstead/context/pavement-picton-road/index.js";
import { firstHouseSizes } from "../models/elmstead/context/back-street.js";
import { houseDepth } from "../models/elmstead/context/picton-road-terrace.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX } from "../models/elmstead/garden.js";
import { coreD } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
type P = { x: number; y: number };
const streetX = gardenOuterX + firstHouseSizes.plotLength;
const endY = coreD + 4 * houseDepth;
const picton: P[] = parse(pictonRoadSource).storeys[0]!.slabs[0]!.outline;
const xs = (o: P[]) => o.map((p) => p.x);
const ys = (o: P[]) => o.map((p) => p.y);

describe("Elmstead's context groups", () => {
  const context = parse(elmsteadSource).context ?? [];
  const idsIn = (group: string) => context.filter((c) => c.group === group).map((c) => c.id);

  it("has the terrace and its pavement in Picton Road, and the street behind and its pavement in Culver Park, faded ones included", () => {
    expect(idsIn("Picton Road")).toEqual([
      "context-neighbour",
      "context-neighbour-3",
      "context-neighbour-4",
      "context-neighbour-5",
      "context-pavement-picton-road",
      "context-next-house",
      "context-next-pavement-picton-road",
    ]);
    expect(idsIn("Culver Park")).toEqual([
      "context-pavement-culver-park",
      "context-next-pavement-culver-park",
      "context-back-street-6",
      "context-culver-opposite",
      "context-culver-opposite-far",
      "context-back-street-1",
      "context-back-street-2",
      "context-back-street-3",
      "context-back-street-4",
      "context-back-street-5",
    ]);
  });

  it("has the Trafalgar Road terrace, its two faded runs included, in a group of its own", () => {
    expect(idsIn("Trafalgar Road")).toEqual([
      "context-trafalgar-road",
      "context-trafalgar-road-west",
      "context-trafalgar-road-east",
    ]);
  });

  it("leaves nothing in Other, so the viewer shows the four groups", () => {
    expect(context.filter((c) => c.group === undefined)).toEqual([]);
    expect([...new Set(context.map((c) => c.group))].sort()).toEqual([
      "Culver Park",
      "Picton Road",
      "Picton Road (Opposite)",
      "Trafalgar Road",
    ]);
  });
});

describe("the pavement carried on past No 5, by street", () => {
  const nextPicton: P[] = parse(nextPictonRoadSource).storeys[0]!.slabs[0]!.outline;
  const nextCulver: P[] = parse(nextCulverParkSource).storeys[0]!.slabs[0]!.outline;
  const context = parse(elmsteadSource).context ?? [];

  it("is two models, so a street's pavement is hidden with the street, each faded out with the terrace", () => {
    expect(context.find((c) => c.model === "06-pavement")).toBeUndefined();
    const picton = context.find((c) => c.model === "06-pavement-picton-road")!;
    const culver = context.find((c) => c.model === "06-pavement-culver-park")!;
    expect(picton).toMatchObject({ group: "Picton Road", at: { x: 0, y: 0 } });
    expect(culver).toMatchObject({ group: "Culver Park", at: { x: 0, y: 0 } });
    expect(picton.fade).toBeDefined();
    expect(culver.fade).toEqual(picton.fade);
  });

  it("carries Picton Road's front run on along one more frontage, at the same width, from where it stopped", () => {
    expect(Math.min(...ys(nextPicton))).toBe(endY);
    expect(Math.max(...ys(nextPicton))).toBe(endY + houseDepth);
    expect(Math.min(...xs(nextPicton))).toBe(Math.min(...xs(picton)));
    expect(Math.max(...xs(nextPicton))).toBe(Math.max(...xs(picton.filter((p) => p.y === endY))));
  });

  it("carries Culver Park's front run on along one more frontage, at the same width, from where it stopped", () => {
    expect(Math.min(...ys(nextCulver))).toBe(endY);
    expect(Math.max(...ys(nextCulver))).toBe(endY + houseDepth);
    expect(Math.min(...xs(nextCulver))).toBe(streetX);
    expect(Math.max(...xs(nextCulver))).toBe(streetX + 1300);
  });
});
