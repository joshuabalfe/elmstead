/**
 * Which scene objects are overlays: room, furnishing, constraint and measurement labels, the
 * dimension lines, constraint spans, measure markers and the hover label. A style's effect draws the
 * building only; the overlays are drawn over its result so they stay crisp (see post.ts).
 *
 * Mark the root of each overlay group that is a direct child of the scene. The renderer looks at the
 * scene's children, not its whole tree, so marking a deeper object does nothing.
 */
import type * as THREE from "three";

const KEY = "elmsteadOverlay";

/** Mark `object` as an overlay, so effects draw it after their pass, over the result. Returns it. */
export function markOverlay<T extends THREE.Object3D>(object: T): T {
  object.userData[KEY] = true;
  return object;
}

export const isOverlay = (object: THREE.Object3D): boolean => object.userData[KEY] === true;
