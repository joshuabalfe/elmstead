/**
 * The pavement (models/elmstead/context/pavement): placed at Elmstead's origin, as wide as the owner asked along the front and along the
 * end wall, reaching the end of the terrace, and keeping its width beside the tapered garden wall.
 */
import { describe, expect, it } from "vitest";
import pavementSource from "../models/elmstead/context/pavement/index.js";
import { houseDepth } from "../models/elmstead/context/picton-road-terrace.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX, gardenTaper } from "../models/elmstead/garden.js";
import { coreD, coreW, frontRailingGap } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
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
    expect(Math.max(...xs.filter((_, i) => ys[i] === Math.max(...ys)))).toBe(-frontRailingGap);
    expect(Math.min(...xs)).toBe(-frontRailingGap - 1300);
  });

  it("is 800 mm wide along the end wall and beside the tapered garden wall, to the rear wall's outer face", () => {
    expect(Math.min(...ys)).toBe(-800);
    expect(Math.max(...xs)).toBe(gardenOuterX);
    // Each outer vertex beside the taper stands 800 mm from the wall's line.
    const dx = gardenOuterX - coreW;
    const len = Math.hypot(dx, gardenTaper);
    const away = (p: { x: number; y: number }) => Math.abs((p.x - coreW) * gardenTaper - p.y * dx) / len;
    const far = outline.find((p) => p.x === gardenOuterX && p.y < gardenTaper)!;
    expect(away(far)).toBeCloseTo(800, 0);
  });
});
