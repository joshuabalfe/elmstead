/**
 * The tilt-shift style's grade: what a photographer does to a picture of a model to make it look like
 * a toy. One full-screen pass, after the blur and the bloom, in a gamma-like space (where saturation
 * and contrast are perceived as they are in a photograph):
 *
 * 1. clarity: a small unsharp mask, only inside the focus band, so edges pop like a painted model; and
 *    a wide, darkening-only mask that deepens whatever is darker than its surroundings, which reads as
 *    soft contact shadow where a wall meets the lawn or a dormer meets the roof;
 * 2. warmth for neutrals: a grey floor or a cream wall is pulled toward warm sand, so a picture that
 *    is mostly neutral is not left grey;
 * 3. vibrance: saturation is boosted most where it is lowest, so already vivid colours do not clip;
 * 4. an S-curve for contrast, a warm bright lift, a light neutral vignette;
 * 5. a one-step dither, so the long lawn and page gradients do not band.
 *
 * Every size is in CSS pixels times the pixel ratio; nothing depends on time.
 */

export const SATURATION = 1.18;
/** Extra saturation for a colour with none: the boost is `SATURATION + VIBRANCE * (1 - its saturation)`. */
export const VIBRANCE = 0.3;
/** How far a neutral is pulled toward {@link WARM}, 0 to 1. */
export const WARMTH = 0.5;
export const WARM = [1.04, 1.0, 0.94] as const;
/** The S-curve's strength, 0 (none) to 1, and a plain contrast multiplier about the middle grey. */
export const CURVE = 0.42;
export const CONTRAST = 1.05;
/** A multiplier on the whole picture: warm and a little bright. */
export const LIFT = [1.05, 1.03, 0.985] as const;
export const VIGNETTE = 0.13;
/** Clarity: the strength of the small unsharp mask and of the wide darkening, and their radii in CSS pixels. */
export const SHARPEN = 0.7;
export const SHARPEN_RADIUS = 1.5;
export const AO = 0.55;
export const AO_RADIUS = 6;

export const GRADE_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uTexel;
  uniform float uPixelRatio;
  uniform vec3 uBand;
  uniform float uSaturation;
  uniform float uVibrance;
  uniform float uWarmth;
  uniform vec3 uWarm;
  uniform float uCurve;
  uniform float uContrast;
  uniform vec3 uLift;
  uniform float uVignette;
  uniform vec2 uAspect;
  uniform vec2 uClarity;
  uniform vec2 uRadius;
  varying vec2 vUv;

  vec3 toGamma(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
  float lumaOf(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

  // The mean of the eight taps on a ring of the given radius (in device pixels), in gamma space.
  vec3 ring(float r) {
    vec2 o = uTexel * r;
    vec3 s = toGamma(texture2D(tDiffuse, vUv + vec2( o.x, 0.0)).rgb)
           + toGamma(texture2D(tDiffuse, vUv + vec2(-o.x, 0.0)).rgb)
           + toGamma(texture2D(tDiffuse, vUv + vec2(0.0,  o.y)).rgb)
           + toGamma(texture2D(tDiffuse, vUv + vec2(0.0, -o.y)).rgb);
    vec2 d = o * 0.7071;
    s += toGamma(texture2D(tDiffuse, vUv + vec2( d.x,  d.y)).rgb)
       + toGamma(texture2D(tDiffuse, vUv + vec2(-d.x,  d.y)).rgb)
       + toGamma(texture2D(tDiffuse, vUv + vec2( d.x, -d.y)).rgb)
       + toGamma(texture2D(tDiffuse, vUv + vec2(-d.x, -d.y)).rgb);
    return s * 0.125;
  }

  void main() {
    vec4 src = texture2D(tDiffuse, vUv);
    vec3 c = toGamma(src.rgb);

    // 1. Clarity. The sharpening fades out with the focus band, where the blur has softened the edges.
    float d = clamp((abs((1.0 - vUv.y) - uBand.x) - uBand.y) / uBand.z, 0.0, 1.0);
    float inFocus = 1.0 - smoothstep(0.0, 0.7, d);
    vec3 near = (c + ring(uRadius.x) * 2.0) / 3.0;
    c += uClarity.x * inFocus * (c - near);
    float lum = lumaOf(c);
    float dark = min(lum - lumaOf(ring(uRadius.y)), 0.0);
    c *= clamp(1.0 + uClarity.y * dark / max(lum, 0.2), 0.55, 1.0);

    // 2. Warmth for the neutrals, 3. vibrance.
    float mx = max(c.r, max(c.g, c.b));
    float mn = min(c.r, min(c.g, c.b));
    float sat = (mx - mn) / max(mx, 1e-3);
    float neutral = 1.0 - smoothstep(0.04, 0.3, sat);
    c = mix(c, c * uWarm, uWarmth * neutral);
    lum = lumaOf(c);
    c = mix(vec3(lum), c, uSaturation + uVibrance * (1.0 - sat));

    // 4. An S-curve and a little contrast, the lift, a neutral vignette.
    c = clamp(c, 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);
    c = (c - 0.5) * uContrast + 0.5;
    c *= uLift;
    vec2 p = (vUv - 0.5) * uAspect;
    c *= 1.0 - uVignette * smoothstep(0.5, 1.2, length(p));

    // 5. A step of dither, a fixed function of the pixel.
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    c = clamp(c, 0.0, 1.0);
    gl_FragColor = vec4(pow(c, vec3(2.2)), src.a);
  }
`;
