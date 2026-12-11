/**
 * The measured style: a ruled architectural drawing on cream paper. Each IFC material is patched to
 * one flat, pale tint of its class (unlit, with a flat step lighter on up-facing faces and darker on
 * down-facing ones), and roof tile courses and paving joints are drawn in the fill where the drawing
 * office would show them. `MeasuredPass` then draws the paper and ruled line-work over the result:
 * heavy silhouettes, medium class changes and fine creases, with the pen's pressure and ink varying
 * across the sheet and a line running a little past the corner where it ends, plus dashed hidden
 * lines under Transparency. There is no grid; the ground is drawn as a pale tinted surface with its
 * soft edge.
 *
 * Colours, line weights and fills are in ./measured-palette.ts; the pass is ./measured-pass.ts.
 */
import * as THREE from "three";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { BEHIND } from "./blueprint.js";
import { chainShaderPatch } from "./patch.js";
import { BACKGROUND, DIFF, FILLS, TEXTURE_DARKEN, type Fill } from "./measured-palette.js";
import { MeasuredPass, type FrameState } from "./measured-pass.js";
import type { MaterialKind, StyleEffect } from "./types.js";
import { STYLES } from "../../../shared/ifc/styles.js";

/** Class numbers in the G-buffer: 0 for anything unrecognised, then one per presentation colour. */
const KINDS = Object.keys(STYLES) as MaterialKind[];
const classNumber = (kind: MaterialKind | undefined) => (kind ? KINDS.indexOf(kind) + 1 : 0);

const glslColour = (hex: number) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};

/** A stripe of constant `x`, `period` apart, fading out when too fine to see. */
const STRIPE_GLSL = /* glsl */ `
  float measuredStripe(float x, float period, float widthPx) {
    float w = max(fwidth(x), 1e-6);
    float d = abs(fract(x / period - 0.5) - 0.5) * period / w;
    float cov = clamp(widthPx * 0.5 + 0.5 - d, 0.0, 1.0);
    return cov * smoothstep(uMeasuredPr * 5.0, uMeasuredPr * 11.0, period / w);
  }
`;

/** The fragment code that gives a material its tint, and its Diff colour where it has no IFC class. */
function fillGlsl(fill: Fill | null): string {
  if (!fill)
    // Anything that is not an IFC presentation colour: a Diff highlight or ghost, told by hue. Each becomes
    // a richer, lighter version of its colour, so it reads against the cream paper as it does on the plan.
    return `
      vec3 mD = diffuseColor.rgb;
      float mSat = max(mD.r, max(mD.g, mD.b)) - min(mD.r, min(mD.g, mD.b));
      if (mSat > 0.2 && mD.b < max(mD.r, mD.g) * 0.9) {
        if (mD.g > mD.r * 1.08) { measuredFill = ${glslColour(DIFF.added)}; diffuseColor.a = max(diffuseColor.a, 0.9); }
        else if (mD.g > mD.r * 0.72) { measuredFill = ${glslColour(DIFF.changed)}; diffuseColor.a = max(diffuseColor.a, 0.9); }
        else measuredFill = ${glslColour(DIFF.removed)};
      } else measuredFill = ${glslColour(FILLS.other.colour)};
      diffuseColor.rgb = measuredFill;`;
  const lines: string[] = [`vec3 mN = normal * mat3(viewMatrix);`, `vec3 mFill = ${glslColour(fill.colour)};`];
  if (fill.top) lines.push(`mFill = mix(mFill, vec3(1.0), ${fill.top.toFixed(3)} * step(0.7, mN.y));`);
  if (fill.shade) lines.push(`mFill *= 1.0 - ${fill.shade.toFixed(3)} * step(mN.y, -0.7);`);
  switch (fill.hatch) {
    case "roof": // tile courses: lines of constant height, on the roof's upward faces at any pitch
      lines.push(
        `if (mN.y > 0.3) mFill = mix(mFill, mFill * ${TEXTURE_DARKEN.toFixed(2)}, 0.75 * measuredStripe(vMeasuredWorld.y, 0.3, uMeasuredPr * 0.9));`,
      );
      break;
    case "paving": // joints at right angles across a paving slab's top
      lines.push(
        `if (mN.y > 0.6) {`,
        `  float mJoints = max(measuredStripe(vMeasuredWorld.x, 0.4, uMeasuredPr * 0.9), measuredStripe(vMeasuredWorld.z, 0.4, uMeasuredPr * 0.9));`,
        `  mFill = mix(mFill, mFill * ${TEXTURE_DARKEN.toFixed(2)}, 0.8 * mJoints);`,
        `}`,
      );
      break;
    case "bands": // the viewer's stair patch alternates two creams up the treads; keep the alternation
      lines.push(
        `if (mN.y > 0.7) {`,
        `  float mBands = dot(diffuseColor.rgb, vec3(0.3333));`,
        `  mFill = mix(mFill * 0.93, mFill, step(0.77, mBands));`,
        `}`,
      );
      break;
  }
  lines.push(`measuredFill = mFill;`);
  lines.push(`diffuseColor.rgb = measuredFill;`);
  return lines.join("\n");
}

function fillPatch(fill: Fill | null, pixelRatio: { value: number }, sun: { value: number }) {
  return (shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uMeasuredPr = pixelRatio;
    shader.uniforms.uMeasuredSun = sun;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vMeasuredWorld;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvMeasuredWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform float uMeasuredPr;\nuniform float uMeasuredSun;\nvarying vec3 vMeasuredWorld;\nvec3 measuredFill;\n${STRIPE_GLSL}\nvoid main() {`,
      )
      // After the stair bands (which patch color_fragment) and before the lights, so the tint is what
      // the Lambert pipeline lights, and the bands are still readable.
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\n{\n${fillGlsl(fill)}\n}`)
      // With the sun off the tints stay flat, as a drawing's; with it on the sun's light shades them.
      .replace(
        "#include <opaque_fragment>",
        `if (uMeasuredSun < 0.5) outgoingLight = measuredFill;\n#include <opaque_fragment>`,
      );
  };
}

/**
 * CSS pixels per metre on the ground: how large the model reads on the sheet. An overshoot reaches
 * half a metre, so this is what keeps it in proportion as the camera zooms.
 */
const _ground = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _ndc = new THREE.Vector3();
function cssPixelsPerMetre(ctx: {
  camera: THREE.Camera;
  groundY: number;
  width: number;
  height: number;
  pixelRatio: number;
  target?: THREE.Vector3;
}): number {
  const { camera } = ctx;
  // The model's middle, where the camera is looking: the scale there is the one the drawing reads at.
  if (ctx.target) _ground.copy(ctx.target);
  else {
    _dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _ground.copy(camera.position).addScaledVector(_dir, Math.max(1, Math.abs(camera.position.y - ctx.groundY)));
  }
  _ndc.copy(_ground).project(camera);
  const ax = _ndc.x;
  const ay = _ndc.y;
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _ndc.copy(_ground).add(_right).project(camera);
  const dx = Math.abs(_ndc.x - ax);
  const dy = Math.abs(_ndc.y - ay);
  const scale = Math.max(dx * 0.5 * (ctx.width / ctx.pixelRatio), dy * 0.5 * (ctx.height / ctx.pixelRatio));
  return Number.isFinite(scale) && scale > 0 ? Math.min(scale, 10_000) : 200;
}

export function createMeasuredEffect(): StyleEffect {
  const pixelRatio = { value: 1 };
  /** 1 while the sun is on: the fills take the sun's light. 0 flat, as a drawing's are. */
  const sun = { value: 0 };
  const classes = new WeakMap<THREE.Material, number>();
  /** What the pass reads each frame. */
  const state: FrameState = { xray: false, pxPerMetre: 200 };
  let pass: MeasuredPass | null = null;

  return {
    id: "measured",
    background: BACKGROUND,
    // No grid: the paper is blank, and the model's own ground is drawn as a tinted surface.
    grid: false,
    patchMaterial(m, kind) {
      classes.set(m, classNumber(kind));
      const fill = kind ? FILLS[kind] : null;
      chainShaderPatch(m, `measured-${kind ?? "other"}`, fillPatch(fill, pixelRatio, sun));
    },
    createPasses(ctx): Pass[] {
      pass = new MeasuredPass(
        ctx,
        (m) => classes.get(m) ?? 0,
        [classNumber("railing"), classNumber("drainage")],
        new Set(BEHIND.map(classNumber)),
        new Set([classNumber("terrain")]),
      );
      return [pass];
    },
    update(ctx) {
      pixelRatio.value = ctx.pixelRatio;
      sun.value = ctx.sunActive ? 1 : 0;
      state.xray = ctx.xray;
      state.pxPerMetre = cssPixelsPerMetre(ctx);
      pass?.update(state);
    },
    dispose() {
      pass = null;
    },
  };
}
