/** Recognising the IFC's presentation colours on the viewer's materials, apart so it can be tested. */
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import type { BuildingModel } from "../../shared/schema/schema.js";

/** The colours of the model's wall coverings, as the viewer's materials carry them. */
let coverings: THREE.Color[] = [];

/**
 * Name the colours of the model's wall coverings. A covering's colour is free, so it is not in the
 * table of presentation colours; the model's JSON says which colours are coverings, and a material
 * of one of them is a covering. Set before the model's materials are patched.
 */
export function setCoveringColours(model: Pick<BuildingModel, "storeys"> | null): void {
  const hexes = new Set(
    (model?.storeys ?? []).flatMap((s) =>
      s.walls.flatMap((w) => (w.covering ? [w.covering.colour.toLowerCase()] : [])),
    ),
  );
  coverings = [...hexes].map((h) => new THREE.Color().setStyle(h, THREE.SRGBColorSpace));
}

/** Whether the model has any wall covering. */
export const hasCoverings = (): boolean => coverings.length > 0;

/** Which of the IFC's presentation colours (src/shared/ifc/styles.ts) a colour is, or a covering's, if any. */
export function styleOfColour(c: THREE.Color): keyof typeof STYLES | "covering" | undefined {
  // The model names its coverings' colours, so they come before the table's.
  if (coverings.some((k) => Math.hypot(k.r - c.r, k.g - c.g, k.b - c.b) < 0.02)) return "covering";
  let best: keyof typeof STYLES | undefined;
  let bestDist = 0.02; // the IFC colours survive the round trip to within about 1/255
  for (const [name, { rgb }] of Object.entries(STYLES) as [
    keyof typeof STYLES,
    (typeof STYLES)[keyof typeof STYLES],
  ][]) {
    const ifc = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    const d = Math.hypot(ifc.r - c.r, ifc.g - c.g, ifc.b - c.b);
    if (d < bestDist) [best, bestDist] = [name, d];
  }
  return best;
}
