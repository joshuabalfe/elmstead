/**
 * Diff mode's parts: a copy of an element's own IFC mesh, clipped to the region a revision gained or
 * lost of it, in a status's colours. The element itself stays as it is, so the picture shows only what
 * changed. Fragments draws many items as one mesh and drops its CPU copy of the geometry, so the copy is
 * built from `getItemsGeometry`, as the outlines are.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import type { Region } from "../../shared/diff/parts.js";
import { convexPieces, insidePlanes } from "../lib/clip-pieces.js";
import { DIFF_COLOURS } from "../lib/diff.js";

/**
 * How a part is drawn. A lost part is a see-through ghost and sits behind a gained one where the two
 * coincide (a floor that moved from one storey's slab to another's), so they never z-fight; a gained
 * part sits in front of the element it is cut from.
 */
const LOOK: Record<
  "changed" | "removed",
  { opacity: number; transparent: boolean; depthWrite: boolean; offset: number }
> = {
  changed: { opacity: 1, transparent: false, depthWrite: true, offset: -2 },
  removed: { opacity: 0.6, transparent: true, depthWrite: false, offset: 2 },
};

/**
 * Draw `regions` of the items `ids` of `model` into a new group of `parent`, in a status's colours, and
 * return it with the number of clipped copies made. The group is the caller's to hide and dispose.
 */
export async function drawParts(
  model: FragmentsModel,
  ids: number[],
  regions: Region[],
  status: "changed" | "removed",
  parent: THREE.Object3D,
): Promise<{ group: THREE.Group; copies: number }> {
  const group = new THREE.Group();
  parent.add(group);
  parent.updateWorldMatrix(true, false);
  const pieces = regions.flatMap(convexPieces);
  const colours = DIFF_COLOURS[status];
  const look = LOOK[status];
  let copies = 0;
  for (const meshes of await model.getItemsGeometry(ids)) {
    for (const m of meshes) {
      if (!m.positions || !m.indices) continue;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(m.positions), 3));
      geometry.setIndex(new THREE.BufferAttribute(m.indices, 1));
      const edges = new THREE.EdgesGeometry(geometry, 30);
      for (const piece of pieces) {
        // Clipping planes are in world space, the region in the model's.
        const planes = insidePlanes(piece).map((p) =>
          new THREE.Plane(new THREE.Vector3(p.nx, 0, p.nz), p.c).applyMatrix4(parent.matrixWorld),
        );
        const mesh = new THREE.Mesh(
          geometry,
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(colours.fill),
            clippingPlanes: planes,
            side: THREE.DoubleSide,
            opacity: look.opacity,
            transparent: look.transparent,
            depthWrite: look.depthWrite,
            polygonOffset: true,
            polygonOffsetFactor: look.offset,
            polygonOffsetUnits: look.offset,
          }),
        );
        mesh.applyMatrix4(m.transform);
        // The ink passes draw the scene again with an override material that ignores this mesh's clipping
        // planes, so an unclipped copy would z-fight the element it sits on. The element has the line-work.
        mesh.userData.noInk = true;
        const outline = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: colours.accent, clippingPlanes: planes }),
        );
        outline.applyMatrix4(m.transform);
        group.add(mesh, outline);
        copies++;
      }
    }
  }
  return { group, copies };
}
