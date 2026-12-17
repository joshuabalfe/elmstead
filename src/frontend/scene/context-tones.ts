/**
 * The pale greys context items are drawn in, by kind of IFC element (see scene/context-models.ts). A style that draws lines
 * where the kind of surface changes (the drawing styles) reads each grey back as its own class, so a window, a roof and a wall
 * are told apart by an outline and not only by their lightness.
 */
export const GREY = 0xd6d7d9;
export const TONES: Record<string, number> = {
  IFCROOF: 0xc7c9cc,
  IFCCHIMNEY: 0xccced0,
  IFCSLAB: 0xd0d1d4,
  IFCWINDOW: 0xbfc2c7,
  IFCDOOR: 0xc3c5c9,
  IFCRAILING: 0xcacccf,
  IFCSTAIR: 0xd2d4d6,
  IFCSTAIRFLIGHT: 0xd2d4d6,
  IFCCOVERING: 0xd8dadc,
};

/** The class each grey stands for, 1-based, so a style can number them after its own: 0 when `hex` is not one of them. */
export function contextToneIndex(hex: number): number {
  const tones = [GREY, ...Object.values(TONES)];
  const unique = [...new Set(tones)];
  const i = unique.indexOf(hex);
  return i < 0 ? 0 : i + 1;
}
