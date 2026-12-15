/**
 * The measured style's paper, inks and how each class of element is filled, in sRGB hex throughout;
 * the effect converts to linear where it builds uniforms and shader constants. A measured drawing is
 * a ruled drawing on cream paper: pale hand-colourist tints darker than the paper and lighter than
 * the ink, line-work in three weights, and texture only where the drawing office would show it (roof
 * courses, paving joints). No wall texture is invented: the schema records no wall material.
 */
import type { MaterialKind } from "./types.js";

/** The paper, an even warm cream: no vignette, unlike the blueprint's. It is also the scene background while the style is on, so faded edges blend into it. */
export const PAPER = 0xfbf8ee;

/** The ink: warm near-black. Silhouettes are drawn in it; creases are a shade lighter, so the two read apart. */
export const LINE = { silhouette: 0x2b2722, crease: 0x3d372f } as const;

/** The composite's crease test: normals with a dot product below this (about 44 degrees apart) make a crease. */
export const CREASE_COS = 0.72;

/** The pen's pressure swells and fades across the sheet between these, scaling every line's width. */
export const PRESS_MIN = 0.72;
export const PRESS_MAX = 1.28;

/** Roof courses and paving joints, drawn in the fill darkened by this factor. */
export const TEXTURE_DARKEN = 0.78;

/**
 * The watercolour wash's pigment, pooled where the brush stopped: a band reaching `edgePx` CSS pixels
 * inside the edge of each face or material, made `darker` (a fraction of the fill's brightness) and
 * `richer` (a fraction more colour) at the edge and fading inward to nothing. The edges are blurred in
 * stages from a mask, so the fade is smooth; `density` sets where in that fade the band is full strength
 * and `tail` above 1 thins its outer part. `wobblePx` is how far the band's edge wanders, as a hand's does.
 */
export const WASH = { edgePx: 48, darker: 0.32, richer: 0.55, density: 1.6, tail: 1.5, wobblePx: 6 } as const;

/** An outside corner whose faces' normals have a dot product at or below this (about 78 degrees apart) is drawn at the full corner weight; from the crease test's threshold up to it the line eases in. */
export const CORNER_COS = 0.2;

/**
 * The line weights in CSS pixels: heavy silhouettes, medium class changes (window and material
 * openings), fine creases. Texture is finer still, in the fill shader. The weights are generous
 * because the drawing is usually read well zoomed out, where a fine line disappears. `corner` is the
 * width of an outside corner, as heavy as a silhouette.
 */
export const LINE_WIDTH = { silhouette: 3.8, classChange: 1.7, crease: 0.9, corner: 3.8 } as const;

/**
 * Lines get heavier as they near the camera and finer as they recede. The weight eases from 1 at the
 * reference depth (the camera's distance to the model's middle) towards `max` for near lines and `min`
 * for far ones, `exponent` setting how fast it eases per doubling of distance.
 */
export const DEPTH_WEIGHT = { exponent: 0.8, min: 0.6, max: 1.7 } as const;

/** The depth jump (relative second difference) at which a silhouette is drawn at full weight; from the test's threshold up to this it eases in. */
export const SIL_FULL = 0.2;

/**
 * A line runs on past the corner where it ends by this fraction of its own length in the model, up
 * to `metres`, so a long wall runs on further than a window edge and the stub keeps its proportion
 * as the camera zooms. On screen a stub is never longer than `maxCss` CSS pixels.
 */
export const OVERSHOOT = { fraction: 0.08, metres: 0.3, maxCss: 120 } as const;

/** What Diff's added, changed and removed colours become on the paper: the same hues, dark enough to read on cream. */
export const DIFF = { added: 0x3f7d4e, changed: 0xa8781f, removed: 0xb33b32 } as const;

/** How a kind of element is filled, before the line-work: a flat pale tint and an optional texture. */
export interface Fill {
  /** The fill, sRGB hex. */
  colour: number;
  /** Faces that point up are lightened by this fraction toward white (a flat step, not shading). */
  top?: number;
  /** Faces that point down are darkened by this fraction (a flat step, not shading). */
  shade?: number;
  /** Texture drawn in the fill, in world space, on near-horizontal faces. */
  hatch?: "roof" | "paving" | "bands";
}

/** A wall covering's tint: how far the wall's fill is pushed toward the covering's own colour (0 the wall's, 1 its colour). */
export const COVERING = { toward: 0.7 } as const;

/**
 * Tints tell the classes apart the way a hand-colourist's palette does: all near the paper in
 * lightness, each a step away from its neighbours, with roofs and floors the warmest and the
 * pale blues of glazing and sanitary ware the coolest. Every fill is clearly darker than the paper
 * and clearly lighter than the ink.
 */
export const FILLS: Record<MaterialKind | "other", Fill> = {
  wall: { colour: 0xf0e6d0, top: 0.12, shade: 0.05 },
  slab: { colour: 0xe2dccd, top: 0.06 },
  ground: { colour: 0xe1dbc9, top: 0.06 },
  terrain: { colour: 0xe6e2d6 },
  paving: { colour: 0xe4dccb, top: 0.05, hatch: "paving" },
  grass: { colour: 0xd6dfb0 },
  // Bare earth, a pale step of the plan's soil brown, clear of the paving's grey.
  soil: { colour: 0xcdb79b },
  door: { colour: 0xd8b98e },
  doorPanel: { colour: 0xc9a878 },
  // PVC doors are off-white in the model: near paper, with the panels a shade deeper.
  doorPvc: { colour: 0xeeeae0 },
  doorPvcPanel: { colour: 0xe4e0d4 },
  // Glazing keeps the model's own transparency, so the drawing looks through the windows as the IFC does.
  glazing: { colour: 0xe0ebec },
  frame: { colour: 0xf7f3e7 },
  sill: { colour: 0xf6f1e4 },
  stair: { colour: 0xe7e4d0, hatch: "bands" },
  railing: { colour: 0x9d9a90 },
  furniture: { colour: 0xe6dac0 },
  sanitary: { colour: 0xe4ebee },
  roof: { colour: 0xdcc3a4, top: 0.08, hatch: "roof" },
  structure: { colour: 0xd6c9b2, top: 0.06 },
  drainage: { colour: 0xc7d9d2 },
  // A covering's own fill is the wall's tint pushed toward its colour (see COVERING); this is its fallback.
  covering: { colour: 0xede6d9, top: 0.12, shade: 0.05 },
  other: { colour: 0xefe9db },
};
