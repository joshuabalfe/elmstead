/**
 * The sun floor the ground is sized by, and the margin the viewer's soft shadow edge needs.
 *
 * The viewer's sun never sits lower than this. A building of height `h` casts a shadow
 * `h / tan(floor)`, so the ground must lie at least that far out to carry it. The frontend's sun
 * arc and the shared ground derivation read the same constants, so the terrain and the light
 * cannot drift apart.
 */

/** The lowest elevation (degrees above the horizon) the viewer's sun reaches. */
export const SHADOW_MIN_ELEVATION = 20;

/** How far past the longest shadow the ground reaches, so the viewer's fade lies on ground (mm). */
export const SHADOW_FADE_MARGIN_MM = 2000;
