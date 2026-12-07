/**
 * The tilt-shift style: the building photographed as a miniature. A sharp horizontal focus band a
 * little below the middle of the picture, blurred more and more above and below it, then graded the
 * way a model-village photograph is: saturated, a touch more contrast, bright and warm, with a soft
 * glow on the highlights and a light vignette. The ground is a lawn with a clean edge, like the base
 * of a diorama, on a soft warm page (see ./tiltshift-lawn.ts).
 *
 * Three stages, all deterministic (a function of the screen position and the size alone):
 *
 * 1. a variable-width Gaussian blur, done as two horizontal and two vertical passes (see
 *    {@link BLUR_FRAGMENT}). The width at a pixel depends only on its row: zero inside the band and
 *    growing along a smooth curve to {@link MAX_BLUR} outside it. The two rounds sample half a tap
 *    apart so the taps of one fill the gaps of the other, which is what keeps a thin line smooth where
 *    the kernel is wider than the taps are close. The vertical pass weights a tap by how blurred that
 *    tap is, so the sharp band does not bleed into the blur beside it;
 * 2. a bloom, a faint halation on whatever is brighter than the page;
 * 3. the grade (see ./tiltshift-grade.ts): clarity, warm neutrals, vibrance, an S-curve, the vignette.
 *
 * Every size here is in CSS pixels and is multiplied by the pixel ratio, so a picture at ratio 2 is
 * the ratio 1 picture, sharper.
 */
import * as THREE from "three";
import { Pass } from "three/addons/postprocessing/Pass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { StyleEffect } from "./types.js";
import { patchLawn } from "./tiltshift-lawn.js";
import {
  AO,
  AO_RADIUS,
  CONTRAST,
  CURVE,
  GRADE_FRAGMENT,
  LIFT,
  SATURATION,
  SHARPEN,
  SHARPEN_RADIUS,
  VIBRANCE,
  VIGNETTE,
  WARM,
  WARMTH,
} from "./tiltshift-grade.js";

/** The page behind and around the lawn: a soft, warm off-white, like a table top or a hazy sky. */
const BACKGROUND = 0xdde4e6;

/**
 * The focus band, as fractions of the picture's height from the top: its centre (a little below the
 * middle, where a building usually sits), half its height (so it is 38% of the picture, enough that
 * the building's body stays sharp), and how far beyond its edge the blur takes to reach its full width.
 */
const BAND_CENTRE = 0.55;
const BAND_HALF = 0.19;
const BAND_FALLOFF = 0.36;

/** The Gaussian's standard deviation at its widest, in CSS pixels, over the two rounds together. */
const MAX_BLUR = 7;
/** Taps each side of the centre, per pass. */
const BLUR_TAPS = 8;
/** The spacing of the taps in standard deviations. The taps then reach 8 x 0.4 = 3.2 deviations. */
const BLUR_STEP = 0.4;

/** The glow: strength, spread, and the brightness (linear) above which the picture glows. */
const BLOOM_STRENGTH = 0.16;
const BLOOM_RADIUS = 0.55;
const BLOOM_THRESHOLD = 0.95;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * One direction of the blur. `uBand` is the band (centre, half height, falloff, all as fractions of
 * the height from the top), `uSigma` the widest deviation in device pixels for this round and `uPhase`
 * 0 or 1: a round of phase 1 puts its taps half a step off, between those of the round of phase 0.
 */
const BLUR_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uDir;
  uniform vec2 uTexel;
  uniform vec3 uBand;
  uniform float uSigma;
  uniform float uPhase;
  varying vec2 vUv;

  float sigmaAt(float v) {
    float d = clamp((abs((1.0 - v) - uBand.x) - uBand.y) / uBand.z, 0.0, 1.0);
    return uSigma * d * d * (3.0 - 2.0 * d);
  }

  void main() {
    float sigma = sigmaAt(vUv.y);
    vec4 centre = texture2D(tDiffuse, vUv);
    if (sigma < 0.05) { gl_FragColor = centre; return; }
    float step = sigma * ${BLUR_STEP.toFixed(3)};
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int i = -${BLUR_TAPS}; i <= ${BLUR_TAPS}; i++) {
      float k = float(i) + 0.5 * uPhase;
      // Phase 1 has 2 x ${BLUR_TAPS} taps: the one past the end would be asymmetric.
      float edge = (i == ${BLUR_TAPS}) ? 1.0 - uPhase : 1.0;
      float x = k * ${BLUR_STEP.toFixed(3)};
      vec2 uv = vUv + uDir * uTexel * (k * step);
      float w = exp(-0.5 * x * x) * edge;
      // A tap sharper than this pixel is blurred by its own, smaller, width: let it count for less,
      // so the in-focus band does not smear across the edge into the blur around it.
      w *= clamp(sigmaAt(uv.y) / sigma, 0.0, 1.0);
      sum += texture2D(tDiffuse, uv) * w;
      total += w;
    }
    gl_FragColor = sum / max(total, 1e-5);
  }
`;

/** A blur pass in one direction; its `uniforms` are set per frame by the effect. */
function blurPass(dir: [number, number], phase: number): ShaderPass {
  return new ShaderPass({
    name: "tiltshift-blur",
    uniforms: {
      tDiffuse: { value: null },
      uDir: { value: new THREE.Vector2(...dir) },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uBand: { value: new THREE.Vector3(BAND_CENTRE, BAND_HALF, BAND_FALLOFF) },
      uSigma: { value: 1 },
      uPhase: { value: phase },
    },
    vertexShader: VERTEX,
    fragmentShader: BLUR_FRAGMENT,
  });
}

export function createTiltshiftEffect(): StyleEffect {
  const blurs = [blurPass([1, 0], 0), blurPass([0, 1], 0), blurPass([1, 0], 1), blurPass([0, 1], 1)];
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
  const grade = new ShaderPass({
    name: "tiltshift-grade",
    uniforms: {
      tDiffuse: { value: null },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uPixelRatio: { value: 1 },
      uBand: { value: new THREE.Vector3(BAND_CENTRE, BAND_HALF, BAND_FALLOFF) },
      uSaturation: { value: SATURATION },
      uVibrance: { value: VIBRANCE },
      uWarmth: { value: WARMTH },
      uWarm: { value: new THREE.Vector3(...WARM) },
      uCurve: { value: CURVE },
      uContrast: { value: CONTRAST },
      uLift: { value: new THREE.Vector3(...LIFT) },
      uVignette: { value: VIGNETTE },
      uAspect: { value: new THREE.Vector2(1, 1) },
      uClarity: { value: new THREE.Vector2(SHARPEN, AO) },
      uRadius: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: VERTEX,
    fragmentShader: GRADE_FRAGMENT,
  });

  return {
    id: "tiltshift",
    background: BACKGROUND,
    grid: false,
    patchMaterial: patchLawn,
    createPasses: () => [...blurs, bloom, grade] as Pass[],
    update(ctx) {
      // Two rounds of a Gaussian of deviation s are one of s x sqrt 2.
      const sigma = (MAX_BLUR * ctx.pixelRatio) / Math.SQRT2;
      for (const p of blurs) {
        p.uniforms.uTexel!.value.set(1 / ctx.width, 1 / ctx.height);
        p.uniforms.uSigma!.value = sigma;
      }
      const u = grade.uniforms;
      u.uTexel!.value.set(1 / ctx.width, 1 / ctx.height);
      u.uPixelRatio!.value = ctx.pixelRatio;
      u.uRadius!.value.set(SHARPEN_RADIUS * ctx.pixelRatio, AO_RADIUS * ctx.pixelRatio);
      u.uAspect!.value.set(ctx.width / ctx.height, 1);
    },
    dispose() {
      // The viewer disposes the passes; the shader patch owns nothing.
    },
  };
}
