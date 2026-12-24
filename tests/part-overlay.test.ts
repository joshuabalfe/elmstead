/**
 * drawParts: the clipped copies that draw an element's gained and lost parts. The ink styles draw the scene
 * again with an override material that ignores a mesh's own clipping planes, so every copy must carry
 * `noInk` or it z-fights the element it sits on and speckles the picture.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { drawParts } from "../src/frontend/scene/part-overlay.js";
import type { Region } from "../src/shared/diff/parts.js";

/** A model whose one item is a unit quad in the XZ plane, 2 m a side. */
const stub = (): FragmentsModel =>
  ({
    getItemsGeometry: async () => [
      [
        {
          positions: new Float32Array([0, 0, 0, 2, 0, 0, 2, 0, -2, 0, 0, -2]),
          indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
          transform: new THREE.Matrix4(),
        },
      ],
    ],
  }) as unknown as FragmentsModel;

const square: Region = [
  [
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
    { x: 0, y: 1000 },
  ] as Region[number],
];

describe("drawParts", () => {
  it("marks every copy so the ink passes skip it, and clips each piece with three planes", async () => {
    const parent = new THREE.Group();
    const { group, copies } = await drawParts(stub(), [1], [square], "changed", parent);
    expect(copies).toBe(2); // a square is two triangles
    expect(group.parent).toBe(parent);
    const meshes = group.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh);
    expect(meshes).toHaveLength(2);
    for (const m of meshes) {
      expect(m.userData.noInk).toBe(true);
      expect((m.material as THREE.Material).clippingPlanes).toHaveLength(3);
    }
    for (const l of group.children.filter((c) => (c as THREE.Line).isLine))
      expect(((l as THREE.LineSegments).material as THREE.Material).clippingPlanes).toHaveLength(3);
  });

  it("draws a lost part see-through and a gained part solid", async () => {
    const solid = (await drawParts(stub(), [1], [square], "changed", new THREE.Group())).group
      .children[0] as THREE.Mesh;
    const ghost = (await drawParts(stub(), [1], [square], "removed", new THREE.Group())).group
      .children[0] as THREE.Mesh;
    expect((solid.material as THREE.Material).transparent).toBe(false);
    expect((ghost.material as THREE.Material).transparent).toBe(true);
  });
});
