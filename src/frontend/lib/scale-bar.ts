/** The sheet's scale bar: which round length to draw for what a pixel spans. */

/** The lengths a scale bar may take, in metres: the first that spans a comfortable stretch of the screen is drawn. */
const BAR_LENGTHS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
const BAR_MIN_PX = 70;
const BAR_MAX_PX = 170;

/** The scale bar for what a CSS pixel spans: its length in metres and in pixels, or null where it would be off the scale. */
export function scaleBar(metresPerPixel: number): { metres: number; px: number } | null {
  if (!(metresPerPixel > 0) || !Number.isFinite(metresPerPixel)) return null;
  for (const metres of BAR_LENGTHS) {
    const px = metres / metresPerPixel;
    if (px >= BAR_MIN_PX && px <= BAR_MAX_PX) return { metres, px };
  }
  return null;
}

/** A length as the bar labels it. */
export const lengthText = (metres: number): string => (metres < 1 ? `${Math.round(metres * 1000)} mm` : `${metres} m`);
