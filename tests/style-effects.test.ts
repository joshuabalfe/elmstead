/**
 * The style effects' registry and the runtime switching of material patches, without a browser: the
 * registry agrees with lib/view-style.ts, an effect honours the StyleEffect contract, and switching
 * plan to ifc to plan gives every material back exactly the patches it started with; and the measured
 * style's overshoots are taken from the right ends of the right lines. How the pictures look is in
 * tests/viewer-styles.test.ts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { BuildingModel } from "../src/shared/schema/schema.js";
import type { FragmentsModel } from "@thatopen/fragments";
import { loadModel } from "../src/backend/cli/load.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { isPostProcessed, STYLE_IDS, type StyleId } from "../src/frontend/lib/view-style.js";
import { chainShaderPatch, createEffect, EFFECTS } from "../src/frontend/scene/effects/index.js";
import type { StyleEffect } from "../src/frontend/scene/effects/types.js";
import { createStyle, type StyleHost } from "../src/frontend/scene/style.js";
import { styleOfColour } from "../src/frontend/scene/style-of.js";
import { CONTEXT_MATERIAL_PREFIX, contextMaterialId, GREY } from "../src/frontend/scene/context-tones.js";
import { shadowCasterFade } from "../src/frontend/scene/shadow-fade.js";
import { groundPlaneY } from "../src/frontend/lib/ground-plane.js";
import {
  FRAGMENTS_BIAS,
  GRID_BIAS,
  prepareGrid,
  setDepthBias,
  TERRAIN_BIAS,
} from "../src/frontend/scene/grid-depth.js";
import {
  BlueprintPass,
  compositeFragment as blueprintComposite,
} from "../src/frontend/scene/effects/blueprint-pass.js";
import { FILLS } from "../src/frontend/scene/effects/blueprint-palette.js";
import { BEHIND } from "../src/frontend/scene/effects/blueprint.js";
import {
  CORNER_COS,
  CREASE_COS,
  DEPTH_WEIGHT,
  DIFF as MEASURED_DIFF,
  SHADE_PALETTE,
  WASH_PALETTE,
  LINE as MEASURED_LINE,
  LINE_WIDTH,
  OVERSHOOT,
  PAPER as MEASURED_PAPER,
  SIL_FULL,
} from "../src/frontend/scene/effects/measured-palette.js";
import { mergeLines, stubsOf } from "../src/frontend/scene/effects/measured-stubs.js";

describe("the effect registry", () => {
  it("gives paving the floor-slab fill in blueprint", () => {
    expect(FILLS.paving).toEqual(FILLS.slab);
  });

  it("gives grass the floor-slab fill in blueprint", () => {
    expect(FILLS.grass).toEqual(FILLS.slab);
  });

  it("gives soil the floor-slab fill in blueprint", () => {
    expect(FILLS.soil).toEqual(FILLS.slab);
  });

  it("draws every door material as a dashed hidden line in blueprint", () => {
    // The Transparency pass draws only these classes; a new door material must be listed here or
    // its leaf loses the hidden lines a wooden door gets.
    expect(BEHIND).toEqual([
      "door",
      "doorPanel",
      "doorPvc",
      "doorPvcPanel",
      "glazing",
      "frame",
      "stair",
      "furniture",
      "sanitary",
      "structure",
    ]);
  });

  it("has an effect for exactly the post-processed styles", () => {
    for (const id of STYLE_IDS) expect(createEffect(id) !== null, id).toBe(isPostProcessed(id));
    expect(Object.keys(EFFECTS).sort()).toEqual(STYLE_IDS.filter(isPostProcessed).sort());
  });

  it.each(STYLE_IDS.filter(isPostProcessed))("%s: an effect keeps the contract", (id) => {
    const effect = createEffect(id)!;
    expect(effect.id).toBe(id);
    expect(effect.createPasses, "an effect with no passes would draw as the IFC").toBeTypeOf("function");
    // A fresh effect each time, so one style's resources are never shared with the next switch.
    expect(createEffect(id)).not.toBe(effect);
    const passes = effect.createPasses!({
      renderer: {} as THREE.WebGLRenderer,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      width: 64,
      height: 48,
      pixelRatio: 1,
      xray: false,
      sunActive: false,
      groundY: 0,
    });
    expect(passes.length).toBeGreaterThan(0);
    for (const pass of passes) pass.dispose?.();
    expect(() => effect.dispose()).not.toThrow();
  });
});

describe.each([WASH_PALETTE, SHADE_PALETTE])("the $id palette", (palette) => {
  const MEASURED_FILLS = palette.fills;
  const kinds = Object.keys(STYLES) as (keyof typeof STYLES)[];
  /** Perceived lightness of an sRGB hex, in the linear space the shader works in. */
  const luma = (hex: number) => {
    const c = new THREE.Color(hex);
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  };

  it("fills every element class, and no two fills are the same colour", () => {
    for (const kind of kinds) expect(MEASURED_FILLS[kind], kind).toBeDefined();
    const colours = [...kinds.map((kind) => MEASURED_FILLS[kind].colour), MEASURED_FILLS.other.colour];
    // A covering falls back to the wall's tint, so those two may match.
    const distinct = colours.filter((_, i) => (kinds[i] as string) !== "covering");
    expect(new Set(distinct).size).toBe(distinct.length);
  });

  it("keeps every fill darker than the paper and lighter than the ink", () => {
    const paper = luma(MEASURED_PAPER);
    const ink = luma(MEASURED_LINE.silhouette);
    for (const kind of kinds) {
      const fill = luma(MEASURED_FILLS[kind].colour);
      expect(fill, kind).toBeLessThan(paper);
      expect(fill, kind).toBeGreaterThan(ink);
    }
    expect(luma(MEASURED_LINE.crease)).toBeGreaterThan(ink);
  });
});

describe("the Drawing styles' fill shaders", () => {
  /** The fragment shader a material gets from an effect, as three.js would build it from these stand-in chunks. */
  const compiled = (id: "drawing-wash" | "drawing-shade", kind: keyof typeof STYLES) => {
    const effect = createEffect(id)!;
    const m = new THREE.MeshLambertMaterial();
    effect.patchMaterial!(m, kind);
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "void main() {\n#include <begin_vertex>\n}",
      fragmentShader: "void main() {\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}",
    };
    m.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    return { m, source: shader.fragmentShader, key: m.customProgramCacheKey() };
  };

  it("draws a cut wall's inside and its top in solid ink in both styles, near black in Shade and warm brown in Wash", () => {
    const shade = compiled("drawing-shade", "wall");
    expect(shade.m.side, "both faces, so the inside of a cut solid is drawn").toBe(THREE.DoubleSide);
    expect(shade.source).toContain("!gl_FrontFacing || mN.y > 0.7");
    const wash = compiled("drawing-wash", "wall");
    expect(wash.source).toContain("!gl_FrontFacing || mN.y > 0.7");
    expect(wash.m.side).toBe(THREE.DoubleSide);
    expect(wash.source).not.toBe(shade.source);
  });

  it("cuts only the kinds that are solid: a door's inside is not poché", () => {
    const door = compiled("drawing-shade", "door");
    expect(door.source).not.toContain("gl_FrontFacing");
    expect(door.m.side).toBe(THREE.FrontSide);
    // A slab is cut where the plane opens it, but its top is a floor, not a cut.
    const slab = compiled("drawing-shade", "slab");
    expect(slab.source).toContain("!gl_FrontFacing");
    expect(slab.source).not.toContain("> 0.7) mFill");
  });

  it("shades softly under the sun in both styles: no ruled hatching of the shade", () => {
    for (const id of ["drawing-shade", "drawing-wash"] as const) {
      const source = compiled(id, "wall").source;
      expect(source, id).toContain("if (uMeasuredSun < 0.5) outgoingLight = measuredFill;");
      expect(source, id).not.toContain("mHandHash(mK1");
      expect(source, id).not.toContain("mInk");
    }
  });

  it("lays white highlights over the lit faces of both styles, except the ground", () => {
    const wall = compiled("drawing-shade", "wall").source;
    expect(wall).toContain("mGlow");
    expect(wall).toContain("vec3(0.97, 0.955, 0.92)");
    expect(wall, "no strokes on a face that points up").toContain("(1.0 - smoothstep(0.45, 0.65, mWorldN.y))");
    expect(compiled("drawing-shade", "terrain").source).not.toContain("mGlow");
    expect(compiled("drawing-shade", "ground").source).not.toContain("mGlow");
    // Wash has highlights too, a little gentler, and keeps grass and soil clear of the strokes as well.
    expect(compiled("drawing-wash", "wall").source).toContain("mGlow");
    expect(compiled("drawing-wash", "grass").source).not.toContain("mGlow");
    // Glass is glinted white in both.
    expect(compiled("drawing-shade", "glazing").source).toContain("vec3(0.96, 0.95, 0.92)");
    expect(compiled("drawing-wash", "glazing").source).toContain("vec3(0.96, 0.95, 0.92)");
  });

  it("keeps the two styles' compiled programs, and a cut kind's from an uncut kind's, apart", () => {
    const keys = [
      compiled("drawing-shade", "wall").key,
      compiled("drawing-wash", "wall").key,
      compiled("drawing-shade", "door").key,
      compiled("drawing-shade", "slab").key,
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("warns a context fill to the sheet's tone in its own shader, and has it follow the Drawing pass's nearest-surface fade", () => {
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "drawing-shade");
    const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(0xd6d7d9) });
    m.userData.customId = "context-model-fade[0,0,0,1000]-d6d7d9";
    f.materials.set("context", m);
    style.apply();
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "void main() {\n#include <begin_vertex>\n}",
      fragmentShader:
        "void main() {\n#include <alphatest_fragment>\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}",
    };
    m.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    // The tint (warm, and darker turned from the viewer) is part of the fill, not the composite, so the ground keeps its colour.
    expect(shader.fragmentShader).toContain("float mTurn = 1.0 - sqrt(max(1.0 - dot(normal.xy, normal.xy), 0.0));");
    expect(shader.fragmentShader).toContain("measuredFill *= vec3(1.0, 0.977, 0.925) * (1.0 - 0.18 * mTurn);");
    // The fade patch reads the nearest surface's fade from the pass when it supplies one, and keeps its own fade otherwise.
    expect(shader.fragmentShader).toContain("texelFetch( uNearestFade, ivec2( gl_FragCoord.xy ), 0 )");
    expect(shader.fragmentShader).toContain("abs( nearestFade.g - uFadeLine ) < 0.5");
    expect(shader.uniforms.uNearestFadeOn!.value, "off until the Drawing pass supplies its target").toBe(0);
  });
});

describe("the Drawing - Shade palette", () => {
  const luma = (hex: number) => {
    const c = new THREE.Color(hex);
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  };

  it("is one warm hue in steps of lightness: no tints, only grey-browns", () => {
    const bytes = (hex: number) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255] as const;
    for (const [kind, fill] of Object.entries(SHADE_PALETTE.fills)) {
      const [r, g, b] = bytes(fill.colour);
      expect(r, kind).toBeGreaterThanOrEqual(g);
      expect(g, kind).toBeGreaterThanOrEqual(b);
      expect(r - b, kind).toBeLessThanOrEqual(14);
    }
  });

  it("tells classes apart by texture where lightness runs close", () => {
    const f = SHADE_PALETTE.fills;
    expect(f.grass.hatch).toBe("diagonal");
    expect(f.soil.hatch).toBe("dense");
    expect(f.glazing.hatch).toBe("glass");
    expect(f.covering.hatch).toBe("clad");
    expect(f.roof.hatch).toBe("roof");
    expect(f.paving.hatch).toBe("paving");
    expect(f.wall.hatch).toBe("courses");
    expect(f.door.hatch).toBe("grain");
    expect(f.structure.hatch).toBe("grain");
    expect(f.ground.hatch).toBe("speck");
  });

  it("draws its texture bolder, and keeps it visible from further, than Drawing - Wash does", () => {
    expect(SHADE_PALETTE.textureDarken).toBeLessThan(WASH_PALETTE.textureDarken);
    expect(SHADE_PALETTE.textureFade.to).toBeLessThan(WASH_PALETTE.textureFade.to);
  });

  it("is an architect's sheet: cut solids in solid ink, highlights, an even pen, flat tone", () => {
    expect(SHADE_PALETTE.poche?.kinds).toEqual(expect.arrayContaining(["wall", "slab"]));
    expect(SHADE_PALETTE.poche?.tops).toContain("wall");
    expect(luma(SHADE_PALETTE.poche!.colour)).toBeLessThan(luma(SHADE_PALETTE.fills.roof.colour));
    expect(SHADE_PALETTE.cutWeight).toBeGreaterThan(1);
    expect(SHADE_PALETTE.wash).toBe(0);
    expect(SHADE_PALETTE.sheet).toBe(true);
    expect(SHADE_PALETTE.sunShade).toBeLessThan(WASH_PALETTE.sunShade);
    const swing = (p: typeof SHADE_PALETTE) => p.pen.pressMax - p.pen.pressMin;
    expect(swing(SHADE_PALETTE)).toBeLessThan(swing(WASH_PALETTE));
    expect(SHADE_PALETTE.pen.densityMin).toBeGreaterThan(WASH_PALETTE.pen.densityMin);
    // But a hand's, not a machine's: the pen still swells and the line drifts a little, which Wash's does not.
    expect(swing(SHADE_PALETTE)).toBeGreaterThan(0.2);
    expect(SHADE_PALETTE.pen.wobble).toBeGreaterThan(0);
    expect(SHADE_PALETTE.pen.wobble).toBeLessThanOrEqual(1.5);
    expect(WASH_PALETTE.pen.wobble).toBeGreaterThan(0);
    expect(WASH_PALETTE.pen.wobble).toBeLessThan(SHADE_PALETTE.pen.wobble);
  });

  it("gives Drawing - Wash a gentler version of the same: warm poché, lighter highlights, full pigment, no sheet", () => {
    expect(WASH_PALETTE.poche).not.toBeNull();
    expect(luma(WASH_PALETTE.poche!.colour)).toBeGreaterThan(luma(SHADE_PALETTE.poche!.colour));
    expect(luma(WASH_PALETTE.poche!.colour)).toBeLessThan(luma(WASH_PALETTE.fills.roof.colour));
    expect(WASH_PALETTE.cutWeight).toBeGreaterThan(1);
    expect(WASH_PALETTE.cutWeight).toBeLessThan(SHADE_PALETTE.cutWeight);
    expect(WASH_PALETTE.highlight!.lift).toBeLessThanOrEqual(SHADE_PALETTE.highlight!.lift);
    expect(WASH_PALETTE.wash).toBe(1);
    expect(WASH_PALETTE.sheet).toBe(false);
  });

  it("adds no colour to the pigment and fills a covering in its own grey", () => {
    expect(SHADE_PALETTE.washRicher).toBe(0);
    expect(SHADE_PALETTE.monochrome).toBe(true);
    expect(WASH_PALETTE.monochrome).toBe(false);
    expect(SHADE_PALETTE.id).not.toBe(WASH_PALETTE.id);
  });
});

describe("the measured pen", () => {
  it("orders the pen's weights from heavy to fine, and its easings so each runs the right way", () => {
    // Silhouette and outside corner are the heavy weights, then class changes, then creases.
    expect(LINE_WIDTH.silhouette).toBeGreaterThan(LINE_WIDTH.classChange);
    expect(LINE_WIDTH.corner).toBeGreaterThan(LINE_WIDTH.classChange);
    expect(LINE_WIDTH.classChange).toBeGreaterThan(LINE_WIDTH.crease);
    // Nearer lines are heavier and farther ones finer, so the depth weight straddles 1.
    expect(DEPTH_WEIGHT.min).toBeLessThan(1);
    expect(DEPTH_WEIGHT.max).toBeGreaterThan(1);
    // An outside corner eases in from the crease test down to a sharper turn; a silhouette eases in over a range.
    expect(CORNER_COS).toBeLessThan(CREASE_COS);
    expect(SIL_FULL).toBeGreaterThan(0.03);
  });

  it("gives Diff's three states colours of their own", () => {
    const { added, changed, removed } = MEASURED_DIFF;
    expect(new Set([added, changed, removed]).size).toBe(3);
    for (const palette of [WASH_PALETTE, SHADE_PALETTE]) {
      const fills = new Set(Object.values(palette.fills).map((f) => f.colour));
      for (const colour of [added, changed, removed]) expect(fills.has(colour)).toBe(false);
    }
  });
});

/**
 * The measured overshoots' CPU side, from world-space edge segments: which pieces are one line, and
 * which ends of a line the pen runs on past and how far. How a stub looks is in viewer-styles.test.ts.
 */
describe("the measured overshoots", () => {
  /** A segment as the edge pass gives it: two points, flattened. */
  const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => [ax, ay, az, bx, by, bz];
  const linesOf = (...segs: number[][]) => mergeLines(new Float32Array(segs.flat()));
  /** Each stub's end, rounded to the millimetre, its outward direction, and its length in metres. */
  const stubList = (s: ReturnType<typeof stubsOf>) =>
    Array.from({ length: s.count }, (_, i) => ({
      at: [0, 1, 2].map((k) => Math.round(s.start[i * 4 + k]! * 1000) / 1000 + 0),
      out: [0, 1, 2].map((k) => Math.round(s.dir[i * 4 + k]!) + 0),
      length: s.start[i * 4 + 3]!,
    }));
  const ends = (s: ReturnType<typeof stubsOf>) =>
    stubList(s)
      .map((t) => t.at.join(","))
      .sort();

  it("merges collinear pieces that touch or overlap into one line, whichever way each runs", () => {
    const lines = linesOf(
      seg(0, 0, 0, 1, 0, 0),
      seg(2, 0, 0, 1, 0, 0), // the same line, the other way round, touching
      seg(1.5, 0, 0, 3, 0, 0), // overlapping
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]!.t1 - lines[0]!.t0).toBeCloseTo(3, 5);
  });

  it("keeps apart pieces with a gap between them, parallel lines and lines at an angle", () => {
    expect(
      linesOf(
        seg(0, 0, 0, 1, 0, 0),
        seg(1.01, 0, 0, 2, 0, 0), // a centimetre's gap
      ),
    ).toHaveLength(2);
    expect(
      linesOf(
        seg(0, 0, 0, 1, 0, 0),
        seg(0, 0.01, 0, 1, 0.01, 0), // parallel, a centimetre apart
      ),
    ).toHaveLength(2);
    expect(
      linesOf(
        seg(0, 0, 0, 1, 0, 0),
        seg(1, 0, 0, 2, 0.1, 0), // turning by about 6 degrees
      ),
    ).toHaveLength(2);
  });

  it("runs a line on past both its ends, by a fraction of its length up to a limit", () => {
    const short = stubsOf(linesOf(seg(0, 0, 0, 1, 0, 0)));
    expect(stubList(short)).toEqual([
      { at: [1, 0, 0], out: [1, 0, 0], length: expect.closeTo(OVERSHOOT.fraction, 6) },
      { at: [0, 0, 0], out: [-1, 0, 0], length: expect.closeTo(OVERSHOOT.fraction, 6) },
    ]);
    // A line's own length goes with its stub, for the shader's line test and shortest stub.
    expect(short.dir[3]).toBeCloseTo(1, 6);
    const long = stubsOf(linesOf(seg(0, 0, 0, 0, 20, 0)));
    expect(stubList(long).map((t) => t.length)).toEqual(
      [OVERSHOOT.metres, OVERSHOOT.metres].map((m) => expect.closeTo(m, 6)),
    );
  });

  it("gives every end of a corner a stub, and none where a faceted curve bends", () => {
    // Two lines meeting square: a corner, each runs on past it.
    const corner = stubsOf(linesOf(seg(0, 0, 0, 1, 0, 0), seg(1, 0, 0, 1, 1, 0)));
    expect(corner.count).toBe(4);
    expect(corner.bends).toBe(0);
    // The same two lines meeting at a turn of 30 degrees: one bending line, with stubs at its two
    // free ends only.
    const turn = (30 * Math.PI) / 180;
    const bend = stubsOf(linesOf(seg(0, 0, 0, 1, 0, 0), seg(1, 0, 0, 1 + Math.cos(turn), Math.sin(turn), 0)));
    expect(bend.bends).toBe(2);
    expect(ends(bend)).toEqual(["0,0,0", `${Math.round((1 + Math.cos(turn)) * 1000) / 1000},0.5,0`]);
  });

  it("stops a line that ends on the middle of another, as a mullion on its frame's head: a T-joint", () => {
    const tee = stubsOf(linesOf(seg(0, 0, 0, 2, 0, 0), seg(1, 0, 0, 1, 1, 0)));
    expect(tee.joints).toBe(1);
    expect(ends(tee)).toEqual(["0,0,0", "1,1,0", "2,0,0"]);
    // A line that stops short of the other by more than the joint's tolerance still runs on.
    const apart = stubsOf(linesOf(seg(0, 0, 0, 2, 0, 0), seg(1, 0.02, 0, 1, 1, 0)));
    expect(apart.joints).toBe(0);
    expect(apart.count).toBe(4);
  });

  it("keeps a vertical line whole when a float's noise tilts its pieces opposite ways", () => {
    // A 0.3 m jamb at x = 5, split at y = 1.1 by a T-vertex one float32 ulp off the line, with a sill
    // ending on it there.
    const x = Math.fround(5 + 4.8e-7);
    const jamb = linesOf(seg(5, 1, 0, x, 1.1, 0), seg(x, 1.1, 0, 5, 1.3, 0));
    expect(jamb).toHaveLength(1);
    expect(jamb[0]!.t1 - jamb[0]!.t0).toBeCloseTo(0.3, 5);
    const withSill = stubsOf(linesOf(seg(5, 1, 0, x, 1.1, 0), seg(x, 1.1, 0, 5, 1.3, 0), seg(4, 1.1, 0, 5, 1.1, 0)));
    expect(withSill.joints).toBe(1);
    expect(
      stubList(withSill)
        .filter((t) => t.out[1] !== 0)
        .map((t) => t.length),
    ).toEqual([0.3, 0.3].map((m) => expect.closeTo(m * OVERSHOOT.fraction, 6)));
  });

  it("joins pieces and ends at odd millimetres that two meshes disagree on below a micron", () => {
    // Two walls in line, their tops at 2.413 m, one a fraction of a micron lower, meeting at x = 3.
    const lines = linesOf(seg(0, 2.413, 0, 3, 2.413, 0), seg(3, 2.413 - 3e-7, 0, 6, 2.413 - 3e-7, 0));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.t1 - lines[0]!.t0).toBeCloseTo(6, 5);
    // A faceted bend whose shared point sits on a millimetre boundary, seen differently by each piece.
    const turn = (30 * Math.PI) / 180;
    const bend = stubsOf(
      linesOf(seg(0, 0, 0, 1.001 - 1.5e-7, 0, 0), seg(1.001 + 1.5e-7, 0, 0, 1.001 + Math.cos(turn), Math.sin(turn), 0)),
    );
    expect(bend.bends).toBe(2);
    expect(bend.count).toBe(2);
  });
});

describe("chainShaderPatch", () => {
  it("runs the earlier patch first and adds its key to the program key", () => {
    const m = new THREE.MeshLambertMaterial();
    const order: string[] = [];
    m.onBeforeCompile = () => order.push("viewer");
    m.customProgramCacheKey = () => "viewer-key";
    chainShaderPatch(m, "effect-key", () => order.push("effect"));
    m.onBeforeCompile({} as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    expect(order).toEqual(["viewer", "effect"]);
    expect(m.customProgramCacheKey()).toBe("viewer-key+effect-key");
  });

  it("keys an unpatched material by the new patch alone, not by its source text", () => {
    const a = new THREE.MeshLambertMaterial();
    const b = new THREE.MeshLambertMaterial();
    chainShaderPatch(a, "one", () => {});
    chainShaderPatch(b, "two", () => {});
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey());
    expect(a.customProgramCacheKey()).toMatch(/\+one$/);
  });
});

/** A context with the little createStyle reads: the Fragments material list, the scene and a renderer that records. */
function fakeContext(
  options: {
    pose?: () => { x: number; y: number; z: number };
    ground?: () => boolean;
    currentModel?: () => FragmentsModel | null;
  } = {},
) {
  const materials = new Map<string, THREE.Material>();
  const removed: THREE.Material[] = [];
  const effects: (StyleEffect | null)[] = [];
  const planVisible: boolean[] = [];
  const scene = new THREE.Scene();
  const ctx: StyleHost = {
    scene,
    fragments: { core: { models: { materials: { list: materials } } } },
    renderer: {
      three: { properties: { remove: (m: THREE.Material) => removed.push(m) } },
      setEffect: (e: StyleEffect | null) => effects.push(e),
    },
    setPlanVisible: (on: boolean) => planVisible.push(on),
    viewState: () => ({ ground: options.ground?.() ?? true, xray: false }),
    currentModel: options.currentModel ?? (() => null),
    cameraPose: options.pose ?? (() => ({ x: 0, y: 10, z: 0 })),
  };
  return { ctx, materials, removed, effects, planVisible, scene };
}

const lambert = (kind: keyof typeof STYLES) => {
  const [r, g, b] = STYLES[kind].rgb;
  return new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace) });
};
const patchedOwn = (m: THREE.Material) =>
  Object.hasOwn(m, "onBeforeCompile") || Object.hasOwn(m, "customProgramCacheKey");
const keyOf = (m: THREE.Material) => (Object.hasOwn(m, "customProgramCacheKey") ? m.customProgramCacheKey() : null);

describe("runtime style switching", () => {
  const setup = (initial: StyleId = "plan") => {
    const f = fakeContext();
    const grid = new THREE.Object3D();
    const style = createStyle(f.ctx, grid, initial);
    const wall = lambert("wall");
    const slab = lambert("slab");
    const sill = lambert("sill");
    const stair = lambert("stair");
    const terrain = lambert("terrain");
    const door = lambert("door");
    const grass = lambert("grass");
    const soil = lambert("soil");
    const all = { wall, slab, sill, stair, terrain, door, grass, soil };
    for (const [name, m] of Object.entries(all)) f.materials.set(name, m);
    style.apply();
    return { ...f, grid, style, ...all, all };
  };

  it("patches plan style's tops and leaves ifc's walls as three.js has them", () => {
    const plan = setup("plan");
    expect(keyOf(plan.wall)).toBe("elmstead-plan-top-1");
    expect(keyOf(plan.sill)).toBe("elmstead-plan-top-3");
    expect(keyOf(plan.slab)).toBe("elmstead-plan-top-2");
    expect(keyOf(plan.grass)).toBe("elmstead-plan-top-2");
    expect(keyOf(plan.soil)).toBe("elmstead-plan-top-2");
    expect(patchedOwn(plan.door)).toBe(false);
    const ifc = setup("ifc");
    for (const m of [ifc.wall, ifc.slab, ifc.sill, ifc.door, ifc.grass, ifc.soil]) expect(patchedOwn(m)).toBe(false);
    // Stairs and the ground's fade belong to every style; the ifc and plan styles' ground also sits
    // behind their grid.
    expect(keyOf(ifc.stair)).toBe("elmstead-stair-bands");
    expect(keyOf(ifc.terrain)).toBe("elmstead-terrain-steady-fade-behind-grid");
    expect(keyOf(plan.terrain)).toBe("elmstead-terrain-steady-fade-behind-grid");
    expect(ifc.terrain.transparent).toBe(true);
  });

  it("restores exactly the old patches going plan to ifc and back", () => {
    const s = setup("plan");
    const before = Object.fromEntries(
      Object.entries(s.all).map(([k, m]) => [k, [m.onBeforeCompile, keyOf(m)] as const]),
    );
    s.removed.length = 0;
    s.style.setStyle("ifc");
    expect(s.style.current()).toBe("ifc");
    for (const m of [s.wall, s.slab, s.sill]) expect(patchedOwn(m)).toBe(false);
    // Only the materials whose patch changed are reset, so nothing else is recompiled.
    // (The ground does not: both styles keep it behind their grid. The stairs, doors and the rest do not.)
    expect(new Set(s.removed)).toEqual(new Set([s.wall, s.slab, s.sill, s.grass, s.soil]));
    s.style.setStyle("plan");
    for (const [k, m] of Object.entries(s.all)) {
      expect(m.onBeforeCompile, k).toBe(before[k]![0]);
      expect(keyOf(m), k).toBe(before[k]![1]);
    }
  });

  it("sets the background, the grid and the plan layers per style", () => {
    const s = setup("plan");
    expect((s.scene.background as THREE.Color).getHexString()).toBe("ffffff");
    expect(s.grid.visible).toBe(true);
    expect(s.planVisible.at(-1)).toBe(true);
    s.style.setStyle("ifc");
    expect((s.scene.background as THREE.Color).getHexString()).toBe("f4f4f2");
    expect(s.grid.visible).toBe(true);
    expect(s.planVisible.at(-1)).toBe(false);
    s.style.setStyle("blueprint");
    // The effect owns its colours: whatever the blueprint effect says its background is.
    const blueprint = createEffect("blueprint");
    expect((s.scene.background as THREE.Color).getHexString()).toBe(
      new THREE.Color(blueprint?.background).getHexString(),
    );
    blueprint?.dispose();
    expect(s.grid.visible).toBe(false);
    expect(s.planVisible.at(-1)).toBe(false);
  });

  it("hands the renderer a fresh effect for a post-processed style, and none for the others", () => {
    const s = setup("plan");
    expect(s.effects).toEqual([null]);
    s.style.setStyle("blueprint");
    expect(s.effects.at(-1)?.id).toBe("blueprint");
    const first = s.effects.at(-1);
    s.style.setStyle("ifc");
    expect(s.effects.at(-1)).toBeNull();
    s.style.setStyle("blueprint");
    expect(s.effects.at(-1)).not.toBe(first);
  });

  it("does nothing when asked for the style already in use", () => {
    const s = setup("ifc");
    const calls = s.effects.length;
    s.removed.length = 0;
    s.style.setStyle("ifc");
    expect(s.effects.length).toBe(calls);
    expect(s.removed).toEqual([]);
  });

  it("weights the sun's shadow on context materials in the lit styles, and leaves them flat in blueprint", () => {
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    const context = new THREE.MeshLambertMaterial({ color: new THREE.Color(GREY) });
    context.userData.customId = `${CONTEXT_MATERIAL_PREFIX}${GREY.toString(16)}`;
    f.materials.set("context", context);
    style.apply();
    expect(keyOf(context)).toBe("elmstead-context-shadow+elmstead-sun-shadow-fade");
    // The patch reads the sun's shadow map, lights the face unblocked, and darkens it at the ground's weight.
    const shader = {
      uniforms: {},
      vertexShader: "",
      fragmentShader:
        "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;\n#include <colorspace_fragment>",
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    context.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain("getShadow( directionalShadowMap[ 0 ]");
    expect(shader.fragmentShader).toMatch(/gl_FragColor\.rgb \*= mix\( 0\.\d+, 1\.0, contextShadow \);/);
    // The Drawing styles light their tints with the sun, so they keep the shadow patch under their own.
    style.setStyle("drawing-wash");
    expect(keyOf(context)).toMatch(/^elmstead-context-shadow\+/);
    // Blueprint's fills are flat and unlit: no shadow on context.
    style.setStyle("blueprint");
    expect(keyOf(context) ?? "").not.toContain("elmstead-context-shadow");
  });

  it("thins every sun shadow by its caster's fade once a fading context model is in the scene", () => {
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    const wall = lambert("wall");
    f.materials.set("wall", wall);
    style.apply();
    expect(patchedOwn(wall), "with no fading caster the wall keeps three.js's own shader").toBe(false);
    const fading = new THREE.MeshLambertMaterial({ color: new THREE.Color(GREY) });
    fading.userData.customId = contextMaterialId(GREY, {
      from: { x: 0, y: 0 },
      to: { x: 0, y: 7425 },
    });
    f.materials.set("fading", fading);
    // The viewer's material hook hands the fading material to the style as it arrives: every receiver follows it.
    style.patchMaterial(fading);
    expect(keyOf(wall)).toContain("elmstead-sun-shadow-fade");
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "",
      fragmentShader: "void main() {\n#include <lights_fragment_begin>\n}",
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    wall.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.uniforms.uShadowFadeMap, "the shared caster-fade map uniform").toBe(shadowCasterFade.map);
    expect(shader.uniforms.uShadowFadeOn, "the shared switch uniform").toBe(shadowCasterFade.on);
    expect(shader.fragmentShader).toContain("float elmsteadShadowFade( float visibility, vec4 shadowCoord )");
    expect(shader.fragmentShader).toContain("elmsteadShadowFade( getShadow( directionalShadowMap[ i ]");
    expect(shader.fragmentShader).not.toContain("#include <lights_fragment_begin>");
    // A fading context surface ignores shadows from fading casters, so a ghost does not shade itself inside.
    const fadingShader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "",
      fragmentShader:
        "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;\n#include <colorspace_fragment>",
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    fading.onBeforeCompile(fadingShader, {} as THREE.WebGLRenderer);
    expect(fadingShader.fragmentShader).toContain(
      "contextWorldN.y > 0.9 ? elmsteadShadowFade( contextVis, vDirectionalShadowCoord[ 0 ] ) : elmsteadShadowFadeWithoutGhosts( contextVis, vDirectionalShadowCoord[ 0 ] )",
    );
  });

  it("patches a material Fragments makes after a switch by the style current then", () => {
    const s = setup("plan");
    s.style.setStyle("ifc");
    const late = lambert("wall"); // e.g. the faded copy Transparency makes
    s.materials.set("late", late); // Fragments lists it, and the viewer's hook patches it
    s.style.patchMaterial(late);
    expect(patchedOwn(late)).toBe(false);
    s.style.setStyle("plan");
    expect(keyOf(late)).toBe("elmstead-plan-top-1"); // the switch reaches it as well
    const lateStair = lambert("stair");
    s.style.patchMaterial(lateStair);
    expect(keyOf(lateStair)).toBe("elmstead-stair-bands");
  });

  it("applies an effect's own material patch on top of the viewer's, and removes it with the style", () => {
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    const wall = lambert("wall");
    const stair = lambert("stair");
    f.materials.set("wall", wall);
    f.materials.set("stair", stair);
    const effect: StyleEffect = {
      id: "blueprint",
      createPasses: () => [],
      patchMaterial: (m, kind) => {
        if (kind === "wall" || kind === "stair") chainShaderPatch(m, "test-unlit", () => {});
      },
      dispose() {},
    };
    // Hand the style an effect the way the registry would, by registering one for the test.
    const real = EFFECTS.blueprint;
    EFFECTS.blueprint = () => effect;
    try {
      style.setStyle("blueprint");
      expect(keyOf(wall)).toMatch(/\+test-unlit$/);
      expect(keyOf(stair)).toBe("elmstead-stair-bands+test-unlit");
      style.setStyle("ifc");
      expect(patchedOwn(wall)).toBe(false);
      expect(keyOf(stair)).toBe("elmstead-stair-bands");
    } finally {
      EFFECTS.blueprint = real!;
    }
  });
});

describe("the effects' own geometry passes", () => {
  const ctx = {
    renderer: {} as THREE.WebGLRenderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    width: 64,
    height: 48,
    pixelRatio: 1,
    xray: false,
    sunActive: false,
    groundY: 0,
  };

  it("are cut by the viewer's storey-sweep clipping plane, as the colour pass is", () => {
    const blueprint = new BlueprintPass(ctx, () => 0, [0, 0], new Set());
    const override = (blueprint as unknown as { override: THREE.ShaderMaterial }).override;
    expect(override.clipping).toBe(true);
    expect(override.vertexShader).toContain("clipping_planes_vertex");
    expect(override.fragmentShader).toContain("clipping_planes_fragment");
    blueprint.dispose();
  });

  it("never call smoothstep with its edges reversed, in any effect's shaders", () => {
    // A numeric edge, or a name with a numeric offset (`lo`, `lo + 0.04`); other expressions are not judged.
    const edge = /^\s*(?:(-?\d+(?:\.\d+)?)|(\w+)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?)\s*$/;
    const parse = (text: string) => {
      const m = edge.exec(text);
      if (!m) return null;
      if (m[1] !== undefined) return { name: "", at: Number(m[1]) };
      return { name: m[2]!, at: m[3] === "-" ? -Number(m[4]) : Number(m[4] ?? 0) };
    };
    const dir = join(import.meta.dirname, "../src/frontend/scene/effects");
    const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(8);
    let judged = 0;
    for (const file of files) {
      const source = readFileSync(join(dir, file), "utf8");
      for (const [call, a, b] of source.matchAll(/(?<![.\w])smoothstep\(\s*([^,()]+),\s*([^,()]+),/g)) {
        const [lo, hi] = [parse(a!), parse(b!)];
        if (!lo || !hi || lo.name !== hi.name) continue;
        judged++;
        expect(lo.at, `${file}: ${call}...`).toBeLessThan(hi.at);
      }
    }
    expect(judged, "the scan found the shaders' smoothsteps").toBeGreaterThan(0);
  });

  // A deliberate lint against one known mistake, not a test of behaviour (that needs a GPU, and the
  // dashes' look is judged by looking: docs/rendering.md): dashes measured along the screen's
  // diagonal (`px.x + px.y`) give every edge the same dash phase whichever way it runs. It forbids that
  // form and says nothing about how the right one is spelled, so a rename or a rewrite that measures
  // along the edge still passes.
  it("does not measure the blueprint's hidden-line dashes on a screen diagonal", () => {
    expect(blueprintComposite).not.toMatch(/px\.x\s*\+\s*px\.y/);
  });
});

/** A building that sets (or leaves out) a ground level, in mm: all groundPlaneY and createStyle read of a model. */
const building = (groundLevel?: number) => ({ building: { groundLevel }, storeys: [] }) as unknown as BuildingModel;

describe("where the grids lie", () => {
  it("is the model's ground level in metres: 0 when it has none, and for a viewer with no model JSON", () => {
    expect(groundPlaneY(null)).toBe(0);
    expect(groundPlaneY(building())).toBe(0);
    expect(groundPlaneY(building(0))).toBe(0);
    expect(groundPlaneY(building(-600))).toBeCloseTo(-0.6, 12);
    expect(groundPlaneY(building(1250))).toBeCloseTo(1.25, 12);
  });

  it("puts the IFC style's grid at the ground level, not at the lowest point of anything drawn", () => {
    const f = fakeContext();
    const grid = new THREE.Object3D();
    const style = createStyle(f.ctx, grid, "ifc");
    // A mesh far below the ground is in the scene and shown: the grid ignores it.
    const basement = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), new THREE.MeshLambertMaterial());
    basement.position.y = -5;
    f.scene.add(basement);
    style.setModel(building(-600));
    expect(style.groundY()).toBeCloseTo(-0.6, 12);
    expect(grid.position.y).toBeCloseTo(-0.6, 12);
    expect(style.gridY()).toBeCloseTo(-0.6, 12);
    basement.visible = false;
    expect(style.gridY()).toBeCloseTo(-0.6, 12);
    // A revision with no ground level of its own, then no model at all.
    style.setModel(building());
    expect(grid.position.y).toBe(0);
    style.setModel(null);
    expect(style.gridY()).toBe(0);
  });

  it("has a grid in the ifc, plan and blueprint styles, and reads the blueprint's from its effect", () => {
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "plan");
    style.setModel(building(-600));
    style.apply();
    expect(style.gridY(), "plan draws the viewer's grid").toBeCloseTo(-0.6, 12);
    style.setStyle("ifc");
    expect(style.gridY()).toBeCloseTo(-0.6, 12);
    style.setStyle("drawing-wash");
    expect(style.gridY(), "drawing-wash has no grid").toBeNull();
    style.setStyle("blueprint");
    const effect = f.effects.at(-1)!;
    expect(effect.id).toBe("blueprint");
    expect(style.gridY(), "the blueprint's own, which it has not been told of yet").toBe(effect.gridY!());
    effect.update!({ ...contextAt(-0.6), scene: f.scene });
    expect(style.gridY()).toBeCloseTo(-0.6, 12);
    effect.dispose();
  });

  /** An effect context at a ground level, with the camera looking at the origin from above. */
  function contextAt(groundY: number) {
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
    camera.position.set(8, 6, 8);
    camera.lookAt(0, 0, 0);
    return {
      renderer: {} as THREE.WebGLRenderer,
      scene: new THREE.Scene(),
      camera,
      width: 64,
      height: 64,
      pixelRatio: 1,
      xray: false,
      sunActive: false,
      groundY,
    };
  }

  it("draws the blueprint's grid at the ground level every frame, whatever meshes are shown", () => {
    const effect = createEffect("blueprint")!;
    const ctx = contextAt(-0.6);
    const lambert = () => new THREE.MeshLambertMaterial();
    const basement = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), lambert());
    basement.position.y = -4.5; // a basement far under the ground
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4), lambert());
    roof.position.y = 5;
    ctx.scene.add(basement, roof);
    effect.update!(ctx);
    expect(effect.gridY!()).toBeCloseTo(-0.6, 12);
    // Hide the basement (a storey hidden) and the roof, and show nothing: the grid does not move.
    basement.visible = false;
    effect.update!(ctx);
    expect(effect.gridY!()).toBeCloseTo(-0.6, 12);
    roof.visible = false;
    effect.update!(ctx);
    expect(effect.gridY!()).toBeCloseTo(-0.6, 12);
    // The viewer moves it with the model, and only then.
    effect.update!({ ...ctx, groundY: 0 });
    expect(effect.gridY!()).toBe(0);
    effect.dispose();
  });

  it("ranks the grid in the depth buffer between the floors and the ground, and draws it after the ground", () => {
    expect(FRAGMENTS_BIAS).toBeLessThan(GRID_BIAS);
    expect(GRID_BIAS).toBeLessThan(TERRAIN_BIAS);
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true }));
    prepareGrid(grid);
    const m = grid.material as THREE.ShaderMaterial;
    expect([m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]).toEqual([true, GRID_BIAS, GRID_BIAS]);
    expect(m.depthWrite).toBe(false);
    expect(grid.renderOrder).toBeGreaterThan(0);
    // Fragments' materials get the floors' rank; the style gives the ground's material the furthest.
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    const slab = lambert("slab");
    const terrain = lambert("terrain");
    f.materials.set("terrain", terrain); // Fragments lists it, so a style switch reaches it
    for (const material of [slab, terrain]) setDepthBias(material, FRAGMENTS_BIAS);
    style.patchMaterial(slab);
    style.patchMaterial(terrain);
    expect(slab.polygonOffsetFactor).toBe(FRAGMENTS_BIAS);
    expect([terrain.polygonOffsetFactor, terrain.polygonOffsetUnits]).toEqual([TERRAIN_BIAS, TERRAIN_BIAS]);
    // The plan style has the same grid as the ifc style, so its ground is pushed back too: the others keep
    // Fragments' own.
    for (const id of ["plan", "blueprint", "ifc", "plan"] as const) {
      style.setStyle(id);
      const want = id === "ifc" || id === "plan" ? TERRAIN_BIAS : FRAGMENTS_BIAS;
      expect([id, terrain.polygonOffsetFactor, terrain.polygonOffsetUnits]).toEqual([id, want, want]);
    }
  });
});

describe("the horizon field", () => {
  /** The cottage, so the field has a real ground surface; its plan extent is 8 m × 6.2 m. */
  async function cottage(): Promise<BuildingModel> {
    const loaded = await loadModel("models/examples/example-cottage");
    if (!loaded.ok) throw new Error(loaded.issues.map((i) => i.message).join("\n"));
    return loaded.value.model;
  }

  /** A model whose only mesh carries the terrain colour, so `findTerrainMaterial` finds it. */
  function modelWithTerrain(): { model: FragmentsModel; terrain: THREE.MeshLambertMaterial } {
    const terrain = lambert("terrain");
    const object = new THREE.Group();
    object.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), terrain));
    // The style reads only `object` of a Fragments model.
    return { model: { object } as unknown as FragmentsModel, terrain };
  }

  /** The field's group, the only one createStyle adds to the scene. */
  const field = (scene: THREE.Scene) => {
    const group = scene.children.find((child): child is THREE.Group => child instanceof THREE.Group);
    if (!group) throw new Error("the horizon field is not in the scene");
    return group;
  };

  const geometryOf = (scene: THREE.Scene) => (field(scene).children[0] as THREE.Mesh).geometry;

  it("builds the ring once, and rebuilds it only when the eye has moved an eighth of its reach or the view has risen a tenth", async () => {
    let pose = { x: 0, y: 10, z: 0 };
    const f = fakeContext({ pose: () => pose, currentModel: () => modelWithTerrain().model });
    const style = createStyle(f.ctx, new THREE.Object3D(), "plan");
    style.setModel(await cottage());
    style.refreshHorizon();
    const built = geometryOf(f.scene);
    expect(built.getAttribute("position").count, "the ring is drawn").toBeGreaterThan(0);
    // At 10 m up the reach is 10 m × 1,000, in plan millimetres: 10 km. The eye must move an
    // eighth of that (1.25 km) before the ring follows it.
    pose = { ...pose, x: 1000 };
    style.followCamera();
    expect(geometryOf(f.scene), "a short move leaves the ring alone").toBe(built);
    pose = { ...pose, x: 1300 };
    style.followCamera();
    expect(geometryOf(f.scene), "a move past an eighth of the reach rebuilds it").not.toBe(built);
    // The reach follows the height too: 10.9 m is under a tenth more than 10 m, 11.1 m is over it.
    const afterMove = geometryOf(f.scene);
    pose = { ...pose, y: 10.9 };
    style.followCamera();
    expect(geometryOf(f.scene), "a small rise leaves the ring alone").toBe(afterMove);
    pose = { ...pose, y: 11.1 };
    style.followCamera();
    expect(geometryOf(f.scene), "a rise past a tenth of the reach rebuilds it").not.toBe(afterMove);
  });

  it("returns a finite field and far plane for a camera the URL made absurd", async () => {
    // ?camera= accepts any finite number; 1e306 overflows the millimetre maths.
    const f = fakeContext({
      pose: () => ({ x: 1e306, y: 1e306, z: -1e306 }),
      currentModel: () => modelWithTerrain().model,
    });
    const style = createStyle(f.ctx, new THREE.Object3D(), "plan");
    style.setModel(await cottage());
    style.refreshHorizon();
    const far = style.followCamera();
    expect(Number.isFinite(far), "the far plane stays finite").toBe(true);
    for (const mesh of field(f.scene).children as THREE.Mesh[]) {
      const positions = mesh.geometry.getAttribute("position").array as Float32Array;
      expect(
        positions.every((v) => Number.isFinite(v)),
        "the ring's vertices stay finite",
      ).toBe(true);
    }
    // And the camera can come back: the ring keeps following rather than sticking at the absurd pose.
    const absurd = geometryOf(f.scene);
    f.ctx.cameraPose = () => ({ x: 0, y: 10, z: 0 });
    style.followCamera();
    expect(geometryOf(f.scene), "a sane pose rebuilds the ring").not.toBe(absurd);
  });

  it("shows only with the model's terrain material, the ground and a style that draws it", async () => {
    let ground = true;
    const wall = lambert("wall");
    const bare = { object: new THREE.Group() } as unknown as FragmentsModel;
    (bare.object as THREE.Group).add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wall));
    let current = modelWithTerrain();
    const f = fakeContext({ ground: () => ground, currentModel: () => current.model });
    const style = createStyle(f.ctx, new THREE.Object3D(), "plan");
    style.setModel(await cottage());
    expect(field(f.scene).visible, "hidden until the model's material is in the scene").toBe(false);
    style.refreshHorizon();
    expect(field(f.scene).visible).toBe(true);
    expect((field(f.scene).children[0] as THREE.Mesh).material, "the field shares the slab's material").toBe(
      current.terrain,
    );
    // The ground switch, and a style that draws no ground.
    ground = false;
    style.apply();
    expect(field(f.scene).visible, "hidden with the ground").toBe(false);
    ground = true;
    style.apply();
    expect(field(f.scene).visible, "shown with the ground again").toBe(true);
    style.setStyle("blueprint");
    expect(field(f.scene).visible, "hidden in blueprint").toBe(false);
    style.setStyle("plan");
    expect(field(f.scene).visible, "shown again outside blueprint").toBe(true);
    // A model with no terrain material shows none, and unloading hides the field entirely.
    current = { model: bare, terrain: current.terrain };
    style.setModel(await cottage());
    style.refreshHorizon();
    expect(field(f.scene).visible, "hidden without a terrain material").toBe(false);
    current = modelWithTerrain();
    style.setModel(await cottage());
    style.refreshHorizon();
    style.setModel(null);
    expect(field(f.scene).visible, "hidden with no model").toBe(false);
    expect(style.horizon()).toBeNull();
  });

  it("takes its meshes out of the scene on dispose", async () => {
    const f = fakeContext({ currentModel: () => modelWithTerrain().model });
    const style = createStyle(f.ctx, new THREE.Object3D(), "plan");
    style.setModel(await cottage());
    style.refreshHorizon();
    expect(f.scene.children).toContain(field(f.scene));
    style.dispose();
    expect(f.scene.children, "the field is gone from the scene").toEqual([]);
  });
});

describe("wall coverings in the viewer", () => {
  const GREEN = "#7b8c4c";
  /** The cottage with one covered wall: enough of a model for the style to read. */
  const coveredModel = async (): Promise<BuildingModel> => {
    const [{ default: cottage }, { BuildingModelSchema }] = await Promise.all([
      import("../models/examples/example-cottage/index.js"),
      import("../src/shared/schema/schema.js"),
    ]);
    const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
    m.storeys[0]!.walls[0]!.covering = { face: "right", colour: GREEN };
    return m;
  };
  const green = () => new THREE.MeshLambertMaterial({ color: new THREE.Color().setStyle(GREEN, THREE.SRGBColorSpace) });

  it("recognises the colours the model names as coverings, and forgets them with the model", async () => {
    const covered = await coveredModel();
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    const m = green();
    expect(styleOfColour(m.color), "an unnamed colour is no kind").toBeUndefined();
    style.setModel(covered);
    expect(styleOfColour(m.color)).toBe("covering");
    expect(styleOfColour(lambert("wall").color), "a wall is still a wall").toBe("wall");
    style.setModel(null);
    expect(styleOfColour(m.color)).toBeUndefined();
  });

  it("draws a covering in the ifc and Drawing styles, and leaves it out of the others and with exterior off", async () => {
    const covered = await coveredModel();
    const f = fakeContext();
    const style = createStyle(f.ctx, new THREE.Object3D(), "ifc");
    style.setModel(covered);
    const m = green();
    f.materials.set("covering", m);
    const shown = (id: StyleId) => {
      style.setStyle(id);
      return m.visible;
    };
    expect(shown("ifc")).toBe(true);
    expect(shown("drawing-wash")).toBe(true);
    expect(shown("drawing-shade")).toBe(true);
    expect(shown("plan")).toBe(false);
    expect(shown("blueprint")).toBe(false);
    expect(shown("ifc"), "back again: nothing sticks").toBe(true);
    style.setExterior(false);
    expect(m.visible, "exterior off").toBe(false);
    style.setExterior(true);
    expect(m.visible).toBe(true);
    style.setModel(null);
  });
});
