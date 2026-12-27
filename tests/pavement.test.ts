/**
 * The pavement (models/elmstead/context/pavement): placed at Elmstead's origin, as wide as the owner asked along the front and along the
 * end wall, reaching the end of the terrace, keeping its width beside the tapered garden wall and the boundary beyond it, and wrapping
 * round the corner along the front of the street behind.
 */
import { describe, expect, it } from "vitest";
import pavementSource from "../models/elmstead/context/pavement/index.js";
import { firstHouseSizes } from "../models/elmstead/context/back-street.js";
import { houseDepth } from "../models/elmstead/context/picton-road-terrace.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreD, coreW, frontRailingGap } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
/** The back street's front: the street line of its first house's plot. */
const streetX = gardenOuterX + firstHouseSizes.plotLength;
const outline = parse(pavementSource).storeys[0]!.slabs[0]!.outline;
const xs = outline.map((p) => p.x);
const ys = outline.map((p) => p.y);

describe("the pavement", () => {
  it("is placed at Elmstead's origin", () => {
    const ref = (parse(elmsteadSource).context ?? []).find((c) => c.model === "pavement");
    expect(ref).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
  });

  it("starts outside the front railings, 1300 mm wide, and reaches the end of No 5", () => {
    expect(Math.max(...ys)).toBe(coreD + 4 * houseDepth);
    expect(Math.max(...xs.filter((x, i) => x < 0 && ys[i] === Math.max(...ys)))).toBe(-frontRailingGap);
    expect(Math.min(...xs)).toBe(-frontRailingGap - 1300);
  });

  it("is 800 mm wide along the end wall and beside the tapered boundary, on past Elmstead's rear wall to the back street", () => {
    expect(Math.min(...ys)).toBe(-800);
    // Each outer vertex beside the taper stands 800 mm from the boundary's line, which the back street's plot continues.
    const dx = gardenOuterX - coreW;
    const len = Math.hypot(dx, gardenTaper);
    const away = (p: { x: number; y: number }) => Math.abs((p.x - coreW) * gardenTaper - p.y * dx) / len;
    const corner = outline.find((p) => p.x === streetX + 1300 && p.y < coreD)!;
    expect(away(corner)).toBeCloseTo(800, 0);
  });

  it("wraps round the back street's corner and runs 1300 mm along the front of its houses, to level with the end of No 5", () => {
    expect(Math.max(...xs)).toBe(streetX + 1300);
    // The front strip's two outer corners: its far end level with No 5's, and its inner corner on the street line.
    const endY = coreD + 4 * houseDepth;
    expect(outline).toContainEqual({ x: streetX + 1300, y: endY });
    expect(outline).toContainEqual({ x: streetX, y: endY });
    // Its inner corner on the boundary: the street line meets the boundary's line.
    const inner = outline.find((p) => p.x === streetX && p.y < coreD)!;
    const dx = gardenOuterX - coreW;
    expect(inner.y).toBeCloseTo(((streetX - coreW) * gardenTaper) / dx, 0);
  });
});
