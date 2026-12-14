/**
 * The ground line: a heavy ruled line round the building where it meets the ground, as an architect's
 * section or elevation draws one. It is a flat ribbon lying on the ground along the edges of the hole the
 * ground has for the building, in the pen's ink, and as wide on the screen whatever the zoom, so the
 * viewer widens it as the camera moves away. It is part of the scene, so the building hides the part of
 * it behind the walls, and the measured style's own edge lines draw round it like any other surface.
 */
import * as THREE from "three";

/** A plan point in mm (plan x east, y north) and the unit normal of the ring there, in plan. */
interface RingPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

/** How far above the ground the ribbon lies, in scene metres, so it is not lost in the ground's own surface. */
const LIFT = 0.004;

export interface GroundLine {
  readonly object: THREE.Mesh;
  /** The rings to follow, closed (first point repeated) rings in plan mm, at height `y` in scene metres. */
  setRings(rings: readonly (readonly { x: number; y: number }[])[], y: number): void;
  /** Half the ribbon's width in scene metres, on each side of the ring. */
  setHalfWidth(metres: number): void;
  dispose(): void;
}

/** A ring's points with their mitred normals, the ring's closing point dropped. */
function withNormals(ring: readonly { x: number; y: number }[]): RingPoint[] {
  const pts = ring.slice(0, -1);
  const n = pts.length;
  const out: RingPoint[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i + n - 1) % n]!;
    const here = pts[i]!;
    const next = pts[(i + 1) % n]!;
    const normalOf = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: -dy / len, y: dx / len };
    };
    const a = normalOf(prev, here);
    const b = normalOf(here, next);
    let mx = a.x + b.x;
    let my = a.y + b.y;
    const len = Math.hypot(mx, my);
    if (len < 1e-6) {
      mx = a.x;
      my = a.y;
    } else {
      // A mitre: the normal's length grows as the corner sharpens, so the ribbon keeps its width round it.
      const k = 2 / (len * len);
      mx *= k;
      my *= k;
    }
    // Capped, so a very sharp corner does not shoot a spike across the site.
    const scale = Math.hypot(mx, my);
    if (scale > 2) {
      mx = (mx / scale) * 2;
      my = (my / scale) * 2;
    }
    out.push({ x: here.x, y: here.y, nx: mx, ny: my });
  }
  return out;
}

export function createGroundLine(colour: number): GroundLine {
  const material = new THREE.MeshBasicMaterial({
    color: colour,
    side: THREE.DoubleSide,
    // Ahead of the ground's surface it lies on, and of the slab top inside the footprint.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const object = new THREE.Mesh(new THREE.BufferGeometry(), material);
  object.name = "ground-line";
  object.frustumCulled = false;
  object.castShadow = false;
  object.receiveShadow = false;
  object.visible = false;
  let rings: RingPoint[][] = [];
  let y = 0;
  let half = 0;
  let built = -1;

  const build = () => {
    const count = rings.reduce((sum, r) => sum + r.length, 0);
    const position = new Float32Array(count * 2 * 3);
    let k = 0;
    for (const ring of rings)
      for (const p of ring) {
        for (const side of [1, -1]) {
          position[k++] = p.x / 1000 + p.nx * half * side;
          position[k++] = y + LIFT;
          position[k++] = -(p.y / 1000 + p.ny * half * side); // plan y is scene -z; the normal is in plan
        }
      }
    object.geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    built = half;
  };
  const index = () => {
    const out: number[] = [];
    let base = 0;
    for (const ring of rings) {
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const a = base + i * 2;
        const b = base + ((i + 1) % n) * 2;
        out.push(a, a + 1, b, a + 1, b + 1, b);
      }
      base += n * 2;
    }
    object.geometry.setIndex(out);
  };

  return {
    object,
    setRings(next, height) {
      rings = next.filter((r) => r.length >= 4).map(withNormals);
      y = height;
      index();
      build();
      object.geometry.computeBoundingSphere();
      object.visible = rings.length > 0 ? object.visible : false;
    },
    setHalfWidth(metres) {
      half = metres;
      // Rebuilt only when the width has moved a few percent: the ribbon follows the zoom, not every frame.
      if (rings.length && (built < 0 || Math.abs(metres - built) > built * 0.03)) build();
    },
    dispose() {
      object.geometry.dispose();
      material.dispose();
    },
  };
}
