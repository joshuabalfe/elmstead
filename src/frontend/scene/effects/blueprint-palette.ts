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

/**
 * Whether the viewer's labels and dimension lines are lettered in the blueprint's palette (pale text in a
 * paper-blue halo, pale dimension lines; blueprint-overlay.ts) instead of the plan's dark ink. Off, because
 * the shared viewer contract draws labels identically in every style (tests/viewer-styles.test.ts compares
 * them with ifc style pixel for pixel); on, the print reads far better. A decision for the viewer's
 * owners: see the report's needsSharedChange.
 */
export const TINT_OVERLAYS = false;

/** Lettering and dimension lines over the print (blueprint-overlay.ts): pale text in a halo of paper blue. */
export const LABEL_INK = 0xe4f4ff;
export const LABEL_HALO = 0x0c3c86;
export const DIMENSION_LINE = 0xbfe4ff;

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
  slab: { colour: 0x2f6bb5, hatch: "slab" },
  ground: { colour: 0x2a64ad, hatch: "slab" },
  terrain: { colour: 0x1d5eb0 },
  door: { colour: 0x7fb2e6 },
  doorPanel: { colour: 0x6aa2de },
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
  other: { colour: 0x4a8bd2 },
};
