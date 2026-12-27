/**
 * The street behind Elmstead, house 1 (models/elmstead/context/back-street-1): Elmstead's plot continued, a 6 x 8 m main house with a gable
 * at the end of the terrace, a 3 x 6.5 m two-storey extension with its gable to the rear, and patio over the rest of the plot (owner).
 */
import { describe, expect, it } from "vitest";
import houseSource from "../models/elmstead/context/back-street-1/index.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX } from "../models/elmstead/garden.js";
import { coreD } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const storey = parse(houseSource).storeys[0]!;
const paving = storey.slabs.find((s) => s.material === "paving")!.outline;
/** Where a wall's outer faces stand: the extent of the walls' own lines, plus their thickness on the outside. */
const wallExtent = (prefix: string) => {
  const walls = storey.walls.filter((w) => w.id.startsWith(prefix));
  const xs = walls.flatMap((w) => [w.start.x, w.end.x]);
  const ys = walls.flatMap((w) => [w.start.y, w.end.y]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

describe("the street behind, house 1", () => {
  it("is placed at Elmstead's origin", () => {
    const ref = (parse(elmsteadSource).context ?? []).find((c) => c.model === "back-street-1");
    expect(ref).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
  });

  it("has Elmstead's plot continued: 7.4 m wide at Elmstead's rear wall, about 6 m at the street, 25.5 m long", () => {
    const xs = paving.map((p) => p.x);
    expect(Math.min(...xs)).toBe(gardenOuterX);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(25500);
    const widthAt = (x: number) => {
      const ys = paving.filter((p) => p.x === x).map((p) => p.y);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(widthAt(gardenOuterX)).toBe(7400);
    expect(widthAt(Math.max(...xs))).toBeGreaterThan(6000);
    expect(widthAt(Math.max(...xs))).toBeLessThan(6100);
    // The party line stays straight.
    expect(Math.max(...paving.map((p) => p.y))).toBe(coreD);
  });

  it("has a main house about 6 x 8 m and an extension about 3 x 6.5 m, on the end side, with the house at the front of the plot", () => {
    const main = wallExtent("wall-back-1-main");
    // The walls' lines run along the outer faces for the long walls: 8 m deep (x), 6 m across (y).
    expect(main.maxX - main.minX).toBe(8000);
    expect(main.maxY - main.minY).toBe(6000);
    const ext = wallExtent("wall-back-1-ext");
    expect(ext.maxX - ext.minX).toBe(6500);
    expect(ext.maxY - ext.minY).toBe(3000);
    expect(ext.minY).toBe(main.minY);
    expect(main.maxX).toBe(Math.max(...paving.map((p) => p.x)));
  });

  it("has gable ends at the end of the terrace and a roof over the extension whose gable faces the rear", () => {
    const profiled = storey.walls.filter((w) => w.profile !== undefined).map((w) => w.id);
    expect(profiled).toEqual(
      expect.arrayContaining(["wall-back-1-main-south", "wall-back-1-main-north", "wall-back-1-ext-west"]),
    );
    expect(storey.roofs?.map((r) => r.id)).toEqual(["roof-back-1-main", "roof-back-1-ext"]);
  });
});
