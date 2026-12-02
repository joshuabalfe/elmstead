/**
 * The ground mesh: a thin, translucent slab at the building's ground level, wider than the building,
 * that says where the ground is. It is a viewer-only object: not in the IFC, never picked or
 * measured (picking reads the Fragments model, not the scene), and it does not enter the framing,
 * which reads the model's own extent. This module owns it and everything it adds to the scene.
 */
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import { GROUND_OPACITY, GROUND_THICKNESS, groundMeshBounds, type GroundBounds } from "../lib/ground-mesh.js";
import type { SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";

export interface Ground {
  /** Draw the mesh for the shown model when `on`, or take it away. */
  update(on: boolean): void;
  /** Free the mesh. */
  dispose(): void;
}

export function createGround(ctx: SceneContext): Ground {
  let mesh: THREE.Mesh | null = null;
  let bounds: GroundBounds | null = null;

  const remove = () => {
    if (!mesh) return;
    ctx.scene.remove(mesh);
    disposeTree(mesh);
    mesh = null;
    bounds = null;
  };

  window.__elmsteadGround = () =>
    mesh && bounds ? { ...bounds, opacity: (mesh.material as THREE.Material).opacity } : null;

  return {
    update(on) {
      remove();
      const model = ctx.modelJson();
      const b = on && model ? groundMeshBounds(model) : null;
      if (!b) return;
      const [r, g, bl] = STYLES.ground.rgb;
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(r, g, bl),
        transparent: true,
        opacity: GROUND_OPACITY,
        // It never hides what is behind it, and a see-through slab must not occlude the model drawn after it.
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      // Scene x is plan x, scene z is minus plan y (north is −z) and scene y is up, all in metres.
      const geometry = new THREE.BoxGeometry(
        (b.maxX - b.minX) / 1000,
        GROUND_THICKNESS / 1000,
        (b.maxY - b.minY) / 1000,
      );
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = "ground-level";
      mesh.position.set((b.minX + b.maxX) / 2 / 1000, (b.top + b.bottom) / 2 / 1000, -((b.minY + b.maxY) / 2) / 1000);
      bounds = b;
      ctx.scene.add(mesh);
    },
    dispose: remove,
  };
}
