/**
 * The style effects' registry and the runtime switching of material patches, without a browser: the
 * registry agrees with lib/view-style.ts, an effect honours the StyleEffect contract, and switching
 * plan to ifc to plan gives every material back exactly the patches it started with. How the pictures
 * look is in tests/viewer-styles.test.ts.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { STYLES } from "../src/shared/ifc/styles.js";
import { isPostProcessed, STYLE_IDS, type StyleId } from "../src/frontend/lib/view-style.js";
import { chainShaderPatch, createEffect, EFFECTS } from "../src/frontend/scene/effects/index.js";
import { GONE_OPACITY, type StyleEffect } from "../src/frontend/scene/effects/types.js";
import { createStyle, type StyleHost } from "../src/frontend/scene/style.js";
import {
  BlueprintPass,
  compositeFragment as blueprintComposite,
} from "../src/frontend/scene/effects/blueprint-pass.js";
import { SketchPass } from "../src/frontend/scene/effects/sketch-pass.js";
import { geometryFragment, geometryVertex } from "../src/frontend/scene/effects/sketch-shaders.js";

describe("the effect registry", () => {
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
    });
    expect(passes.length).toBeGreaterThan(0);
    for (const pass of passes) pass.dispose?.();
    expect(() => effect.dispose()).not.toThrow();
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
function fakeContext() {
  const materials = new Map<string, THREE.Material>();
  const removed: THREE.Material[] = [];
  const effects: (StyleEffect | null)[] = [];
  const planVisible: boolean[] = [];
  const scene = new THREE.Scene();
  const ctx = {
    scene,
    fragments: { core: { models: { materials: { list: materials } } } },
    renderer: {
      three: { properties: { remove: (m: THREE.Material) => removed.push(m) } },
      setEffect: (e: StyleEffect | null) => effects.push(e),
    },
    setPlanVisible: (on: boolean) => planVisible.push(on),
  } as unknown as StyleHost;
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
    const all = { wall, slab, sill, stair, terrain, door };
    for (const [name, m] of Object.entries(all)) f.materials.set(name, m);
    style.apply();
    return { ...f, grid, style, ...all, all };
  };

  it("patches plan style's tops and leaves ifc's walls as three.js has them", () => {
    const plan = setup("plan");
    expect(keyOf(plan.wall)).toBe("elmstead-plan-top-1");
    expect(keyOf(plan.sill)).toBe("elmstead-plan-top-3");
    expect(keyOf(plan.slab)).toBe("elmstead-plan-top-2");
    expect(patchedOwn(plan.door)).toBe(false);
    const ifc = setup("ifc");
    for (const m of [ifc.wall, ifc.slab, ifc.sill, ifc.door]) expect(patchedOwn(m)).toBe(false);
    // Stairs and the ground's fade belong to every style.
    expect(keyOf(ifc.stair)).toBe("elmstead-stair-bands");
    expect(keyOf(ifc.terrain)).toBe("elmstead-terrain-fade");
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
    expect(new Set(s.removed)).toEqual(new Set([s.wall, s.slab, s.sill]));
    s.style.setStyle("plan");
    for (const [k, m] of Object.entries(s.all)) {
      expect(m.onBeforeCompile, k).toBe(before[k]![0]);
      expect(keyOf(m), k).toBe(before[k]![1]);
    }
  });

  it("sets the background, the grid and the plan layers per style", () => {
    const s = setup("plan");
    expect((s.scene.background as THREE.Color).getHexString()).toBe("ffffff");
    expect(s.grid.visible).toBe(false);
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
    s.style.setStyle("sketch");
    expect(s.effects.at(-1)?.id).toBe("sketch");
    const first = s.effects.at(-1);
    s.style.setStyle("ifc");
    expect(s.effects.at(-1)).toBeNull();
    s.style.setStyle("sketch");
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
  };

  it("are cut by the viewer's storey-sweep clipping plane, as the colour pass is", () => {
    const blueprint = new BlueprintPass(ctx, () => 0, [0, 0], new Set());
    const override = (blueprint as unknown as { override: THREE.ShaderMaterial }).override;
    expect(override.clipping).toBe(true);
    expect(override.vertexShader).toContain("clipping_planes_vertex");
    expect(override.fragmentShader).toContain("clipping_planes_fragment");
    blueprint.dispose();
    const sketch = new SketchPass(ctx);
    expect((sketch as unknown as { geometryMaterial: THREE.ShaderMaterial }).geometryMaterial.clipping).toBe(true);
    sketch.dispose();
    expect(geometryVertex).toContain("clipping_planes_vertex");
    expect(geometryFragment).toContain("clipping_planes_fragment");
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
    expect(judged, "the scan found the shaders' smoothsteps").toBeGreaterThan(10);
  });

  it("measures the blueprint's hidden-line dashes along the edge, not on a screen diagonal", () => {
    expect(blueprintComposite).not.toMatch(/px\.x\s*\+\s*px\.y/);
    expect(blueprintComposite).toContain("dashOf(dot(px, vec2(-o.y, o.x))");
  });
});

describe("the sketch's ink for faded surfaces", () => {
  const ctx = {
    renderer: {} as THREE.WebGLRenderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    width: 64,
    height: 48,
    pixelRatio: 1,
    xray: false,
  };
  const meshOf = (opacity: number, transparent = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ opacity, transparent }));
    return m;
  };
  const select = (pass: SketchPass, mode: "solid" | "ghost", mesh: THREE.Mesh) => {
    const inner = pass as unknown as { mode: string; select(o: THREE.Object3D): void; hidden: THREE.Object3D[] };
    inner.mode = mode;
    inner.hidden.length = 0;
    mesh.visible = true;
    inner.select(mesh);
    return mesh.visible;
  };

  it("draws a faded surface as a ghost, and leaves out one that has faded nearly away", () => {
    const pass = new SketchPass(ctx);
    expect(select(pass, "solid", meshOf(1, false))).toBe(true);
    expect(select(pass, "ghost", meshOf(1, false))).toBe(false);
    expect(select(pass, "ghost", meshOf(0.5))).toBe(true);
    expect(select(pass, "solid", meshOf(0.5))).toBe(false);
    // A hidden storey rests at 4 percent (Fragments) and a storey fading is out of the drawing for its faintest tenth.
    expect(select(pass, "ghost", meshOf(0.0408))).toBe(false);
    expect(select(pass, "solid", meshOf(0.0408))).toBe(false);
    expect(select(pass, "ghost", meshOf(GONE_OPACITY - 0.01))).toBe(false);
    expect(select(pass, "ghost", meshOf(GONE_OPACITY + 0.01))).toBe(true);
    pass.dispose();
  });
});
