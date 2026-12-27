/**
 * The measured style's paper, inks and how each class of element is filled, in sRGB hex throughout;
 * the effect converts to linear where it builds uniforms and shader constants. A measured drawing is
 * a ruled drawing on cream paper: pale hand-colourist tints darker than the paper and lighter than
 * the ink, line-work in three weights, and texture only where the drawing office would show it (roof
 * courses, paving joints) and on a wall whose material the model names (rubble, courses, pales).
 */
import type { MaterialKind } from "./types.js";

/** The paper, an even warm cream: no vignette, unlike the blueprint's. It is also the scene background while the style is on, so faded edges blend into it. */
export const PAPER = 0xfbf8ee;

/** The ink: warm near-black. Silhouettes are drawn in it; creases are a shade lighter, so the two read apart. */
export const LINE = { silhouette: 0x2b2722, crease: 0x3d372f } as const;

/** The heavy line along the ground round the building: how wide it is on the screen, in CSS pixels, across the ground (a ribbon lying on the ground is foreshortened, so it reads about half of this from a usual high angle). */
export const GROUND_LINE = { px: 10 } as const;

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

/**
 * What Diff's added, changed and removed colours become on the paper: the same hues, light and clear enough to
 * read as washes, and still clear of the fills. They pass through the lighting and the pigment's darkening like any
 * fill, so a dark colour here would come out near black under the sun.
 */
export const DIFF = { added: 0x8fd8a6, changed: 0xf0c75a, removed: 0xec8a80 } as const;

/** How a kind of element is filled, before the line-work: a flat pale tint and an optional texture. */
export interface Fill {
  /** The fill, sRGB hex. */
  colour: number;
  /** Faces that point up are lightened by this fraction toward white (a flat step, not shading). */
  top?: number;
  /** Faces that point down are darkened by this fraction (a flat step, not shading). */
  shade?: number;
  /** Texture drawn in the fill, in world space, on near-horizontal faces. */
  hatch?:
    | "roof"
    | "paving"
    | "bands"
    | "diagonal"
    | "dense"
    | "clad"
    | "glass"
    | "courses"
    | "grain"
    | "speck"
    | "rubble"
    | "pales";
}

/**
 * A drawing style's colours. Drawing - Wash tints each class its own hue; Drawing - Shade keeps to one
 * warm grey-brown in steps. Everything else (paper, ink, line weights, the pigment's reach) is shared.
 */
export interface DrawingPalette {
  /** The style's id, which also keys its shader programs, so the two never share a compiled one. */
  id: "drawing-wash" | "drawing-shade";
  /** How each kind of element is filled. */
  fills: Record<MaterialKind | "other", Fill>;
  /** How far a wall covering's fill is pushed from the wall's tint toward the covering's own colour (0 the wall's, 1 its colour). */
  coveringToward: number;
  /**
   * Whether the style is one hue in steps of lightness: a covering is then filled in the grey of its own
   * lightness (not its colour), so it reads by being darker than the wall, and by its courses.
   */
  monochrome: boolean;
  /** How far the sun's shading takes a fill from its flat tint (1 all the way, as in Wash; less for a quieter sheet). */
  sunShade: number;
  /** What texture lines darken the fill to (a factor of its brightness): lower is bolder. */
  textureDarken: number;
  /** Texture fades out as its period shrinks on the screen, from `from` to `to` times the pixel ratio, in CSS pixels. Lower keeps it visible from further. */
  textureFade: { from: number; to: number };
  /** How strongly the pigment pools at an edge: 1 as in Drawing - Wash, 0 for flat tone with a clean edge. */
  wash: number;
  /** The pen's evenness: its pressure swells between these, its ink's density falls to `densityMin` at the lightest, and a line drifts up to `wobble` CSS px off true. */
  pen: { pressMin: number; pressMax: number; densityMin: number; wobble: number };
  /** How much heavier a cut edge (where the section plane opens a solid) is drawn than a silhouette: 1 for no difference. */
  cutWeight: number;
  /**
   * The fill of what a section cuts, in solid ink, or null for none: a solid the section plane opens shows its
   * inside (a back face) for the `kinds`, and the up-facing faces of the `tops` kinds, which end at the top
   * shown storey, are drawn as the cut of its walls.
   */
  poche: {
    colour: number;
    kinds: readonly (MaterialKind | "covering")[];
    tops: readonly (MaterialKind | "covering")[];
  } | null;
  /**
   * Highlights laid over the fills, where the light falls, in the paper's white: faces turned to it are lifted by
   * `lift` and crossed by loose white strokes of up to `stroke` (all but the `skip` kinds); glass is glinted white, not darker. Null for none.
   */
  highlight: { lift: number; stroke: number; skip: readonly (MaterialKind | "covering")[] } | null;
  /** Shows the north arrow, whatever the labels do, as a drawn sheet always has one. */
  sheet: boolean;
  /** How much richer (a fraction more colour) the pigment is where it pools: near 0 where the fills are nearly grey. */
  washRicher: number;
}

/**
 * Tints tell the classes apart the way a hand-colourist's palette does: all near the paper in
 * lightness, each a step away from its neighbours. Walls are a neutral stone, ground and paving
 * cooler greys, roofs slate, timber brown, and glazing and sanitary ware the pale blues. Every fill
 * is clearly darker than the paper and clearly lighter than the ink.
 */
/**
 * Tints tell the classes apart the way a hand-colourist's palette does: all near the paper in
 * lightness, each a step away from its neighbours. Walls are a neutral stone, ground and paving
 * cooler greys, roofs slate, timber brown, and glazing and sanitary ware the pale blues. Every fill
 * is clearly darker than the paper and clearly lighter than the ink.
 */
const WASH_FILLS: Record<MaterialKind | "other", Fill> = {
  wall: { colour: 0xede6d9, top: 0.12, shade: 0.05, hatch: "courses" },
  slab: { colour: 0xd9d9d2, top: 0.06 },
  ground: { colour: 0xd3d5cd, top: 0.06 },
  terrain: { colour: 0xe6e2d6 },
  paving: { colour: 0xd7d8d2, top: 0.05, hatch: "paving" },
  grass: { colour: 0xcad6ae },
  // Bare earth, a pale step of the plan's soil brown, clear of the paving's grey.
  soil: { colour: 0xc6b49b },
  door: { colour: 0xbfa888, hatch: "grain" },
  doorPanel: { colour: 0xaf9677, hatch: "grain" },
  // PVC doors are off-white in the model: near paper, with the panels a shade deeper.
  doorPvc: { colour: 0xeeeae0 },
  doorPvcPanel: { colour: 0xe4e0d4 },
  // Glazing keeps the model's own transparency, so the drawing looks through the windows as the IFC does.
  glazing: { colour: 0xd3e2ea, hatch: "glass" },
  frame: { colour: 0xf4f2ea },
  sill: { colour: 0xf2efe6 },
  stair: { colour: 0xe0e0d5, hatch: "bands" },
  railing: { colour: 0x9d9a90 },
  furniture: { colour: 0xe3dccb },
  sanitary: { colour: 0xdfe7ec },
  roof: { colour: 0xb4bcc4, top: 0.08, hatch: "roof" },
  structure: { colour: 0xb09676, top: 0.06, hatch: "grain" },
  drainage: { colour: 0xc3d3d0 },
  bark: { colour: 0x8a7b6c },
  foliage: { colour: 0x9bb38a },
  // Brick, a step warmer than the structure's timber and clearly deeper than the soil.
  chimney: { colour: 0xb8735f, top: 0.06, hatch: "courses" },
  // A door hood: painted trim, a pale grey-green between the drainage's and the foliage's.
  canopy: { colour: 0xb9c2b2 },
  // A door surround: painted trim a step lighter than the hood's wash.
  surround: { colour: 0xc2cab9 },
  // Wall materials: stone cooler than wall, brick warmer, timber pales like a fence.
  stone: { colour: 0xd6d6d0, top: 0.1, shade: 0.05, hatch: "rubble" },
  brick: { colour: 0xc08a72, top: 0.06, hatch: "courses" },
  timber: { colour: 0xb7a284, hatch: "pales" },
  // A covering's own fill is the wall's tint pushed toward its colour (see COVERING); this is its fallback.
  covering: { colour: 0xede6d9, top: 0.12, shade: 0.05 },
  other: { colour: 0xe9e6dd },
};

/** One warm grey at a lightness (0 to 255): the single hue of Drawing - Shade, so classes differ by step, not tint. */
const warm = (l: number): number => (l << 16) | (Math.round(l * 0.98) << 8) | Math.round(l * 0.95);

/**
 * Drawing - Shade: the same drawing in one warm grey. Classes are told apart by their step of
 * lightness and by texture drawn in the fill (hatching on the ground, courses on the roof and the
 * covering, a glint across glass), not by hue. Walls and slabs are its lightest steps, roofs, timber
 * and structure its darkest.
 */
const SHADE_FILLS: Record<MaterialKind | "other", Fill> = {
  wall: { colour: warm(0xe8), top: 0.1, shade: 0.05, hatch: "courses" },
  slab: { colour: warm(0xd8), top: 0.05, hatch: "speck" },
  ground: { colour: warm(0xd0), top: 0.05, hatch: "speck" },
  terrain: { colour: warm(0xe4), hatch: "speck" },
  paving: { colour: warm(0xd2), top: 0.05, hatch: "paving" },
  grass: { colour: warm(0xc4), hatch: "diagonal" },
  soil: { colour: warm(0xb0), hatch: "dense" },
  door: { colour: warm(0xa0), hatch: "grain" },
  doorPanel: { colour: warm(0x90), hatch: "grain" },
  doorPvc: { colour: warm(0xee) },
  doorPvcPanel: { colour: warm(0xe2) },
  glazing: { colour: warm(0xdc), hatch: "glass" },
  frame: { colour: warm(0xf2) },
  sill: { colour: warm(0xf0) },
  stair: { colour: warm(0xd6), hatch: "bands" },
  railing: { colour: warm(0x8c) },
  furniture: { colour: warm(0xda), hatch: "grain" },
  sanitary: { colour: warm(0xe6) },
  roof: { colour: warm(0x9c), top: 0.06, hatch: "roof" },
  structure: { colour: warm(0x84), top: 0.05, hatch: "grain" },
  drainage: { colour: warm(0xc8) },
  bark: { colour: warm(0x98) },
  foliage: { colour: warm(0xbc) },
  chimney: { colour: warm(0xa8), top: 0.05, hatch: "courses" },
  canopy: { colour: warm(0xb4) },
  surround: { colour: warm(0xc0) },
  // Wall materials, told apart by step and texture as every class is.
  stone: { colour: warm(0xd4), top: 0.1, shade: 0.05, hatch: "rubble" },
  brick: { colour: warm(0xac), top: 0.05, hatch: "courses" },
  timber: { colour: warm(0x94), hatch: "pales" },
  covering: { colour: warm(0xe8), top: 0.1, shade: 0.05, hatch: "clad" },
  other: { colour: warm(0xe0) },
};

export const WASH_PALETTE: DrawingPalette = {
  id: "drawing-wash",
  fills: WASH_FILLS,
  coveringToward: 0.7,
  monochrome: false,
  textureDarken: TEXTURE_DARKEN,
  sunShade: 0.8,
  textureFade: { from: 4, to: 9 },
  wash: 1,
  // The pen drifts a little, as Shade's does, but less: the pigment is Wash's own hand.
  pen: { pressMin: PRESS_MIN, pressMax: PRESS_MAX, densityMin: 0.78, wobble: 0.6 },
  cutWeight: 1.3,
  // What a section cuts is a deep warm brown, not Shade's near black, to stay with the colours.
  poche: {
    colour: 0x3b3029,
    kinds: ["wall", "slab", "covering", "roof", "chimney", "stone", "brick", "timber"],
    tops: ["wall", "covering", "stone", "brick", "timber"],
  },
  highlight: { lift: 0.1, stroke: 0.55, skip: ["terrain", "ground", "grass", "soil"] },
  sheet: false,
  washRicher: WASH.richer,
};

export const SHADE_PALETTE: DrawingPalette = {
  id: "drawing-shade",
  fills: SHADE_FILLS,
  // A covering takes the grey of its own lightness, so a dark green reads as a darker wall.
  coveringToward: 0.4,
  monochrome: true,
  // Texture does the separating here, so the lines are bolder and stay visible from further away.
  textureDarken: 0.6,
  sunShade: 0.65,
  textureFade: { from: 2.5, to: 6 },
  // An architect's sheet: flat tone with a clean edge, an even pen, cut solids in solid ink, shade ruled.
  wash: 0,
  // Steadier than Wash's, but a hand's: lines swell and thin a little, the ink varies, and a long line drifts
  // under a pixel off true, along the model's own coordinates so that it stays with its surface as the camera moves.
  pen: { pressMin: 0.82, pressMax: 1.18, densityMin: 0.86, wobble: 0.9 },
  cutWeight: 1.5,
  poche: {
    colour: 0x2e2a25,
    kinds: ["wall", "slab", "covering", "roof", "chimney", "stone", "brick", "timber"],
    tops: ["wall", "covering", "stone", "brick", "timber"],
  },
  // Not on the ground, which is a flat plane of the whole sheet's width: strokes there read as rain.
  highlight: { lift: 0.12, stroke: 0.7, skip: ["terrain", "ground"] },
  sheet: true,
  washRicher: 0,
};
