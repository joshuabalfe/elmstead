/**
 * Haloed text drawn onto small canvas textures, at the plan's text scale: the viewer's room,
 * constraint, measurement and hover labels and the plan overlays' dimension figures.
 */
import * as THREE from "three";
import { C, FONT } from "../../shared/render/style.js";

/** Texture px per plan-SVG px: the SVG is 1 px = 10 mm, so this is 2.5 mm per texel. */
export const LABEL_RESOLUTION = 4;

export interface BillboardLine {
  text: string;
  size: number;
  bold?: boolean;
  /** Baseline offset from the label's anchor, in plan-SVG px (y down). */
  dy: number;
}

/**
 * A label's haloed canvas. `width` and `height` are in plan-SVG px. The lines' baselines sit at
 * their `dy` from the anchor, and the texture's centre sits `centreDy` below the anchor (SVG y
 * down), so a plane centred there puts each baseline exactly at its `dy`.
 */
export function labelTexture(
  lines: BillboardLine[],
  fill: string,
  halo = 3,
  maxTexels?: number,
  descender = 4,
  bleed = false,
): { map: THREE.CanvasTexture; width: number; height: number; centreDy: number } {
  const canvas = document.createElement("canvas");
  // Software canvas: glyph rasterisation on a GPU-backed 2D canvas can vary by a bit or two between
  // page loads, which changes street-name edge pixels in tests that compare two renders exactly.
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const font = (l: BillboardLine) => `${l.bold ? "bold " : ""}${l.size}px "${FONT}", sans-serif`;
  const width = Math.max(...lines.map((l) => ((ctx.font = font(l)), ctx.measureText(l.text).width))) + 2 * halo;
  // Lay the baselines out around the centre, so the texture centres on its anchor.
  const top = Math.min(...lines.map((l) => l.dy - l.size));
  const bottom = Math.max(...lines.map((l) => l.dy + descender));
  const height = bottom - top;
  // Large text (a street name at road scale) lowers its texel density so the canvas stays within a budget.
  const resolution =
    maxTexels === undefined
      ? LABEL_RESOLUTION
      : Math.min(LABEL_RESOLUTION, Math.max(0.25, Math.sqrt(maxTexels / (width * (height + 2 * halo)))));
  canvas.width = Math.ceil(width * resolution);
  canvas.height = Math.ceil((height + 2 * halo) * resolution);
  ctx.scale(resolution, resolution);
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const l of lines) {
    ctx.font = font(l);
    if (halo > 0) {
      // A canvas ignores a zero line width, so an unhaloed label skips the stroke instead.
      ctx.lineWidth = halo;
      ctx.strokeStyle = C.paper;
      ctx.strokeText(l.text, width / 2, halo - top + l.dy);
    }
    ctx.fillStyle = fill;
    ctx.fillText(l.text, width / 2, halo - top + l.dy);
  }
  // Give fully transparent texels the fill colour's RGB, keeping alpha 0: mipmaps and linear filtering
  // then average the text with its own colour instead of black, so it keeps its colour at any camera angle.
  if (bleed && /^#[0-9a-fA-F]{6}$/.test(fill)) {
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(fill.slice(i, i + 2), 16));
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < image.data.length; i += 4)
      if (image.data[i + 3] === 0) {
        image.data[i] = r!;
        image.data[i + 1] = g!;
        image.data[i + 2] = b!;
      }
    ctx.putImageData(image, 0, 0);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, width, height: height + 2 * halo, centreDy: (top + bottom) / 2 };
}
