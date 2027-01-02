/**
 * The pale greys context items are drawn in, by kind of IFC element (see scene/context-models.ts). A style that draws lines
 * where the kind of surface changes (the drawing styles) reads each grey back as its own class, so a window, a roof and a wall
 * are told apart by an outline and not only by their lightness.
 */
export const GREY = 0xd6d7d9;
export const TONES: Record<string, number> = {
  IFCROOF: 0xc7c9cc,
  IFCCHIMNEY: 0xccced0,
  // The wall's own grey: a floor slab's edge shows on the facade between the storeys, and a different grey would be a
  // different class, so the drawing styles would rule it as an edge there.
  IFCSLAB: GREY,
  IFCWINDOW: 0xbfc2c7,
  IFCDOOR: 0xc3c5c9,
  IFCRAILING: 0xcacccf,
  IFCSTAIR: 0xd2d4d6,
  IFCSTAIRFLIGHT: 0xd2d4d6,
  IFCCOVERING: 0xd8dadc,
};

/** The custom id prefix of the highlighted materials context items are drawn in (scene/context-models.ts). */
export const CONTEXT_MATERIAL_PREFIX = "context-model-";

/** A fade line in the shown model's plan, in mm: from `from` (as solid as any context) to `to` (nothing). */
export type FadeLine = readonly [fromX: number, fromY: number, toX: number, toY: number];

/**
 * The custom id of the material a context item of this grey is drawn in. A fading reference (openspec change
 * elm-103-fade-out-terrace) has materials of its own, which carry its fade line in their id: Fragments shares a material
 * by id across every model, so a line kept anywhere else could not tell one reference's materials from another's.
 */
export function contextMaterialId(
  tone: number,
  fade?: { from: { x: number; y: number }; to: { x: number; y: number } },
) {
  const hex = tone.toString(16);
  return fade
    ? `${CONTEXT_MATERIAL_PREFIX}fade[${fade.from.x},${fade.from.y},${fade.to.x},${fade.to.y}]-${hex}`
    : `${CONTEXT_MATERIAL_PREFIX}${hex}`;
}

/** The fade line a context material's custom id carries, or null for a material that does not fade. */
export function fadeOfMaterialId(id: unknown): FadeLine | null {
  if (typeof id !== "string") return null;
  const found = /^context-model-fade\[(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\]-/.exec(id);
  return found ? [Number(found[1]), Number(found[2]), Number(found[3]), Number(found[4])] : null;
}

/** The class each grey stands for, 1-based, so a style can number them after its own: 0 when `hex` is not one of them. */
export function contextToneIndex(hex: number): number {
  const tones = [GREY, ...Object.values(TONES)];
  const unique = [...new Set(tones)];
  const i = unique.indexOf(hex);
  return i < 0 ? 0 : i + 1;
}

/**
 * The GLSL expression for the colour factor of a shadowed fading context surface: the solid-context factor scaled
 * by the fragment's remaining fade (`elmsteadContextFade`, set by the fade patch in scene/style.ts). The surface's
 * transparency dilutes a shadow by its coverage, so darkening the shadowed colour in step with the fade keeps a
 * shadow on a faded model at about the solid weight while the model is visible, and lets it go with the model.
 */
export function fadingContextShadowGlsl(solidFactor: number): string {
  return `${solidFactor.toFixed(4)} * elmsteadContextFade`;
}
