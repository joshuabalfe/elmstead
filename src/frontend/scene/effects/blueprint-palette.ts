/**
 * The blueprint's colours and how each class of element is filled. sRGB hex throughout; the effect
 * converts to linear where it builds uniforms and shader constants.
 */
import type { MaterialKind } from "./types.js";

/** The paper: lighter in the middle of the picture, darker at the edges (a vignette). */
export const PAPER = { centre: 0x1d5eb0, edge: 0x0a3370 } as const;
/** The scene background while the style is on: what a pixel with nothing in it is drawn as before the paper replaces it. */
export const BACKGROUND = 0x145097;
/** The drafting grid's line colour, blended over the paper. */
export const GRID = 0x8fc6ff;
/** Line-work: silhouettes in near-white, creases and class changes in pale cyan. */
export const LINE = { silhouette: 0xf4faff, crease: 0xc2e4ff } as const;

/** What Diff's added, changed and removed colours become on the print: the same hues, richer and lighter. */
export const DIFF = { added: 0x6fe39a, changed: 0xffd84a, removed: 0xff7a7a } as const;

/** How a kind of element is filled, before the line-work: a flat colour and an optional hatch. */
export interface Fill {
  /** The fill, sRGB hex. */
  colour: number;
  /** Faces that point up are lightened by this fraction toward white (a flat step, not shading). */
  top?: number;
  /** Hatching drawn in the fill. */
  hatch?: "roof" | "slab" | "glass" | "bands";
}

/**
 * Lightness tells the classes apart: a floor slab is dark, walls mid, roofs mid with courses,
 * openings and frames light, glass pale and hatched. Every fill sits clearly lighter than the paper
 * and clearly darker than the line-work.
 */
export const FILLS: Record<MaterialKind | "other", Fill> = {
  wall: { colour: 0x4a8bd2, top: 0.18 },
  // Hidden in this style (a covering is drawn only in `ifc` and `measured`); the wall's fill if one slips through.
  covering: { colour: 0x4a8bd2, top: 0.18 },
  slab: { colour: 0x2f6bb5, hatch: "slab" },
  ground: { colour: 0x2a64ad, hatch: "slab" },
  paving: { colour: 0x2f6bb5, hatch: "slab" },
  grass: { colour: 0x2f6bb5, hatch: "slab" },
  soil: { colour: 0x2f6bb5, hatch: "slab" },
  terrain: { colour: 0x1d5eb0 },
  door: { colour: 0x7fb2e6 },
  doorPanel: { colour: 0x6aa2de },
  doorPvc: { colour: 0x8ec1ed },
  doorPvcPanel: { colour: 0x7db4e8 },
  glazing: { colour: 0x7cc0ee, hatch: "glass" },
  frame: { colour: 0xa9d0f2 },
  stair: { colour: 0x5a98d8, hatch: "bands" },
  railing: { colour: 0x2b66b0 },
  furniture: { colour: 0x3d7bc4 },
  sanitary: { colour: 0x5f9fdc },
  roof: { colour: 0x6ca4e2, top: 0.12, hatch: "roof" },
  sill: { colour: 0xa9d0f2 },
  structure: { colour: 0x7db0e4 },
  drainage: { colour: 0x86c3e6 },
  bark: { colour: 0x4a8bd2 },
  foliage: { colour: 0x6ca4e2 },
  chimney: { colour: 0x5b93cf, top: 0.14 },
  // A door hood: a blue step between the furniture's and the stair's, told apart by lightness
  // (a dozen green-channel steps clear of each, as the palette's other neighbours are).
  canopy: { colour: 0x4587c6, top: 0.14 },
  // A door surround: the next step up, between the canopy's and the stair's, told apart by lightness.
  surround: { colour: 0x4d8fce, top: 0.14 },
  // Wall materials: blue steps in the lightness gaps around the wall's own, each a colour no other
  // class uses, told apart by lightness with no pattern.
  stone: { colour: 0x5292d8, top: 0.18 },
  brick: { colour: 0x4484cc, top: 0.18 },
  timber: { colour: 0x74aae3, top: 0.18 },
  other: { colour: 0x4a8bd2 },
};
