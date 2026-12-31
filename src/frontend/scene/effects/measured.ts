/**
 * The Drawing styles, Wash and Shade: a ruled architectural drawing on cream paper. Each IFC material is patched to
 * one flat, pale tint of its class (unlit, with a flat step lighter on up-facing faces and darker on
 * down-facing ones), and roof tile courses and paving joints are drawn in the fill where the drawing
 * office would show them. `MeasuredPass` then draws the paper and ruled line-work over the result:
 * heavy silhouettes, medium class changes and fine creases, with the pen's pressure and ink varying
 * across the sheet, the overshoots past corners (./measured-stubs.ts), and dashed hidden lines under
 * Transparency. There is no grid; the ground is drawn as a pale tinted surface with its
 * soft edge.
 *
 * Colours, line weights and fills are in ./measured-palette.ts; the pass is ./measured-pass.ts.
 */
import * as THREE from "three";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { BEHIND } from "./blueprint.js";
import { chainShaderPatch } from "./patch.js";
import { DIFF, PAPER, SHADE_PALETTE, WASH_PALETTE, type DrawingPalette, type Fill } from "./measured-palette.js";
import { MeasuredPass, type FrameState } from "./measured-pass.js";
import type { EffectContext, MaterialKind, StyleEffect } from "./types.js";
import { contextToneIndex, fadeOfMaterialId, type FadeLine } from "../context-tones.js";
import { fadedClass, fadeLineIndex } from "./fade.js";
import { coveringBaseKind, type CoveringBase } from "../style-of.js";
import { STYLES } from "../../../shared/ifc/styles.js";

/** Class numbers in the G-buffer: 0 for anything unrecognised, then one per presentation colour. */
const KINDS = [...Object.keys(STYLES), "covering"] as MaterialKind[];
const classNumber = (kind: MaterialKind | undefined) => (kind ? KINDS.indexOf(kind) + 1 : 0);

const glslColour = (hex: number) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`;
};

/** A stripe of constant `x`, `period` apart, fading out when too fine to see. */
const stripeGlsl = (p: DrawingPalette) => /* glsl */ `
  float measuredStripe(float x, float period, float widthPx) {
    float w = max(fwidth(x), 1e-6);
    float d = abs(fract(x / period - 0.5) - 0.5) * period / w;
    float cov = clamp(widthPx * 0.5 + 0.5 - d, 0.0, 1.0);
    return cov * smoothstep(uMeasuredPr * ${p.textureFade.from.toFixed(1)}, uMeasuredPr * ${p.textureFade.to.toFixed(1)}, period / w);
  }
`;

/** A hash and a value noise for the marks of a hand: the ink of a filled wall, and where each hatched line starts and stops. */
const HAND_GLSL = /* glsl */ `
  float mHandHash(float n) { return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
  float mHandNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mHandHash(i.x + i.y * 57.0);
    float b = mHandHash(i.x + 1.0 + i.y * 57.0);
    float c = mHandHash(i.x + (i.y + 1.0) * 57.0);
    float d = mHandHash(i.x + 1.0 + (i.y + 1.0) * 57.0);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
`;

/** Speckle: dots on a grid of `cell` metres, a fraction of the cells inked, fading out when too fine to see. */
const speckGlsl = (p: DrawingPalette) => /* glsl */ `
  float measuredSpeck(vec2 p, float cell) {
    vec2 g = p / cell;
    vec2 id = floor(g);
    float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    float d = length(fract(g) - 0.5);
    float w = max(fwidth(p.x) + fwidth(p.y), 1e-6);
    return step(0.55, h) * (1.0 - smoothstep(0.14, 0.26, d)) * smoothstep(uMeasuredPr * ${p.textureFade.from.toFixed(1)}, uMeasuredPr * ${p.textureFade.to.toFixed(1)}, cell / w);
  }
`;

/** How far the sun shades a Diff colour, at most: the colour is the message, so the light may not turn it near black. */
const DIFF_SUN_SHADE = 0.25;

/**
 * What follows the fill's lighting. With the sun off the tints stay flat, as a drawing's; with it on the sun's
 * light shades them softly (by `sunShade` of the way). A sheet with highlights then lays them over the fill, where the light falls.
 */
const lightingGlsl = (palette: DrawingPalette, highlighted: boolean, sunShade: number): string => /* glsl */ `
  if (uMeasuredSun < 0.5) outgoingLight = measuredFill;
  else outgoingLight = mix(measuredFill, outgoingLight, ${sunShade.toFixed(2)});
${
  palette.highlight && highlighted
    ? `  {
    // Highlights, laid over the fill where the light falls: the faces turned to the sun (or, with it off, to a light
    // from above and the left), lifted toward the paper's white, with a few loose white strokes ruled across the upright ones.
    vec3 mWorldN = normalize(normal * mat3(viewMatrix));
    float mShade = uMeasuredSun > 0.5 ? clamp(1.0 - dot(outgoingLight, vec3(0.3333)) / max(dot(measuredFill, vec3(0.3333)), 1e-3), 0.0, 1.0) : 0.0;
    float mGlow = uMeasuredSun > 0.5 ? 1.0 - smoothstep(0.0, 0.16, mShade) : smoothstep(0.62, 0.86, dot(mWorldN, normalize(vec3(-0.45, 0.8, -0.4))));
    float mPh = 8.0 * uMeasuredPr;
    float mSh = (gl_FragCoord.x + gl_FragCoord.y * 0.62) / mPh;
    float mKh = floor(mSh + 0.5);
    float mDh = abs(mSh - mKh - (mHandHash(mKh + 41.0) - 0.5) * 0.5) * mPh * 0.8;
    float mTh = (gl_FragCoord.y - gl_FragCoord.x * 0.62) / (uMeasuredPr * 38.0) + mHandHash(mKh + 29.0) * 9.0;
    float mLh = step(0.55, mHandHash(mKh + 53.0)) * step(0.3, mHandHash(floor(mTh) * 1.3 + mKh * 2.9));
    // Strokes only across the upright faces: laid across a floor or a roof they read as rain.
    float mStroke = clamp(0.45 * uMeasuredPr + 0.5 - mDh, 0.0, 1.0) * mLh * (1.0 - smoothstep(0.45, 0.65, mWorldN.y));
    outgoingLight = mix(outgoingLight, vec3(0.97, 0.955, 0.92), mGlow * (${palette.highlight.lift.toFixed(3)} + ${palette.highlight.stroke.toFixed(3)} * mStroke));
  }
`
    : ""
}`;

/** The fragment code that gives a material its tint, and its Diff colour where it has no IFC class. */
/** What a kind draws as a section's poché: its colour, and whether its inside and its up-facing faces are cut. */
interface Poche {
  colour: number;
  back: boolean;
  top: boolean;
}

/** The GLSL test for a fragment that is cut: an inside face, or one facing up, whose y is `up`. */
const pocheTest = (poche: Poche, up: string): string =>
  [poche.back ? "!gl_FrontFacing" : "", poche.top ? `${up} > 0.7` : ""].filter(Boolean).join(" || ");

function fillGlsl(fill: Fill | null, palette: DrawingPalette, poche: Poche | null): string {
  if (!fill)
    // Anything that is not an IFC presentation colour: a Diff highlight or ghost, told by hue. Each becomes
    // a richer, lighter version of its colour, so it reads against the cream paper as it does on the plan.
    return `
      vec3 mD = diffuseColor.rgb;
      float mSat = max(mD.r, max(mD.g, mD.b)) - min(mD.r, min(mD.g, mD.b));
      if (mSat > 0.2 && mD.b < max(mD.r, mD.g) * 0.9) {
        // Added and changed are raised toward opaque; removed stays the ghost it is.
        if (mD.g > mD.r * 0.72) diffuseColor.a = max(diffuseColor.a, 0.9);
        if (mD.g > mD.r * 1.08) measuredFill = ${glslColour(DIFF.added)};
        else if (mD.g > mD.r * 0.72) measuredFill = ${glslColour(DIFF.changed)};
        else measuredFill = ${glslColour(DIFF.removed)};
      } else {
        // The context models' greys (scene/context-models.ts): the sheet's one fill, kept in the grey's own step of lightness
        // so walls, roofs and glazing still differ. 0.686 is the wall grey, the lightest, as the shader sees it (linear: 0xd8 as sRGB), and the steps below it are stretched.
        float mStep = mSat < 0.06 ? clamp(1.0 - (0.686 - mD.r) * 2.5, 0.6, 1.05) : 1.0;
        // In the ground's own tone (the terrain fill), so the neighbour reads as the same earthy stone as what it stands on.
        measuredFill = ${glslColour(palette.fills.terrain.colour)} * mStep;
        if (mSat < 0.06) measuredFill = mix(measuredFill, vec3(0.97, 0.955, 0.92), 0.5);
        // Texture, as Elmstead's own surfaces have it but fainter: courses across the walls (the lightest greys, 0.66 and up)
        // and tile lines up the roofs (the roof grey, 0.571), so a face head-on is not one blank plane.
        vec3 mN = normal * mat3(viewMatrix);
        if (mSat < 0.06 && mD.r > 0.66 && abs(mN.y) < 0.3)
          measuredFill = mix(measuredFill, measuredFill * ${palette.textureDarken.toFixed(2)}, 0.3 * measuredStripe(vMeasuredWorld.y, 0.075, uMeasuredPr * 0.7));
        if (mSat < 0.06 && abs(mD.r - 0.571) < 0.012 && mN.y > 0.3)
          measuredFill = mix(measuredFill, measuredFill * ${palette.textureDarken.toFixed(2)}, 0.4 * measuredStripe(vMeasuredWorld.y, 0.3, uMeasuredPr * 0.9));
        // Warmed to the sheet's tone, and a face turned from the viewer a little darker, so the neighbour has body without the
        // pigment's stains. The turn is the view normal's x and y facing the eye, as the G-buffer holds it. It is laid in the fill
        // and not on the finished pixel, so a face seen through a faded one keeps its own tone, and the ground seen through a
        // translucent model keeps its own colour (the composite used to tint the whole pixel by the nearest face's fade).
        if (mSat < 0.06) {
          float mTurn = 1.0 - sqrt(max(1.0 - dot(normal.xy, normal.xy), 0.0));
          measuredFill *= vec3(1.0, 0.977, 0.925) * (1.0 - 0.18 * mTurn);
        }
      }
      diffuseColor.rgb = measuredFill;`;
  const lines: string[] = [`vec3 mN = normal * mat3(viewMatrix);`, `vec3 mFill = ${glslColour(fill.colour)};`];
  if (fill.top) lines.push(`mFill = mix(mFill, vec3(1.0), ${fill.top.toFixed(3)} * step(0.7, mN.y));`);
  if (fill.shade) lines.push(`mFill *= 1.0 - ${fill.shade.toFixed(3)} * step(mN.y, -0.7);`);
  switch (fill.hatch) {
    case "roof": // tile courses: lines of constant height, on the roof's upward faces at any pitch
      lines.push(
        `if (mN.y > 0.3) mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.75 * measuredStripe(vMeasuredWorld.y, 0.3, uMeasuredPr * 0.9));`,
      );
      break;
    case "paving": // joints at right angles across a paving slab's top
      lines.push(
        `if (mN.y > 0.6) {`,
        `  float mJoints = max(measuredStripe(vMeasuredWorld.x, 0.4, uMeasuredPr * 0.9), measuredStripe(vMeasuredWorld.z, 0.4, uMeasuredPr * 0.9));`,
        `  mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.8 * mJoints);`,
        `}`,
      );
      break;
    case "diagonal": // loose hatching across the top of the ground
      lines.push(
        `if (mN.y > 0.6) mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.7 * measuredStripe(vMeasuredWorld.x + vMeasuredWorld.z, 0.16, uMeasuredPr * 0.8));`,
      );
      break;
    case "dense": // close hatching, both ways: bare earth
      lines.push(
        `if (mN.y > 0.6) {`,
        `  float mCross = max(measuredStripe(vMeasuredWorld.x + vMeasuredWorld.z, 0.09, uMeasuredPr * 0.8), measuredStripe(vMeasuredWorld.x - vMeasuredWorld.z, 0.09, uMeasuredPr * 0.8));`,
        `  mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.7 * mCross);`,
        `}`,
      );
      break;
    case "clad": // courses of cladding: level lines across the covered face
      lines.push(
        `if (abs(mN.y) < 0.3) mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.6 * measuredStripe(vMeasuredWorld.y, 0.12, uMeasuredPr * 0.8));`,
      );
      break;
    case "glass": // a few slanting lines across a pane, as a drawing shows a reflection
      lines.push(
        // On a sheet with highlights the glint is white, as glass is drawn; otherwise it is a darker line.
        `if (abs(mN.y) < 0.3) mFill = mix(mFill, ${palette.highlight ? "vec3(0.96, 0.95, 0.92)" : `mFill * ${palette.textureDarken.toFixed(2)}`}, 0.55 * measuredStripe(vMeasuredWorld.y + (vMeasuredWorld.x + vMeasuredWorld.z) * 0.6, 0.16, uMeasuredPr * 0.8));`,
      );
      break;
    case "courses": // fine level courses across a wall, as a drawing rules masonry
      lines.push(
        `if (abs(mN.y) < 0.3) mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.4 * measuredStripe(vMeasuredWorld.y, 0.075, uMeasuredPr * 0.7));`,
      );
      break;
    case "rubble": // irregular dry-stone rubble — wandering courses and joints, larger stones
      lines.push(
        `if (abs(mN.y) < 0.3) {`,
        `  float mH = vMeasuredWorld.x + vMeasuredWorld.z;`,
        `  float mCH = 0.34;`,
        `  float mY = vMeasuredWorld.y + (mHandNoise(vec2(mH * 1.3, 7.0)) - 0.5) * 0.10;`,
        `  float mRow = floor(mY / mCH);`,
        `  float mW = 0.50 + 0.25 * mHandHash(mRow * 3.7 + 1.3);`,
        `  float mOff = mHandHash(mRow * 9.1 + 4.7) * mW;`,
        `  float mX = mH + (mHandNoise(vec2(vMeasuredWorld.y * 2.2, mRow * 1.7)) - 0.5) * 0.12;`,
        `  float mRubble = max(measuredStripe(mY, mCH, uMeasuredPr * 1.1), measuredStripe(mX + mOff, mW, uMeasuredPr * 1.1));`,
        `  mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.85 * mRubble);`,
        `}`,
      );
      break;
    case "pales": // the vertical boards of a fence, bold upright lines; fine grain across a top
      lines.push(
        `float mPale = abs(mN.y) < 0.5 ? measuredStripe(vMeasuredWorld.x + vMeasuredWorld.z, 0.12, uMeasuredPr * 1.2) : measuredStripe(vMeasuredWorld.x, 0.12, uMeasuredPr * 1.0);`,
        `mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.8 * mPale);`,
      );
      break;
    case "grain": // the grain of timber: fine lines along a vertical face, across a top
      lines.push(
        `float mGrain = abs(mN.y) < 0.5 ? measuredStripe(vMeasuredWorld.x + vMeasuredWorld.z, 0.06, uMeasuredPr * 0.7) : measuredStripe(vMeasuredWorld.x, 0.06, uMeasuredPr * 0.7);`,
        `mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.5 * mGrain);`,
      );
      break;
    case "speck": // stipple on a flat of ground or slab
      lines.push(
        `if (mN.y > 0.6) mFill = mix(mFill, mFill * ${palette.textureDarken.toFixed(2)}, 0.8 * measuredSpeck(vMeasuredWorld.xz, 0.12));`,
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
  // A solid the section plane has cut open shows its inside (a back face): drawn in solid ink, as a section's poché.
  if (poche !== null) lines.push(`if (${pocheTest(poche, "mN.y")}) mFill = ${glslColour(poche.colour)};`);
  lines.push(`measuredFill = mFill;`);
  lines.push(`diffuseColor.rgb = measuredFill;`);
  return lines.join("\n");
}

/**
 * A wall covering's fill: its host wall's tint pushed toward the covering's colour, so it stays in
 * the drawing's palette. The base is the host's material tint when every wall carrying this colour
 * names the same material, else the generic wall's (one material serves all hosts of a colour).
 */
function coveringFill(colour: THREE.Color, palette: DrawingPalette, base: CoveringBase): Fill {
  const wall = new THREE.Color(palette.fills[base].colour);
  if (palette.monochrome) {
    // Its own lightness, in the palette's grey: the wall's step pushed toward how light the covering is.
    const l = colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722;
    colour = new THREE.Color(l, l * 0.98, l * 0.95);
  }
  const tint = wall.clone().lerp(colour, palette.coveringToward);
  return { ...palette.fills.covering, colour: tint.getHex() };
}

function fillPatch(
  fill: Fill | null,
  palette: DrawingPalette,
  kind: MaterialKind | undefined,
  poche: Poche | null,
  pixelRatio: { value: number },
  sun: { value: number },
  context = false,
  /** The fade line a fading context material follows, or -1: its fill then follows the nearest surface's fade from the pass's fade target. */
  fadeLine = -1,
  pass: () => MeasuredPass | null = () => null,
) {
  return (shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    shader.uniforms.uMeasuredPr = pixelRatio;
    shader.uniforms.uMeasuredSun = sun;
    const measured = fadeLine >= 0 ? pass() : null;
    if (measured) {
      // The composite's nearest-surface fade at each pixel (MeasuredPass's fade phase), read by the fade patch in scene/style.ts.
      shader.uniforms.uNearestFade = measured.nearestFade;
      shader.uniforms.uNearestFadeOn = measured.nearestFadeOn;
      shader.uniforms.uFadeLine = { value: fadeLine };
    }
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vMeasuredWorld;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvMeasuredWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform float uMeasuredPr;\nuniform float uMeasuredSun;\nvarying vec3 vMeasuredWorld;\nvec3 measuredFill;\n${HAND_GLSL}\n${stripeGlsl(palette)}\n${speckGlsl(palette)}\nvoid main() {`,
      )
      // After the stair bands (which patch color_fragment) and before the lights, so the tint is what
      // the Lambert pipeline lights, and the bands are still readable.
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>\n{\n${fillGlsl(fill, palette, poche)}\n}`,
      )
      // With the sun off the tints stay flat, as a drawing's; with it on the sun's light shades them.
      .replace(
        "#include <opaque_fragment>",
        `${lightingGlsl(palette, !context && !(kind && palette.highlight?.skip.includes(kind)), fill ? palette.sunShade : Math.min(palette.sunShade, DIFF_SUN_SHADE))}${poche !== null ? `if (${pocheTest(poche, "(normal * mat3(viewMatrix)).y")}) outgoingLight = measuredFill;\n` : ""}#include <opaque_fragment>`,
      );
  };
}

/** The drawing effect in a palette: the two Drawing styles differ only in the colours they pass. */
function createDrawingEffect(palette: DrawingPalette): StyleEffect {
  const pixelRatio = { value: 1 };
  /** 1 while the sun is on: the fills take the sun's light. 0 flat, as a drawing's are. */
  const sun = { value: 0 };
  const classes = new WeakMap<THREE.Material, number>();
  /** The fade lines the fading context models follow, in the order their materials were patched: up to `MAX_FADE_LINES` of them. */
  const fadeLines: FadeLine[] = [];
  /** What the pass reads each frame. */
  const state: FrameState = { xray: false };
  let pass: MeasuredPass | null = null;
  /** The pass, made the first time the viewer asks for its passes: the G-buffer phase before the scene's draw, the composite after. */
  const passOf = (ctx: EffectContext): MeasuredPass => {
    pass ??= new MeasuredPass(
      ctx,
      (m) => classes.get(m),
      [classNumber("railing"), classNumber("drainage")],
      new Set(BEHIND.map(classNumber)),
      new Set([classNumber("terrain")]),
      classNumber("glazing"),
      KINDS.length + 1,
      { washRicher: palette.washRicher, wash: palette.wash, cutWeight: palette.cutWeight, pen: palette.pen },
    );
    return pass;
  };

  return {
    id: palette.id,
    background: PAPER,
    // No grid: the paper is blank, and the model's own ground is drawn as a tinted surface.
    grid: false,
    patchMaterial(m, kind) {
      // A context model's grey has no kind: each of its greys is a class of its own, after the kinds, so an edge is
      // drawn where a wall meets a window, a roof or a slab.
      const toneClass = kind ? 0 : contextToneIndex(m.color.getHex());
      // A context model that fades has classes of its own, above the rest, so the pass can scale its ink by the fade.
      const fade = toneClass ? fadeOfMaterialId(m.userData?.customId) : null;
      const line = fade ? fadeLineIndex(fadeLines, fade) : -1;
      const base = toneClass ? KINDS.length + toneClass : classNumber(kind);
      classes.set(m, fade ? fadedClass(base, line) : base);
      const fill =
        kind === "covering"
          ? coveringFill(m.color, palette, coveringBaseKind(m.color))
          : kind
            ? palette.fills[kind]
            : null;
      // A covering's tint is its own, so each colour is a program of its own; the palette's id keeps the
      // two styles' programs apart, as three.js reuses a compiled program by key.
      const key =
        kind === "covering"
          ? `${palette.id}-covering-${fill?.colour.toString(16)}`
          : `${palette.id}-${toneClass ? "context" : (kind ?? "other")}`;
      const back = !!kind && !!palette.poche?.kinds.includes(kind);
      const top = !!kind && !!palette.poche?.tops.includes(kind);
      const poche: Poche | null = palette.poche && (back || top) ? { colour: palette.poche.colour, back, top } : null;
      // The inside of a cut solid is a back face, which three.js leaves undrawn unless the material is two-sided.
      if (poche?.back) m.side = THREE.DoubleSide;
      chainShaderPatch(
        m,
        key + (poche ? `-poche${poche.back ? "b" : ""}${poche.top ? "t" : ""}` : ""),
        fillPatch(fill, palette, kind, poche, pixelRatio, sun, toneClass > 0, line, () => pass),
      );
    },
    createBeforePasses(ctx): Pass[] {
      return [passOf(ctx).before];
    },
    createPasses(ctx): Pass[] {
      return [passOf(ctx)];
    },
    update(ctx) {
      pixelRatio.value = ctx.pixelRatio;
      sun.value = ctx.sunActive ? 1 : 0;
      state.xray = ctx.xray;
      state.fade = fadeLines;
      pass?.update(state);
    },
    dispose() {
      pass = null;
    },
  };
}

export const createDrawingWashEffect = (): StyleEffect => createDrawingEffect(WASH_PALETTE);
export const createDrawingShadeEffect = (): StyleEffect => createDrawingEffect(SHADE_PALETTE);
