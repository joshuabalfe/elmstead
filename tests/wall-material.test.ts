/**
 * A wall's material: the schema field, the helper that sets it, its IFC surface style, the plan's
 * hatch (and the flat wall-top overlay), and the viewer's recognition of the three colours.
 */
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import cottage from "../models/examples/example-cottage/index.js";
import { mm, pt, wall } from "../src/backend/model/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { styleOfColour } from "../src/frontend/scene/style-of.js";
import { renderPlan, renderWallTops } from "../src/shared/render/plan.js";
import { C } from "../src/shared/render/style.js";
import { SHADE_PALETTE, WASH_PALETTE, type DrawingPalette } from "../src/frontend/scene/effects/measured-palette.js";
import { createEffect } from "../src/frontend/scene/effects/index.js";
import { setCoveringColours } from "../src/frontend/scene/style-of.js";

const clone = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
const text = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));

describe("wall material schema", () => {
  const w = {
    id: "w",
    start: { x: 0, y: 0 },
    end: { x: 1000, y: 0 },
    thickness: 200,
    height: 2400,
    justification: "left",
  };
  const parse = (extra: Record<string, unknown>) =>
    BuildingModelSchema.shape.storeys.element.shape.walls.element.safeParse({ ...w, ...extra });

  it("accepts stone, brick and timber", () => {
    for (const material of ["stone", "brick", "timber"]) expect(parse({ material }).success).toBe(true);
  });

  it("rejects an unknown material", () => {
    expect(parse({ material: "concrete" }).success).toBe(false);
  });

  it("has no material unless one is given, and sits beside a covering", () => {
    const bare = parse({});
    expect(bare.success).toBe(true);
    expect(bare.success && "material" in bare.data).toBe(false);
    expect(parse({ material: "stone", covering: { face: "right", colour: "#7c8764" } }).success).toBe(true);
  });
});

describe("wall helper", () => {
  it("passes a material through, or leaves the field out", () => {
    const opts = { thickness: mm(200), height: mm(2400) };
    const stone = wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), { ...opts, material: "stone" });
    expect(stone.material).toBe("stone");
    const bare = wall("w", pt(mm(0), mm(0)), pt(mm(1000), mm(0)), opts);
    expect("material" in bare).toBe(false);
  });
});

describe("wall material colours", () => {
  it("appends new entries last, keeping every existing class number", () => {
    // The blueprint style numbers material classes by index, so entries only ever append: the
    // three wall materials keep their places, and the canopy (ELM-89) and the surround (ELM-91) come after them.
    expect(Object.keys(STYLES).slice(-5)).toEqual(["stone", "brick", "timber", "canopy", "surround"]);
  });

  it("keeps each material colour far enough from every other style for the viewer to recognise it", () => {
    const toLinear = (c: number) => (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    for (const mine of ["stone", "brick", "timber"] as const) {
      const rgb = STYLES[mine].rgb.map(toLinear);
      for (const [name, { rgb: other }] of Object.entries(STYLES)) {
        if (name === mine) continue;
        const d = Math.hypot(...other.map((c, i) => toLinear(c) - rgb[i]!));
        expect(d, `${mine} against ${name}`).toBeGreaterThanOrEqual(0.02);
      }
      const [r, g, b] = STYLES[mine].rgb;
      const colour = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
      expect(styleOfColour(colour), mine).toBe(mine);
    }
  });
});

describe("wall materials in IFC", () => {
  /** The surface style name of each wall's body, by the wall's Tag. */
  const wallStyles = (ifc: string): Map<string, string[]> => {
    const nameOf = new Map<string, string>();
    for (const m of ifc.matchAll(/#(\d+)=IFCSURFACESTYLE\('([^']*)'/g)) nameOf.set(m[1]!, m[2]!);
    const styleOf = new Map<string, string>();
    for (const m of ifc.matchAll(/#\d+=IFCSTYLEDITEM\(#(\d+),\(#(\d+)\)/g)) styleOf.set(m[1]!, nameOf.get(m[2]!)!);
    const styles = new Map<string, string[]>();
    for (const m of ifc.matchAll(/#(\d+)=IFCWALL\('[^']*',\$,'[^']*',\$,\$,#\d+,#(\d+),'([^']*)'/g)) {
      const shape = ifc.match(new RegExp(`#${m[2]}=IFCPRODUCTDEFINITIONSHAPE\\(\\$,\\$,\\(([^)]*)\\)\\)`))!;
      // The body is the last representation: walls carry an Axis before it, dormer walls do not.
      const bodyRef = shape[1]!.split(",").at(-1)!.trim().slice(1);
      const body = ifc.match(
        new RegExp(`#${bodyRef}=IFCSHAPEREPRESENTATION\\([^,]+,'Body','SweptSolid',\\(([^)]*)\\)\\)`),
      )!;
      styles.set(
        m[3]!,
        body[1]!.split(",").map((s) => styleOf.get(s.trim().slice(1))!),
      );
    }
    return styles;
  };

  it("styles a material wall with its own colour, flat or pitched", async () => {
    const m = clone();
    m.storeys[0]!.walls[0]!.material = "stone";
    m.storeys[0]!.walls[1]!.material = "timber";
    const attic = m.storeys.find((s) => s.walls.some((w) => w.id === "wall-attic-west"))!;
    attic.walls.find((w) => w.id === "wall-attic-west")!.material = "brick";
    const styles = wallStyles(await text(m));
    expect(styles.get(m.storeys[0]!.walls[0]!.id)).toEqual(["stone"]);
    expect(styles.get(m.storeys[0]!.walls[1]!.id)).toEqual(["timber"]);
    expect(styles.get("wall-attic-west")).toEqual(["brick"]);
  });

  it("leaves an unmarked model's colours exactly as before", async () => {
    const base = await text(clone());
    expect(base).not.toMatch(/IFCSURFACESTYLE\('(stone|brick|timber)'/);
    const marked = clone();
    marked.storeys[0]!.walls[0]!.material = "stone";
    const styles = wallStyles(await text(marked));
    expect(styles.get(marked.storeys[0]!.walls[1]!.id)).toEqual(["wall"]);
    expect(base).toMatch(/IFCSURFACESTYLE\('wall'/);
  });
});

describe("wall materials in the Drawing styles", () => {
  it("fills each material with a texture and cuts it solid in both palettes", () => {
    for (const p of [WASH_PALETTE, SHADE_PALETTE]) {
      for (const k of ["stone", "brick", "timber"] as const) {
        expect(p.fills[k].hatch, `${p.id} ${k}`).toBeDefined();
        expect(p.poche!.kinds, `${p.id} ${k}`).toContain(k);
        expect(p.poche!.tops, `${p.id} ${k}`).toContain(k);
      }
    }
  });
});

describe("a covering on a material wall in the Drawing styles", () => {
  const GREEN = "#7b8c4c";
  type Base = "wall" | "stone" | "brick" | "timber";
  /** The cottage with the same covering on two walls, whose materials the caller sets. */
  const covered = (a: Base | undefined, b: Base | undefined) => {
    const m = clone();
    for (const [i, mat] of [a, b].entries()) {
      const w = m.storeys[0]!.walls[i]!;
      w.covering = { face: "right", colour: GREEN };
      if (mat && mat !== "wall") w.material = mat;
    }
    return m;
  };
  const green = () => new THREE.MeshLambertMaterial({ color: new THREE.Color().setStyle(GREEN, THREE.SRGBColorSpace) });
  const glsl = (hex: number) => {
    const c = new THREE.Color(hex);
    return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
  };
  /** The tint a covering gets from a base fill, as the fill shader carries it. */
  const tint = (palette: DrawingPalette, base: Base, m: THREE.MeshLambertMaterial) => {
    let colour = m.color;
    if (palette.monochrome) {
      const l = colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722;
      colour = new THREE.Color(l, l * 0.98, l * 0.95);
    }
    return glsl(new THREE.Color(palette.fills[base].colour).lerp(colour, palette.coveringToward).getHex());
  };
  /** The fill shader a covering material gets, with the model's covering colours named. */
  const source = (id: "drawing-wash" | "drawing-shade", model: BuildingModel) => {
    setCoveringColours(model);
    const m = green();
    createEffect(id)!.patchMaterial!(m, "covering");
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: "void main() {\n#include <begin_vertex>\n}",
      fragmentShader: "void main() {\n#include <normal_fragment_begin>\n#include <opaque_fragment>\n}",
    };
    m.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    return shader.fragmentShader;
  };
  afterEach(() => setCoveringColours(null));

  it("pushes the covering from its host material's tint, not the generic wall's", () => {
    for (const [id, palette] of [
      ["drawing-wash", WASH_PALETTE],
      ["drawing-shade", SHADE_PALETTE],
    ] as const) {
      const src = source(id, covered("stone", "stone"));
      expect(src, id).toContain(tint(palette, "stone", green()));
      expect(src, id).not.toContain(tint(palette, "wall", green()));
    }
  });

  it("falls back to the wall tint when the colour's hosts disagree or name no material", () => {
    for (const model of [covered("stone", undefined), covered(undefined, undefined)]) {
      const src = source("drawing-wash", model);
      expect(src).toContain(tint(WASH_PALETTE, "wall", green()));
    }
  });
});

describe("wall materials in blueprint", () => {
  it("gives each material a blue no other class uses", async () => {
    const { FILLS } = await import("../src/frontend/scene/effects/blueprint-palette.js");
    for (const mine of ["stone", "brick", "timber"] as const) {
      for (const [name, fill] of Object.entries(FILLS)) {
        if (name === mine) continue;
        expect(FILLS[mine].colour, `${mine} against ${name}`).not.toBe(fill.colour);
      }
    }
  });
});

describe("wall materials on the plan", () => {
  const marked = () => {
    const m = clone();
    m.storeys[0]!.walls[0]!.material = "stone";
    m.storeys[0]!.walls[1]!.material = "timber";
    return m;
  };

  it("hatches a material wall's poché in the plan drawing", () => {
    const m = marked();
    const svg = renderPlan(m, m.storeys[0]!, { ids: false });
    expect(svg).toContain('<pattern id="hatch-stone"');
    expect(svg).toContain('<pattern id="hatch-timber"');
    expect(svg).toContain(`fill="${C.wall}"`); // the pattern's base is the wall colour
    const s = m.storeys[0]!;
    expect(svg).toMatch(new RegExp(`data-id="${s.walls[0]!.id}"[^>]*fill="url\\(#hatch-stone\\)"`));
    expect(svg).toMatch(new RegExp(`data-id="${s.walls[1]!.id}"[^>]*fill="url\\(#hatch-timber\\)"`));
  });

  it("leaves an unmarked wall plain charcoal, with no pattern defs at all", () => {
    const m = clone();
    const svg = renderPlan(m, m.storeys[0]!, { ids: false });
    expect(svg).not.toContain("url(#hatch");
    expect(svg).not.toContain("<defs>");
  });

  it("keeps the wall-top overlay flat: no pattern reference reaches the viewer", () => {
    const m = marked();
    const tops = renderWallTops(m.storeys[0]!);
    expect(tops.svg).not.toContain("url(");
    expect(tops.svg).not.toContain("<defs>");
    const wallFills = tops.nodes.filter((n) => n.tag === "polygon" && n.attrs.class === "wall");
    expect(wallFills.length).toBeGreaterThan(0);
    for (const n of wallFills) expect(n.attrs.fill).toBe(C.wall);
  });
});
