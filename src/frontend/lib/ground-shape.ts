/**
 * The ground's shape as the sun's shadow needs it. The direct styles' decal is a mesh over the
 * ground, holes included; the effect styles' screen-space shadow samples a coverage mask, because
 * a hole over a sunken area has no depth to test against. Both come from `groundSurface`, the same
 * derivation the IFC and the drawn ground use.
 */
import * as THREE from "three";
import type { GroundSurface } from "../../shared/geometry/ground.js";

/** A ground coverage grid over the ground's plan bounds: 255 where there is ground, 0 otherwise. */
export interface GroundMask {
  /** `width * height` bytes, row 0 at `minY`, column 0 at `minX`. */
  data: Uint8Array;
  width: number;
  height: number;
  /** The plan bounds the grid covers, in millimetres. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * The ground as world-space triangles for the shadow decal: plan millimetres become scene metres
 * (`x / 1000`), plan +y becomes −z, and every vertex faces up so the shadow map's normal bias
 * offsets the decal like the old unit plane did. Each polygon's first ring is its outline and the
 * rest are holes.
 */
export function groundDecalGeometry(surface: GroundSurface): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  for (const polygon of surface.polygons) {
    const rings = polygon.map((ring) => ring.map(([x, y]) => new THREE.Vector2(x / 1000, -y / 1000)));
    const [outline, ...holes] = rings;
    if (!outline) continue;
    // Triangulation drops each ring's closing duplicate in place, so collect the vertices it
    // indexed after the call, not before.
    const faces = THREE.ShapeUtils.triangulateShape(outline, holes);
    const points = [...outline, ...holes.flat()];
    for (const face of faces) {
      // The plan's counter-clockwise triangles turn clockwise once plan +y becomes −z; reverse
      // them so the decal faces up, as its `(0, 1, 0)` normals say.
      for (const index of [...face].reverse()) {
        const point = points[index];
        if (!point) continue;
        positions.push(point.x, 0, point.y);
        normals.push(0, 1, 0);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** A covered byte. An `UnsignedByte` texture normalizes it back to 1.0 when sampled. */
const COVERED = 255;

/** How far the viewer's horizon field reaches past the ground surface and the eye, in plan millimetres. */
export const HORIZON_REACH_MM = 5_000_000;

/**
 * How much further the field reaches for every metre the eye stands above the ground. A flat plane
 * meets the sky at the horizon, which is at infinity: a finite edge shows when the eye is high
 * enough for the edge's angle below the horizon to be more than a pixel, so the reach grows with the
 * height (1,000 × 20 m = 20 km puts the edge about 0.06° below the horizon, under a tenth of a
 * degree).
 */
export const HORIZON_REACH_PER_HEIGHT = 1000;

/** The far plane both cameras start with, in scene metres: the orthographic keeps it, and the perspective's follows the field the style builds. */
export const HORIZON_FAR_M = 20_000;

/**
 * The viewer-only ground beyond the IFC's slab: a flat ring from the surface's outer rectangle out
 * to `reach` past it *and* past the eye, at the same level, so the ground runs to the horizon in
 * every direction instead of ending at the slab or beside the viewer. Plan millimetres become scene
 * metres and plan +y becomes −z, as in `groundDecalGeometry`, and every vertex faces up. The inner
 * edge is the slab's exact outer edge, so the two meet with no gap and no overlap; the surface's
 * holes are all inside that rectangle, so the ring has none.
 *
 * `eyeMm` is the camera's plan position: the outer edge is expanded to hold it too, so the viewer
 * stands inside the field wherever the view goes. Without it the field is centred on the slab.
 */
export function groundHorizonGeometry(
  surface: GroundSurface,
  reachMm = HORIZON_REACH_MM,
  eyeMm?: { x: number; y: number },
): THREE.BufferGeometry {
  const { minX, minY, maxX, maxY } = surface;
  const eye = eyeMm ?? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
  const [outMinX, outMinY, outMaxX, outMaxY] = [
    Math.min(minX, eye.x) - reachMm,
    Math.min(minY, eye.y) - reachMm,
    Math.max(maxX, eye.x) + reachMm,
    Math.max(maxY, eye.y) + reachMm,
  ];
  // Four rectangles tiling the ring: the north and south ones span the full outer width (their
  // corners fill what the side strips would leave open), and the west and east ones the inner
  // height. Each is in plan counter-clockwise order, which faces up once +y becomes −z.
  const strips: [number, number][][] = [
    [
      [outMinX, maxY],
      [outMaxX, maxY],
      [outMaxX, outMaxY],
      [outMinX, outMaxY],
    ],
    [
      [outMinX, outMinY],
      [outMaxX, outMinY],
      [outMaxX, minY],
      [outMinX, minY],
    ],
    [
      [outMinX, minY],
      [minX, minY],
      [minX, maxY],
      [outMinX, maxY],
    ],
    [
      [maxX, minY],
      [outMaxX, minY],
      [outMaxX, maxY],
      [maxX, maxY],
    ],
  ];
  const positions: number[] = [];
  const normals: number[] = [];
  for (const [a, b, c, d] of strips) {
    for (const [p, q, r] of [
      [a!, b!, c!],
      [a!, c!, d!],
    ]) {
      for (const [x, y] of [p!, q!, r!]) {
        // `0 - y / 1000` rather than `-y / 1000`, so y = 0 gives +0, not −0.
        positions.push(x / 1000, 0, 0 - y / 1000);
        normals.push(0, 1, 0);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/**
 * The same triangles wound the other way and facing down, so a front-side material draws them from
 * below: the horizon field is a flat surface, and seen from underneath it is still the ground, not
 * a hole. The downward normals shade that underside as the IFC slab's own underside is shaded, so
 * the join does not show from below either.
 */
export function reversedWindings(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const reversed = geometry.clone();
  const position = reversed.getAttribute("position");
  const normal = reversed.getAttribute("normal");
  for (let i = 0; i < position.count; i += 3) {
    for (let component = 0; component < position.itemSize; component++) {
      const second = position.getComponent(i + 1, component);
      position.setComponent(i + 1, component, position.getComponent(i + 2, component));
      position.setComponent(i + 2, component, second);
    }
  }
  position.needsUpdate = true;
  if (normal) {
    for (let i = 0; i < normal.count; i++)
      for (let component = 0; component < normal.itemSize; component++) {
        const value = normal.getComponent(i, component);
        normal.setComponent(i, component, value === 0 ? 0 : -value); // no −0, so the sign stays exact
      }
    normal.needsUpdate = true;
  }
  return reversed;
}

/**
 * Rasterize the ground's polygons into a square coverage grid over their plan bounds, using the
 * even-odd rule so holes stay empty. Row 0 is `minY`; a point outside the bounds is not covered by
 * the shader's own bounds test rather than by this grid.
 */
export function groundCoverageMask(surface: GroundSurface, size = 512): GroundMask {
  const { minX, minY, maxX, maxY } = surface;
  const width = Math.max(1, Math.floor(size));
  const height = width;
  const dx = (maxX - minX) / width;
  const dy = (maxY - minY) / height;
  const data = new Uint8Array(width * height);
  const crossings: number[] = [];
  for (let row = 0; row < height; row++) {
    const y = minY + (row + 0.5) * dy;
    crossings.length = 0;
    for (const polygon of surface.polygons) {
      for (const ring of polygon) {
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i];
          const b = ring[(i + 1) % ring.length];
          if (!a || !b) continue;
          if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
            crossings.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
          }
        }
      }
    }
    crossings.sort((p, q) => p - q);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const from = Math.max(0, Math.ceil((crossings[i]! - minX) / dx - 0.5));
      const to = Math.min(width - 1, Math.floor((crossings[i + 1]! - minX) / dx - 0.5));
      for (let column = from; column <= to; column++) data[row * width + column] = COVERED;
    }
  }
  return { data, width, height, minX, minY, maxX, maxY };
}

/** The coverage mask's texel size in plan millimetres, so a cut edge stays sharp on a large site. */
export const GROUND_MASK_TEXEL_MM = 75;

/**
 * The coverage mask's side, in texels: at least 512, and finer as the ground grows so its texels
 * stay about `texelMm` across. The caller caps it by the device's largest texture.
 */
export function groundMaskSize(surface: GroundSurface, texelMm = GROUND_MASK_TEXEL_MM): number {
  const span = Math.max(surface.maxX - surface.minX, surface.maxY - surface.minY);
  return Math.max(512, Math.ceil(span / Math.max(1, texelMm)));
}

/** A texture for the mask, nearest-sampled so a hole's edge stays where it was rasterized. */
export function groundMaskTexture(mask: GroundMask): THREE.DataTexture {
  const texture = new THREE.DataTexture(mask.data, mask.width, mask.height, THREE.RedFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}
