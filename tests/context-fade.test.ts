/**
 * A context model that fades out (openspec change elm-103-fade-out-terrace): the reference's `fade`, the factor along it,
 * and the ground it leaves whole.
 */
import { describe, expect, it } from "vitest";
import type * as THREE from "three";
import neighbour from "../models/elmstead/context/02-Sevenoaks/index.js";
import cottage from "../models/examples/example-cottage/index.js";
import { contextModel, mm, pt } from "../src/backend/model/index.js";
import { fadeFactor } from "../src/shared/geometry/fade.js";
import { groundInfill, groundSurface } from "../src/shared/geometry/ground.js";
import { placedGround } from "../src/shared/geometry/placement.js";
import { BuildingModelSchema, type BuildingModel, type ContextModel } from "../src/shared/schema/index.js";
import type { FadeLine } from "../src/frontend/scene/context-tones.js";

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

  it("scales a shadow on a fading surface by the fragment's remaining fade", async () => {
    const { fadingContextShadowGlsl } = await import("../src/frontend/scene/context-tones.js");
    // At full fade the shadowed colour takes the solid factor; on a thinner surface it darkens in step with the fade.
    expect(fadingContextShadowGlsl(0.6094)).toBe("0.6094 * elmsteadContextFade");
  });
});

describe("a fade that keeps the ground cut", () => {
  const model = parse(cottage);
  const kept = contextModel("context-kept", "Kept", "02-Sevenoaks", {
    at: pt(mm(0), mm(8425)),
    fade: { ...fade, cutGround: true },
  });
  const placed = placedGround(kept, parse(neighbour));

  it("cuts the ground as any context model does, and the infill fills it", () => {
    expect(placed.footprint.length).toBeGreaterThan(0);
    expect(placed.footprint).toEqual(placedGround({ ...kept, fade: undefined }, parse(neighbour)).footprint);
    expect(groundInfill(model, [placed]).length).toBeGreaterThan(0);
  });

  it("is still whole under a fade that does not say so, and refuses anything but a boolean", () => {
    expect(placedGround(faded(), parse(neighbour)).footprint).toEqual([]);
    const bad = JSON.parse(JSON.stringify(model));
    bad.context = [{ ...JSON.parse(JSON.stringify(kept)), fade: { ...fade, cutGround: "yes" } }];
    expect(BuildingModelSchema.safeParse(bad).success).toBe(false);
    bad.context[0].fade.cutGround = true;
    expect(BuildingModelSchema.safeParse(bad).success).toBe(true);
  });
});

describe("the fade lines the ink follows", () => {
  const line = (n: number): FadeLine => [0, n, 0, n + 1000];

  it("gives each different line an index in the order seen, and an equal line the same one", async () => {
    const { fadeLineIndex } = await import("../src/frontend/scene/effects/fade.js");
    const lines: FadeLine[] = [];
    expect(fadeLineIndex(lines, line(0))).toBe(0);
    expect(fadeLineIndex(lines, line(5000))).toBe(1);
    expect(fadeLineIndex(lines, [0, 0, 0, 1000])).toBe(0);
    expect(lines).toHaveLength(2);
  });

  it("lets a fifth different line share the fourth's, without growing", async () => {
    const { fadeLineIndex, MAX_FADE_LINES } = await import("../src/frontend/scene/effects/fade.js");
    const lines: FadeLine[] = [];
    const indexes = [0, 1, 2, 3, 4, 5].map((n) => fadeLineIndex(lines, line(n * 100)));
    expect(indexes).toEqual([0, 1, 2, 3, 3, 3]);
    expect(lines).toHaveLength(MAX_FADE_LINES);
  });

  it("puts each line's classes in a range of their own, above the rest, that the G-buffer holds exactly", async () => {
    const { fadedClass, FADED_CLASS_OFFSET, MAX_FADE_LINES } = await import("../src/frontend/scene/effects/fade.js");
    expect(fadedClass(30, 0)).toBe(30 + FADED_CLASS_OFFSET);
    expect(Math.floor(fadedClass(30, 2) / FADED_CLASS_OFFSET) - 1).toBe(2);
    // class * 4 + bits is held in a half float, exact to 2048.
    expect(fadedClass(99, MAX_FADE_LINES - 1) * 4 + 3).toBeLessThan(2048);
  });
});

describe("the ground line round a fading model", () => {
  const solid = contextModel("context-solid", "Solid", "02-Sevenoaks", { at: pt(mm(0), mm(8425)) });
  const cutting = contextModel("context-cut", "Cut", "02-Sevenoaks", {
    at: pt(mm(0), mm(8425)),
    fade: { ...fade, cutGround: true },
  });

  it("has no outline or fade for a model that does not fade", () => {
    const g = placedGround(solid, parse(neighbour));
    expect(g.outline).toBeUndefined();
    expect(g.fade).toBeUndefined();
    expect(g.footprint.length).toBeGreaterThan(0);
  });

  it("has an outline and its fade line, and no hole in the ground, for a model that fades", () => {
    const g = placedGround(faded(), parse(neighbour));
    expect(g.footprint).toEqual([]);
    expect(g.outline!.length).toBeGreaterThan(0);
    expect(g.fade).toEqual({ from: { x: 0, y: 38125 }, to: { x: 0, y: 45550 } });
    // The outline is where the model's building stands, as a solid one's hole would be.
    expect(g.outline).toEqual(placedGround(solid, parse(neighbour)).footprint);
  });

  it("cuts the ground and has no separate outline for a fade that asks for it", () => {
    const g = placedGround(cutting, parse(neighbour));
    expect(g.footprint.length).toBeGreaterThan(0);
    expect(g.outline).toBeUndefined();
  });

  it("fades along each line it is given, as many as the ink follows, and none when given none", async () => {
    const { createGroundLine } = await import("../src/frontend/scene/ground-line.js");
    const { MAX_FADE_LINES } = await import("../src/frontend/scene/effects/fade.js");
    const ground = createGroundLine(0x000000, { fraction: 0.08, metres: 0.3, maxCss: 120 });
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: "void main() {\n#include <begin_vertex>\n}",
      fragmentShader: "void main() {\n#include <alphatest_fragment>\n}",
    };
    const material = (ground.object as unknown as { material: { onBeforeCompile: (s: typeof shader) => void } })
      .material;
    material.onBeforeCompile(shader);
    const len2 = shader.uniforms.uFadeLen2!.value as number[];
    expect(len2).toHaveLength(MAX_FADE_LINES);
    expect(len2.every((l) => l === 0)).toBe(true);
    ground.setFades([
      [0, 1000, 0, 5000],
      [2000, 0, 6000, 0],
    ]);
    expect(len2.slice(0, 3)).toEqual([16, 16, 0]);
    // In scene metres, x and minus y: the first line's direction is (0, -4).
    expect((shader.uniforms.uFadeDir!.value as { x: number; y: number }[])[0]).toMatchObject({ x: 0, y: -4 });
    ground.setFades([]);
    expect(len2.every((l) => l === 0)).toBe(true);
    // The fragment shader squares what is left, as the pen's lines on a fading model are.
    expect(shader.fragmentShader).toContain("held * held");
    ground.dispose();
  });

  it("thins the ink of a fading model with the square of its fade", async () => {
    const { fadeGlsl } = await import("../src/frontend/scene/effects/fade.js");
    expect(fadeGlsl(8)).toContain("float held = best * smoothstep(0.12, 0.3, best);");
  });
});

describe("the fade of a Drawing style's fill", () => {
  it("follows the nearest surface's fade from the pass, which runs before the scene is drawn", async () => {
    const THREE = await import("three");
    const { createEffect } = await import("../src/frontend/scene/effects/index.js");
    const { contextMaterialId } = await import("../src/frontend/scene/context-tones.js");
    const effect = createEffect("drawing-shade")!;
    const ctx = {
      renderer: {
        capabilities: { maxTextureSize: 4096 },
        getContext: () => ({ getParameter: () => 4096 }),
      } as unknown as THREE.WebGLRenderer,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      width: 64,
      height: 48,
      pixelRatio: 1,
      xray: false,
      sunActive: false,
      groundY: 0,
    };
    const before = effect.createBeforePasses!(ctx);
    expect(before).toHaveLength(1);
    expect(before[0]!.needsSwap, "it writes only its own targets").toBe(false);
    const passes = effect.createPasses!(ctx);
    effect.update!(ctx);

    const material = new THREE.MeshLambertMaterial({ color: new THREE.Color(0xd6d7d9) });
    material.userData.customId = contextMaterialId(0xd6d7d9, fade);
    effect.patchMaterial!(material, undefined);
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "void main() {\n#include <begin_vertex>\n}",
      fragmentShader:
        "void main() {\n#include <alphatest_fragment>\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}",
    };
    material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    // The fill reads the nearest surface's fade from the pass's target, on the material's own fade line.
    expect(shader.uniforms.uNearestFadeOn!.value).toBe(1);
    expect(shader.uniforms.uFadeLine!.value).toBe(0);
    // The pass sizes its fade target when the viewer fits the composer, and the material shares it.
    passes[0]!.setSize(64, 48);
    expect(
      shader.uniforms.uNearestFade!.value,
      "the pass's fade target, not the null a straight style draws with",
    ).toBeInstanceOf(THREE.Texture);

    // Until the pass has drawn its frame the target is not on, so the fill keeps its own fade.
    const idle = createEffect("drawing-shade")!;
    const idleBefore = idle.createBeforePasses!(ctx);
    const idlePasses = idle.createPasses!(ctx);
    const straight = new THREE.MeshLambertMaterial({ color: new THREE.Color(0xd6d7d9) });
    straight.userData.customId = contextMaterialId(0xd6d7d9, fade);
    idle.patchMaterial!(straight, undefined);
    const plainShader = { ...shader, uniforms: {} as Record<string, THREE.IUniform> };
    straight.onBeforeCompile(
      plainShader as unknown as THREE.WebGLProgramParametersWithUniforms,
      {} as THREE.WebGLRenderer,
    );
    expect(plainShader.uniforms.uNearestFadeOn!.value).toBe(0);

    for (const pass of [...before, ...passes, ...idleBefore, ...idlePasses]) pass.dispose?.();
    effect.dispose();
    idle.dispose();
  });
});
