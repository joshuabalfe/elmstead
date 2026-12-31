/**
 * The fade of a shadow's caster (openspec change elm-103-fade-out-terrace): a fading context model still blocks the
 * sun and casts its shadow, but its shadow thins and goes out as the model itself fades, so no shadow stands where the
 * model is gone. The sun rig renders, alongside its shadow map and from the same shadow camera, a small map holding how
 * much of the nearest caster is left at each texel (1 for a solid caster, 0 for one faded away). Every receiver reads
 * it where it reads the shadow: a faded shadow lookup is mixed back towards fully lit by the caster's fade.
 *
 * The uniforms are one object each, shared by the sun rig (which renders the map) and by every material it patches.
 */
import type * as THREE from "three";

/** What the sun rig sets when it renders the caster-fade map; null/0 leaves every shadow as the shadow map says. */
export const shadowCasterFade = {
  map: { value: null as THREE.Texture | null },
  on: { value: 0 },
};

/**
 * GLSL declarations for a receiver's fragment shader: the uniforms and `elmsteadShadowFade(visibility, shadowCoord)`,
 * which takes a shadow visibility (1 lit, 0 in shadow) and returns it attenuated by the fade of the caster the shadow
 * map holds at that shadow coordinate. A shadow from a solid caster is left whole; a shadow whose caster has faded
 * out is lit again. The map's green channel says 1 where the caster is a fading context model and 0 for a solid one;
 * `elmsteadShadowFadeWithoutGhosts` ignores a fading caster's shadow altogether, which a fading context surface uses
 * for its own shadow so it is not shaded inside itself (only its shadow on the ground and solid surfaces remains).
 */
export const SHADOW_FADE_GLSL = /* glsl */ `
  uniform sampler2D uShadowFadeMap;
  uniform float uShadowFadeOn;
  float elmsteadShadowFade( float visibility, vec4 shadowCoord ) {
    if ( uShadowFadeOn < 0.5 ) return visibility;
    vec2 uv = shadowCoord.xy / shadowCoord.w;
    if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return visibility;
    vec4 caster = texture2D( uShadowFadeMap, uv );
    // A solid caster (green 0) or an empty texel leaves the shadow lookup as it was.
    if ( caster.g < 0.5 ) return visibility;
    float fade = caster.b > 0.5 ? caster.r : 0.0;
    // The shadow goes out before the last trace of the caster does, so a nearly faded model does not leave a
    // ghostly shadow footprint beyond it.
    fade *= smoothstep( 0.3, 0.5, fade );
    return mix( 1.0, visibility, fade );
  }
  float elmsteadShadowFadeWithoutGhosts( float visibility, vec4 shadowCoord ) {
    if ( uShadowFadeOn < 0.5 ) return visibility;
    vec2 uv = shadowCoord.xy / shadowCoord.w;
    if ( uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ) return visibility;
    vec4 caster = texture2D( uShadowFadeMap, uv );
    // A solid caster's shadow is kept as it was; any fading caster's is left out of a fading surface.
    if ( caster.g < 0.5 ) return visibility;
    return 1.0;
  }
`;
