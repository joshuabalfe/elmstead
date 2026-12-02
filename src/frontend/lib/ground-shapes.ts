/**
 * The ground mesh's shapes, apart from the scene so their geometry can be tested without a browser:
 * three.js contours in metres, plan x east and plan y north.
 */
import type { MultiPolygon } from "polygon-clipping";
import * as THREE from "three";
import type { GroundBounds } from "./ground-mesh.js";

/** A ring of mm points as a three.js contour in metres, plan x east and plan y north. */
const contour = (ring: readonly [number, number][]) =>
  new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));

/**
 * The faint inside: where the building stands, each polygon an outline and its holes. The opaque
 * outside: the whole mesh with the footprints cut out, plus a courtyard's ground, which lies
 * outside the building though inside its outline.
 */
export function groundShapes(footprint: MultiPolygon, bounds: GroundBounds) {
  const inside = footprint.map(([outline, ...holes]) => {
    const shape = contour(outline!);
    shape.holes = holes.map(contour);
    return shape;
  });
  const whole = contour([
    [bounds.minX, bounds.minY],
    [bounds.maxX, bounds.minY],
    [bounds.maxX, bounds.maxY],
    [bounds.minX, bounds.maxY],
    [bounds.minX, bounds.minY],
  ]);
  whole.holes = footprint.map(([outline]) => contour(outline!));
  const courtyards = footprint.flatMap(([, ...holes]) => holes.map(contour));
  return { inside, outside: [whole, ...courtyards] };
}
