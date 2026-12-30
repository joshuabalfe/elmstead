/**
 * A context model that fades out (openspec change elm-103-fade-out-terrace): the reference's `fade`, the factor along it,
 * and the ground it leaves whole.
 */
import { describe, expect, it } from "vitest";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { fadeFactor } from "../src/shared/geometry/fade.js";
import { groundInfill, groundSurface } from "../src/shared/geometry/ground.js";
import { placedGround } from "../src/shared/geometry/placement.js";
import { BuildingModelSchema, type BuildingModel, type ContextModel } from "../src/shared/schema/index.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const fade = { from: pt(mm(0), mm(38125)), to: pt(mm(0), mm(45550)) };
const faded = (): ContextModel =>
  contextModel("context-next", "Next", "02-Sevenoaks", { at: pt(mm(0), mm(8425)), fade });

describe("the fade on a context reference", () => {
  const host = (f: unknown): unknown => {
    const m = JSON.parse(JSON.stringify(parse(cottage)));
    m.context = [{ ...JSON.parse(JSON.stringify(faded())), fade: f }];
    return m;
  };

  it("validates, and is built only when given", () => {
    expect(BuildingModelSchema.safeParse(host(fade)).success).toBe(true);
    expect(faded().fade).toEqual(fade);
    const plain = contextModel("context-next", "Next", "02-Sevenoaks", { at: pt(mm(0), mm(8425)) });
    expect(plain).not.toHaveProperty("fade");
  });

  it("refuses a field it does not define", () => {
    expect(BuildingModelSchema.safeParse(host({ ...fade, over: 1 })).success).toBe(false);
  });

  it("refuses a fade with no length, against the entry's id", () => {
    const result = BuildingModelSchema.safeParse(host({ from: fade.from, to: fade.from }));
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain("the fade has no length");
  });
});

describe("how much is left along a fade", () => {
  const at = (y: number, x = 0) => fadeFactor(fade, x, y);

  it("is all of it at and before `from`, none at and beyond `to`, and half way at the middle", () => {
    expect(at(38125)).toBe(1);
    expect(at(30000)).toBe(1);
    expect(at(45550)).toBe(0);
    expect(at(60000)).toBe(0);
    expect(at(41837.5)).toBeCloseTo(0.5, 12);
  });

  it("falls evenly into both ends: it only ever goes down, and is flat where it starts and stops", () => {
    const ys = Array.from({ length: 101 }, (_, i) => 38125 + (i * 7425) / 100);
    const values = ys.map((y) => at(y));
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeLessThanOrEqual(values[i - 1]!);
    expect(1 - at(38125 + 74.25)).toBeLessThan(0.001);
    expect(at(45550 - 74.25)).toBeLessThan(0.001);
  });

  it("measures along the line only, so a point beside it fades with the point level with it", () => {
    expect(at(41837.5, 5000)).toBeCloseTo(at(41837.5), 12);
    const slanted = { from: pt(mm(0), mm(0)), to: pt(mm(3000), mm(4000)) };
    expect(fadeFactor(slanted, 1500, 2000)).toBeCloseTo(0.5, 12);
  });
});

describe("the ground under a fading context model", () => {
  const model = parse(cottage);
  const solid = contextModel("context-solid", "Solid", "02-Sevenoaks", { at: pt(mm(0), mm(8425)) });
  const own = placedGround(solid, parse(neighbour));
  const fading = placedGround(faded(), parse(neighbour));

  it("has no hole to cut, and so no infill, but is still covered by the ground", () => {
    expect(own.footprint.length).toBeGreaterThan(0);
    expect(fading.footprint).toEqual([]);
    expect(fading.extent).toBeTruthy();
    expect(groundInfill(model, [fading])).toEqual([]);
    expect(groundSurface(model, [fading])!.maxY).toBeGreaterThan(groundSurface(model)!.maxY);
  });

  it("leaves the fading one's extent alone: only the placement moves it", () => {
    const { fade: _fade, ...unfaded } = faded();
    const { extent } = placedGround(unfaded, parse(neighbour));
    expect(fading.extent).toEqual(extent);
  });

  it("cuts another reference's hole as before", () => {
    const both = groundInfill(model, [own, fading]);
    expect(both).toEqual(groundInfill(model, [own]));
  });
});

describe("the material a fading context model is drawn in", () => {
  it("carries its fade line in its id, so a fading model has materials of its own", async () => {
    const { contextMaterialId, fadeOfMaterialId } = await import("../src/frontend/scene/context-tones.js");
    const id = contextMaterialId(0xd6d7d9, fade);
    expect(fadeOfMaterialId(id)).toEqual([0, 38125, 0, 45550]);
    expect(id).not.toBe(contextMaterialId(0xd6d7d9));
    expect(contextMaterialId(0xd6d7d9, { from: pt(mm(0), mm(0)), to: pt(mm(0), mm(1)) })).not.toBe(id);
  });

  it("leaves the id of a model that does not fade as it was, and finds no fade in it", async () => {
    const { contextMaterialId, fadeOfMaterialId, CONTEXT_MATERIAL_PREFIX } =
      await import("../src/frontend/scene/context-tones.js");
    expect(contextMaterialId(0xd6d7d9)).toBe(`${CONTEXT_MATERIAL_PREFIX}d6d7d9`);
    expect(fadeOfMaterialId(contextMaterialId(0xd6d7d9))).toBeNull();
    expect(fadeOfMaterialId(undefined)).toBeNull();
    expect(fadeOfMaterialId("ground")).toBeNull();
  });

  it("reads a fade line with negative values", async () => {
    const { contextMaterialId, fadeOfMaterialId } = await import("../src/frontend/scene/context-tones.js");
    const id = contextMaterialId(0xc7c9cc, { from: pt(mm(-100), mm(250)), to: pt(mm(0), mm(-3000)) });
    expect(fadeOfMaterialId(id)).toEqual([-100, 250, 0, -3000]);
  });
});

describe("the fade lines of the post-processed styles", () => {
  it("gives each distinct line classes of its own, and a repeated line the same ones", async () => {
    const { FADED_CLASS_OFFSET, FadeLines } = await import("../src/frontend/scene/effects/fade.js");
    const lines = new FadeLines();
    const along = [0, 0, 0, 1000] as const;
    const across = [0, 0, 1000, 0] as const;
    expect(lines.offsetFor(along)).toBe(FADED_CLASS_OFFSET);
    expect(lines.offsetFor(across)).toBe(2 * FADED_CLASS_OFFSET);
    expect(lines.offsetFor([0, 0, 0, 1000])).toBe(FADED_CLASS_OFFSET);
    expect(lines.all()).toEqual([along, across]);
  });

  it("shares the last class among lines beyond what it tells apart", async () => {
    const { FADED_CLASS_OFFSET, FadeLines, MAX_FADES } = await import("../src/frontend/scene/effects/fade.js");
    const lines = new FadeLines();
    for (let i = 0; i < MAX_FADES; i++) lines.offsetFor([0, 0, 0, 1000 + i]);
    expect(lines.offsetFor([0, 0, 0, 9999])).toBe(MAX_FADES * FADED_CLASS_OFFSET);
    expect(lines.all()).toHaveLength(MAX_FADES);
  });

  it("points the uniforms at every line in scene metres", async () => {
    const { fadeUniforms, setFades } = await import("../src/frontend/scene/effects/fade.js");
    const u = fadeUniforms();
    setFades(u, [
      [0, 1000, 0, 3000],
      [2000, 0, 4000, 0],
    ]);
    expect(u.uFadeCount.value).toBe(2);
    expect(u.uFadeFrom.value[0]!.toArray()).toEqual([0, -1]);
    expect(u.uFadeDir.value[0]!.toArray()).toEqual([0, -2]);
    expect(u.uFadeLen2.value.slice(0, 2)).toEqual([4, 4]);
    expect(u.uFadeFrom.value[1]!.toArray()).toEqual([2, -0]);
    expect(u.uFadeDir.value[1]!.toArray()).toEqual([2, -0]);
    setFades(u, []);
    expect(u.uFadeCount.value).toBe(0);
  });
});
