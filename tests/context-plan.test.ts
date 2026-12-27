/**
 * Context models on the plan (openspec change elm-81-finish-context-models): the walls and slabs the cut passes
 * through, clipped to the context band, drawn under the building's walls, and nothing without context.
 */
import { describe, expect, it } from "vitest";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { CONTEXT_BAND, clipContext, contextPieces, type PlanContext } from "../src/shared/geometry/placement.js";
import { bounds } from "../src/shared/geometry/polygon.js";
import { v } from "../src/shared/geometry/vec.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { CUT_HEIGHT, PX_PER_MM } from "../src/shared/render/style.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const host = parse(cottage);
const near = parse(neighbour);
const reference = contextModel("context-neighbour", "Neighbour", "02-Sevenoaks", { at: pt(mm(0), mm(6000)) });
const context: PlanContext[] = [{ reference, model: near }];
const ground = host.storeys.find((s) => s.elevation === 0)!;

describe("what the cut passes through", () => {
  it("takes the walls the ground floor's cut passes through, placed by the reference", () => {
    const [c] = contextPieces(context, ground.elevation + CUT_HEIGHT);
    expect(c!.id).toBe("context-neighbour");
    expect(c!.pieces.length).toBeGreaterThan(4);
    // Every piece stands on the neighbour's side of the party line, or against it (the chimney and return straddle it).
    expect(bounds(c!.pieces.flat()).minY).toBeGreaterThanOrEqual(6000 - 400);
  });

  it("takes only what the cut passes through: the basement's walls in a basement plan, not the roof", () => {
    const ground1200 = contextPieces(context, 1200)[0]!.pieces.length;
    const basement = contextPieces(context, -2550 + CUT_HEIGHT)[0]!.pieces.length;
    const above = contextPieces(context, 20_000)[0]!.pieces.length;
    expect(basement).toBeGreaterThan(0);
    expect(basement).not.toBe(ground1200);
    expect(above).toBe(0);
  });

  it("raises the neighbour by the reference's elevation", () => {
    const lifted: PlanContext[] = [{ reference: { ...reference, elevation: mm(30_000) }, model: near }];
    expect(contextPieces(lifted, 1200)[0]!.pieces).toEqual([]);
  });
});

describe("the context band", () => {
  const extent = { minX: 0, minY: 0, maxX: 10_000, maxY: 8000 };
  const wall = (y0: number, y1: number) => [v(0, y0), v(9000, y0), v(9000, y1), v(0, y1)];

  it("leaves a footprint inside the extent as it is, with no break", () => {
    const [c] = clipContext([{ id: "c", name: "C", pieces: [wall(1000, 1400)] }], extent);
    expect(bounds(c!.pieces.flat())).toEqual({ minX: 0, minY: 1000, maxX: 9000, maxY: 1400 });
    expect(c!.breaks).toEqual([]);
  });

  it("clips a footprint 20 m beyond the extent to the band, and draws a break line there", () => {
    const [c] = clipContext([{ id: "c", name: "C", pieces: [wall(7800, 28_000)] }], extent);
    expect(bounds(c!.pieces.flat()).maxY).toBe(extent.maxY + CONTEXT_BAND);
    expect(c!.breaks).toHaveLength(1);
    expect(c!.breaks[0]!.from.y).toBe(extent.maxY + CONTEXT_BAND);
    expect(c!.breaks[0]!.to.y).toBe(extent.maxY + CONTEXT_BAND);
  });

  it("grows by less than the band when the footprint only just passes the extent", () => {
    const [c] = clipContext([{ id: "c", name: "C", pieces: [wall(7800, 8600)] }], extent);
    expect(bounds(c!.pieces.flat()).maxY).toBe(8600);
    expect(c!.breaks).toEqual([]);
  });
});

describe("the plan", () => {
  const plan = (opts: Parameters<typeof renderPlan>[2]) => renderPlan(host, ground, opts);
  const sheetHeight = (svg: string) => Number(/<svg[^>]* height="(\d+)"/.exec(svg)![1]);

  it("is unchanged without context", () => {
    expect(plan({ ids: false })).toBe(plan({ ids: false, context: [] }));
    expect(plan({ ids: false })).not.toContain('class="context"');
  });

  it("draws each context model once, in a group named by its reference, under the building's walls", () => {
    const svg = plan({ ids: false, context });
    expect(svg.match(/class="context" data-id="context-neighbour"/g)).toHaveLength(1);
    expect(svg).toContain(">Neighbour<");
    expect(svg.indexOf('class="context"')).toBeLessThan(svg.indexOf('class="wall"'));
    expect(svg.indexOf('class="room"')).toBeLessThan(svg.indexOf('class="context"'));
  });

  it("grows the sheet by at most the band, on the side the context lies, and leaves the overall dimensions", () => {
    const without = plan({ ids: false, orientation: "project" });
    const withContext = plan({ ids: false, orientation: "project", context });
    const grew = (sheetHeight(withContext) - sheetHeight(without)) / PX_PER_MM;
    expect(grew).toBeGreaterThan(0);
    expect(grew).toBeLessThanOrEqual(CONTEXT_BAND + 1);
    const dims = (svg: string) => [...svg.matchAll(/>(\d{4,5})<\/text>/g)].map((m) => m[1]);
    expect(dims(withContext)).toEqual(dims(without));
  });

  it("draws nothing for a context model the cut misses", () => {
    const lifted: PlanContext[] = [{ reference: { ...reference, elevation: mm(30_000) }, model: near }];
    const svg = plan({ ids: false, context: lifted });
    expect(svg).not.toContain('class="context"');
    expect(sheetHeight(svg)).toBe(sheetHeight(plan({ ids: false })));
  });
});
