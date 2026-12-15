/**
 * The viewer's styles, apart from the scene so the list, the `?style=` parsing and which styles are
 * post-processed can be tested without a browser or three.js. The toolbar's selector and the engine
 * both read this one list.
 */

/** Every style the viewer can draw, in the order the selector lists them. */
export const STYLE_IDS = ["plan", "ifc", "blueprint", "sketch", "drawing-wash", "drawing-shade"] as const;

export type StyleId = (typeof STYLE_IDS)[number];

export interface StyleInfo {
  id: StyleId;
  /** The name in the selector. */
  label: string;
  /** One line for the selector's tooltip. */
  description: string;
}

export const STYLE_INFO: readonly StyleInfo[] = [
  { id: "plan", label: "Plan", description: "The plan's colours and labels" },
  { id: "ifc", label: "IFC", description: "The IFC's own colours" },
  { id: "blueprint", label: "Blueprint", description: "Blue paper with white line-work" },
  { id: "sketch", label: "Sketch", description: "Hand-drawn ink and hatching" },
  {
    id: "drawing-wash",
    label: "Drawing - Wash",
    description: "Ruled line-work and pale coloured washes on cream paper",
  },
  {
    id: "drawing-shade",
    label: "Drawing - Shade",
    description: "Ruled line-work in one warm grey, by tone and texture, on cream paper",
  },
];

/**
 * The styles whose picture goes through a screen-space effect. Every other style draws straight to
 * the canvas, exactly as the viewer did before effects existed.
 */
const POST_PROCESSED: ReadonlySet<StyleId> = new Set<StyleId>(["blueprint", "sketch", "drawing-wash", "drawing-shade"]);

/** Style ids the viewer used before they were renamed, which `?style=` still accepts. */
const RENAMED: Readonly<Record<string, StyleId>> = { measured: "drawing-wash" };

export const isStyleId = (value: unknown): value is StyleId =>
  typeof value === "string" && (STYLE_IDS as readonly string[]).includes(value);

/** The style a viewer opens in with no `?style=`: the plan interactively, the IFC's colours in a snapshot. */
export const defaultStyle = (snapshot: boolean): StyleId => (snapshot ? "ifc" : "plan");

/** The style `?style=` asks for; none, or a value that is no style, gives the mode's default. */
export function parseStyle(params: Pick<URLSearchParams, "get">, snapshot: boolean): StyleId {
  const raw = params.get("style");
  const value = raw !== null && Object.hasOwn(RENAMED, raw) ? RENAMED[raw] : raw;
  return isStyleId(value) ? value : defaultStyle(snapshot);
}

/**
 * Whether a style draws the IFC's ground element. Blueprint does not: its drafting grid stands in for
 * the ground, so the Ground switch has nothing to show or hide there.
 */
export const drawsGround = (id: StyleId): boolean => id !== "blueprint";

/** Whether a style draws through post-processing passes. */
export const isPostProcessed = (id: StyleId): boolean => POST_PROCESSED.has(id);

/**
 * Whether a style draws the sheet's furniture (title block, scale bar and north arrow): Drawing - Shade.
 * See `DrawingPalette.sheet`. Every interactive view but a camera the URL gives is orthographic already.
 */
export const drawsSheet = (id: StyleId): boolean => id === "drawing-shade";

/** Whether a style is one of the two Drawing styles, which share a pass, a ground line and coverings. */
export const isDrawing = (id: StyleId): boolean => id === "drawing-wash" || id === "drawing-shade";
