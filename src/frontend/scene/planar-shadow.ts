/**
 * Planar ground shadows: the viewer's ground-plane shadow (the direct-style decal and the Drawing/blueprint
 * after-effect overlay) is drawn by projecting the casters' triangles along the sun's direction onto the ground
 * plane at `groundY` and rasterising them into a single-channel strength texture, rather than sampling the sun's
 * shadow map. The silhouette is then the casters' own straight and curved edges, anti-aliased by multisampling,
 * with no shadow-map texel steps at any zoom or sun angle. The shadow map remains for shadows on surfaces.
 *
 * This module holds the pure maths and GLSL the pass is built from, so the projection, UV convention, fade
 * strength and target sizing are unit-testable without a WebGL context.
 */

/** Target world density of the projected shadow: one texel per 20 mm of plan. */
export const PLANAR_SHADOW_TEXEL_MM = 20;
/** Smallest and largest edge of the projected texture, in texels; the device `maxTextureSize` may lower the largest. */
export const PLANAR_SHADOW_MIN = 64;
export const PLANAR_SHADOW_MAX = 8192;
/** Multisampling for the projected texture (clamped to the device's `maxSamples`). */
export const PLANAR_SHADOW_SAMPLES = 4;

/** Plan bounds of the ground surface, in millimetres. */
export interface PlanarBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** The projected texture's size and sample count for a ground surface and device limits. */
export function planarTargetSize(
  bounds: PlanarBounds,
  maxTextureSize = PLANAR_SHADOW_MAX,
  maxSamples = PLANAR_SHADOW_SAMPLES,
): { width: number; height: number; samples: number } {
  const edgeLimit = Math.max(1, Math.min(PLANAR_SHADOW_MAX, Math.floor(maxTextureSize)));
  const edge = (span: number) => {
    const wanted = Math.round(Math.abs(span) / PLANAR_SHADOW_TEXEL_MM);
    return Math.max(Math.min(PLANAR_SHADOW_MIN, edgeLimit), Math.min(edgeLimit, wanted));
  };
  return {
    width: edge(bounds.maxX - bounds.minX),
    height: edge(bounds.maxY - bounds.minY),
    samples: Math.max(0, Math.min(PLANAR_SHADOW_SAMPLES, Math.floor(maxSamples))),
  };
}

/** A point's shadow on the ground plane at `groundY`, projected along `sunToSun` (a unit vector toward the sun). */
export function projectToGround(
  point: { x: number; y: number; z: number },
  sunToSun: { x: number; y: number; z: number },
  groundY: number,
): { x: number; y: number; z: number } {
  const t = (point.y - groundY) / sunToSun.y;
  return { x: point.x - sunToSun.x * t, y: groundY, z: point.z - sunToSun.z * t };
}

/** The UV of a plan point (millimetres) in the projected texture over `bounds`. */
export function groundPlanUv(planX: number, planY: number, bounds: PlanarBounds): { u: number; v: number } {
  return {
    u: (planX - bounds.minX) / (bounds.maxX - bounds.minX),
    v: (planY - bounds.minY) / (bounds.maxY - bounds.minY),
  };
}

/** The UV of a scene point's ground position (scene metres: x plan x, z minus plan y) in the projected texture. */
export function sceneGroundUv(sceneX: number, sceneZ: number, bounds: PlanarBounds): { u: number; v: number } {
  return groundPlanUv(sceneX * 1000, -sceneZ * 1000, bounds);
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The shadow strength of a fading caster at a ground point: `f` is the lesser of the model's remaining opacity
 * at the casting point and at the ground point along its fade line, reduced by the same early cut-off the
 * overlay uses (`f * smoothstep(0.3, 0.5, f)`), so a shadow is gone before the model's last trace.
 */
export function planarShadowStrength(casterFade: number, groundFade = 1): number {
  const f = Math.max(0, Math.min(casterFade, groundFade));
  return f * smoothstep(0.3, 0.5, f);
}

/**
 * Projected vertex shader: raw world position to the ground plane along `uSunToSun`, mapped by the ground
 * bounds to clip space; the raw world position is kept for the vClip.
 */
export const PLANAR_VERTEX_SHADER = /* glsl */ `
  uniform vec3 uSunToSun;
  uniform float uGroundY;
  uniform vec4 uGroundBounds;
  varying vec3 vRawWorld;
  varying vec2 vGroundScene;
  void main() {
    vec4 local = vec4( position, 1.0 );
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    vec4 raw = modelMatrix * local;
    vRawWorld = raw.xyz;
    float drop = ( raw.y - uGroundY ) / uSunToSun.y;
    vec3 projected = raw.xyz - uSunToSun * drop;
    projected.y = uGroundY;
    vGroundScene = projected.xz;
    vec2 planMm = vec2( projected.x * 1000.0, -projected.z * 1000.0 );
    vec2 uv = ( planMm - uGroundBounds.xy ) / ( uGroundBounds.zw - uGroundBounds.xy );
    gl_Position = vec4( uv * 2.0 - 1.0, 0.0, 1.0 );
  }
`;

/** How many section clipping planes a projected caster material can carry. */
export const MAX_PLANAR_CLIP_PLANES = 4;

/**
 * Projected fragment shader: solid casters write 1; a fading line writes the lesser of its fade at the raw
 * caster point and at the projected ground point, with the early cut-off. Below-ground caster fragments and
 * those cut away by the section planes are discarded, so a basement casts nothing outside the ground's cut
 * holes and a shown storey's cut-away part casts nothing. Clipping is done in world space from the source
 * material's planes; hidden storeys and context models carry none and keep their full silhouette.
 */
export const PLANAR_FRAGMENT_SHADER = /* glsl */ `
  uniform vec2 uFadeFrom;
  uniform vec2 uFadeDir;
  uniform float uFadeLen2;
  uniform float uGroundY;
  uniform vec4 uClipPlanes[${MAX_PLANAR_CLIP_PLANES}];
  uniform float uClipCount;
  uniform float uClipIntersection;
  varying vec3 vRawWorld;
  varying vec2 vGroundScene;
  void main() {
    if ( uClipCount > 0.5 ) {
      if ( uClipIntersection > 0.5 ) {
        bool clipped = true;
        for ( int i = 0; i < ${MAX_PLANAR_CLIP_PLANES}; i ++ ) {
          if ( float( i ) < uClipCount ) clipped = clipped && ( dot( vRawWorld, uClipPlanes[ i ].xyz ) + uClipPlanes[ i ].w < 0.0 );
        }
        if ( clipped ) discard;
      } else {
        for ( int i = 0; i < ${MAX_PLANAR_CLIP_PLANES}; i ++ ) {
          if ( float( i ) < uClipCount && dot( vRawWorld, uClipPlanes[ i ].xyz ) + uClipPlanes[ i ].w < 0.0 ) discard;
        }
      }
    }
    // Geometry at or below the ground plane (flat ground slabs, basements, sunken slabs) casts nothing.
    if ( vRawWorld.y <= uGroundY + 0.01 ) discard;
    float strength = 1.0;
    if ( uFadeLen2 > 0.0 ) {
      float tCaster = clamp( dot( vRawWorld.xz - uFadeFrom, uFadeDir ) / uFadeLen2, 0.0, 1.0 );
      float casterFade = 1.0 - tCaster * tCaster * ( 3.0 - 2.0 * tCaster );
      float tGround = clamp( dot( vGroundScene - uFadeFrom, uFadeDir ) / uFadeLen2, 0.0, 1.0 );
      float groundFade = 1.0 - tGround * tGround * ( 3.0 - 2.0 * tGround );
      float f = min( casterFade, groundFade );
      strength = f * smoothstep( 0.3, 0.5, f );
    }
    gl_FragColor = vec4( vec3( strength ), 1.0 );
  }
`;
