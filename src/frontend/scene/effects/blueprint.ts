/**
 * The blueprint style: a cyanotype print of the model. Deep blue paper with a vignette and a faint
 * drafting grid on the ground plane; the building as flat lighter-blue fills, told apart by lightness
 * and hatching (walls, slabs, roofs, stairs, glass, openings, furniture); and white line-work from a
 * depth and normal edge detector, thicker on silhouettes than on creases. No lighting, no shadows.
 *
 * The fills come from `patchMaterial`, which makes each IFC material unlit and flat in its class's
 * colour. The paper, the grid and the lines come from `BlueprintPass` (./blueprint-pass.ts), which
 * draws the scene a second time into a G-buffer of normals, depth and element class. The terrain is
 * hidden so the grid shows. Colours and fills are in ./blueprint-palette.ts.
 */
import * as THREE from "three";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { fadeOfMaterialId, type FadeLine } from "../context-tones.js";
import { fadedClass, fadeLineIndex } from "./fade.js";
import { chainShaderPatch } from "./patch.js";
import { BACKGROUND, DIFF, FILLS, type Fill } from "./blueprint-palette.js";
import { BlueprintPass, type FrameState } from "./blueprint-pass.js";
import type { MaterialKind, StyleEffect } from "./types.js";
import { STYLES } from "../../../shared/ifc/styles.js";

/** Class numbers in the G-buffer: 0 for anything unrecognised, then one per presentation colour. */
const KINDS = Object.keys(STYLES) as MaterialKind[];
const classNumber = (kind: MaterialKind | undefined) => (kind ? KINDS.indexOf(kind) + 1 : 0);

/** The classes that stand inside or behind a wall: under Transparency they are drawn as hidden lines. */
export const BEHIND: MaterialKind[] = [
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
];

const glslColour = (hex: number) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};

/** A line of the hatch: coverage 0..1 of a stripe of constant `x`, `period` apart, fading out when too fine to see. */
const STRIPE_GLSL = /* glsl */ `
  float bpStripe(float x, float period, float widthPx) {
    float w = max(fwidth(x), 1e-6);
    float d = abs(fract(x / period - 0.5) - 0.5) * period / w;
    float cov = clamp(widthPx * 0.5 + 0.5 - d, 0.0, 1.0);
    return cov * smoothstep(uBpPr * 5.0, uBpPr * 11.0, period / w);
  }
  // A diagonal stripe drawn on the screen, \`periodPx\` device pixels apart, anti-aliased to a pixel.
  float bpScreenStripe(float periodPx, float widthPx) {
    float d = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / periodPx - 0.5) - 0.5) * periodPx * 0.70710678;
    return clamp(widthPx * 0.5 + 0.5 - d, 0.0, 1.0);
  }
`;

/** The fragment code that replaces a material's lit output with its flat fill. */
function fillGlsl(fill: Fill | null): string {
  if (!fill)
    // Anything that is not an IFC presentation colour: a Diff highlight or ghost, told by hue. Each becomes
    // a richer, lighter version of its colour, so it reads against the blue as it does on the plan.
    return `
      vec3 bpD = diffuseColor.rgb;
      float bpSat = max(bpD.r, max(bpD.g, bpD.b)) - min(bpD.r, min(bpD.g, bpD.b));
      if (bpSat > 0.2 && bpD.b < max(bpD.r, bpD.g) * 0.9) {
        if (bpD.g > bpD.r * 1.08) { outgoingLight = ${glslColour(DIFF.added)}; diffuseColor.a = max(diffuseColor.a, 0.9); }
        else if (bpD.g > bpD.r * 0.72) { outgoingLight = ${glslColour(DIFF.changed)}; diffuseColor.a = max(diffuseColor.a, 0.9); }
        else outgoingLight = ${glslColour(DIFF.removed)};
      } else outgoingLight = ${glslColour(FILLS.other.colour)};`;
  const lines: string[] = [`vec3 bpFill = ${glslColour(fill.colour)};`, `vec3 bpN = normal * mat3(viewMatrix);`];
  if (fill.top) lines.push(`if (bpN.y > 0.7) bpFill = mix(bpFill, vec3(1.0), ${fill.top.toFixed(3)});`);
  switch (fill.hatch) {
    case "roof": // tile courses: lines of constant height
      lines.push(`bpFill = mix(bpFill, vec3(1.0), 0.2 * bpStripe(vBpWorld.y, 0.3, uBpPr * 1.2));`);
      break;
    case "slab": // diagonal hatch across the face
      lines.push(
        `bpFill = mix(bpFill, vec3(1.0), 0.17 * bpStripe(vBpWorld.x * 0.93 + vBpWorld.y * 0.5 + vBpWorld.z * 0.37, 0.22, uBpPr * 1.2));`,
      );
      break;
    case "glass": {
      // Flat, nearly opaque glass with a screen-space hatch. Transparency fades it with the rest.
      lines.push(
        `bpFill = mix(bpFill, vec3(1.0), 0.45 * bpScreenStripe(uBpPr * 8.0, uBpPr * 1.3));`,
        `diffuseColor.a = diffuseColor.a > 0.4 ? 0.97 : diffuseColor.a * 1.3;`,
      );
      break;
    }
    case "bands": {
      // The viewer's stair patch alternates two creams up the treads; keep the alternation.
      lines.push(
        `float bpL = dot(diffuseColor.rgb, vec3(0.3333));`,
        `if (bpN.y > 0.7) bpFill = mix(bpFill * 0.78, bpFill * 1.12, step(0.77, bpL));`,
      );
      break;
    }
  }
  lines.push(`outgoingLight = bpFill;`);
  return lines.join("\n");
}

function fillPatch(fill: Fill | null, pixelRatio: { value: number }) {
  return (shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uBpPr = pixelRatio;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vBpWorld;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBpWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `uniform float uBpPr;\nvarying vec3 vBpWorld;\n${STRIPE_GLSL}\nvoid main() {`)
      .replace("#include <opaque_fragment>", `{\n${fillGlsl(fill)}\n}\n#include <opaque_fragment>`);
  };
}

export function createBlueprintEffect(): StyleEffect {
  const pixelRatio = { value: 1 };
  const classes = new WeakMap<THREE.Material, number>();
  /** The materials hidden so the grid shows through where the terrain was; shown again with the style gone. */
  const hidden = new Set<THREE.Material>();
  /**
   * What the pass reads each frame: the grid's height (the ground level the viewer gives, never a measure
   * of the meshes shown) and Transparency.
   */
  const state: FrameState = { gridY: 0, xray: false };
  let pass: BlueprintPass | null = null;
  /** The fade lines the fading context models follow, in the order their materials were patched. */
  const fadeLines: FadeLine[] = [];

  return {
    id: "blueprint",
    background: BACKGROUND,
    grid: false,
    patchMaterial(m, kind) {
      // A fading context model's classes sit above the rest, so the pass can fade its lines with it.
      const fade = kind ? null : fadeOfMaterialId(m.userData?.customId);
      classes.set(m, fade ? fadedClass(classNumber(kind), fadeLineIndex(fadeLines, fade)) : classNumber(kind));
      if (kind === "terrain") {
        m.visible = false;
        hidden.add(m);
        return;
      }
      const fill = kind ? FILLS[kind] : null;
      chainShaderPatch(m, `blueprint-${kind ?? "other"}`, fillPatch(fill, pixelRatio));
    },
    createPasses(ctx): Pass[] {
      pass = new BlueprintPass(
        ctx,
        (m) => classes.get(m) ?? 0,
        [classNumber("railing"), classNumber("drainage")],
        new Set(BEHIND.map(classNumber)),
      );
      return [pass];
    },
    update(ctx) {
      pixelRatio.value = ctx.pixelRatio;
      state.gridY = ctx.groundY;
      state.xray = ctx.xray;
      state.fade = fadeLines;
      pass?.update(state);
    },
    gridY: () => state.gridY,
    dispose() {
      for (const m of hidden) m.visible = true;
      hidden.clear();
      pass = null;
    },
  };
}
