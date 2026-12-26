/** Recognising the IFC's presentation colours on the viewer's materials, apart so it can be tested. */
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import type { BuildingModel, Wall } from "../../shared/schema/schema.js";

/** The tint a covering's fill is pushed from: its host wall's material, or the generic wall. */
export type CoveringBase = NonNullable<Wall["material"]> | "wall";

/** The colours of the model's wall coverings, as the viewer's materials carry them. */
let coverings: THREE.Color[] = [];
/** Each covering colour's base: its hosts' material when every wall carrying it names the same one. */
let coveringBases: { colour: THREE.Color; base: CoveringBase }[] = [];

/**
 * Name the colours of the model's wall coverings. A covering's colour is free, so it is not in the
 * table of presentation colours; the model's JSON says which colours are coverings, and a material
 * of one of them is a covering. Set before the model's materials are patched.
 */
export function setCoveringColours(model: Pick<BuildingModel, "storeys"> | null): void {
  const hosts = new Map<string, Set<CoveringBase>>();
  for (const s of model?.storeys ?? [])
    for (const w of s.walls)
      if (w.covering) {
        const hex = w.covering.colour.toLowerCase();
        if (!hosts.has(hex)) hosts.set(hex, new Set());
        hosts.get(hex)!.add(w.material ?? "wall");
      }
  coverings = [...hosts.keys()].map((h) => new THREE.Color().setStyle(h, THREE.SRGBColorSpace));
  // One material serves every covering of a colour, so its base can only follow the hosts when they
  // agree; hosts of different materials (or none) keep the generic wall tint.
  coveringBases = [...hosts.entries()].map(([hex, bases]) => ({
    colour: new THREE.Color().setStyle(hex, THREE.SRGBColorSpace),
    base: bases.size === 1 ? [...bases][0]! : "wall",
  }));
}

/** Whether the model has any wall covering. */
export const hasCoverings = (): boolean => coverings.length > 0;

/** The base a covering colour's fill is pushed from: its hosts' shared material, else the wall. */
export function coveringBaseKind(c: THREE.Color): CoveringBase {
  const hit = coveringBases.find((k) => Math.hypot(k.colour.r - c.r, k.colour.g - c.g, k.colour.b - c.b) < 0.02);
  return hit?.base ?? "wall";
}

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
