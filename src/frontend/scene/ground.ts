/**
 * The ground mesh: a thin slab at the building's ground level, wider than the building, that says
 * where the ground is. Outside the building's footprint it is fairly opaque, like ground; inside
 * it is faint, so that what lies below the ground (a basement) still shows through. It is a
 * viewer-only object: not in the IFC, never picked or measured (picking reads the Fragments model,
 * not the scene), and it does not enter the framing, which reads the model's own extent. This
 * module owns it and everything it adds to the scene.
 */
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import {
  GROUND_INNER_OPACITY,
  GROUND_OPACITY,
  GROUND_THICKNESS,
  groundFootprint,
  groundMeshBounds,
  type GroundBounds,
} from "../lib/ground-mesh.js";
import { groundShapes } from "../lib/ground-shapes.js";
import type { SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";

export interface Ground {
  /** Draw the mesh for the shown model when `on`, or take it away. */
  update(on: boolean): void;
  /** Free the mesh. */
  dispose(): void;
}

/** One slab of the mesh: the shapes extruded to the mesh's thickness, then laid flat at the right height. */
function slab(shapes: THREE.Shape[], opacity: number, bottom: number, name: string): THREE.Mesh {
  const [r, g, b] = STYLES.ground.rgb;
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(r, g, b),
    transparent: true,
    opacity,
    // It never hides what is behind it, and a see-through slab must not occlude the model drawn after it.
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth: GROUND_THICKNESS / 1000, bevelEnabled: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  // The shapes are in plan x and y, extruded along z. Turning them about x puts plan x on scene x,
  // plan y on scene −z (north is −z) and the extrusion on scene y, which is up.
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = bottom / 1000;
  return mesh;
}

export function createGround(ctx: SceneContext): Ground {
  let group: THREE.Group | null = null;
  let bounds: GroundBounds | null = null;
  let polygons = 0;

  const remove = () => {
    if (!group) return;
    ctx.scene.remove(group);
    disposeTree(group);
    group = null;
    bounds = null;
    polygons = 0;
  };

  window.__elmsteadGround = () =>
    group && bounds
      ? { ...bounds, opacity: GROUND_OPACITY, innerOpacity: GROUND_INNER_OPACITY, footprints: polygons }
      : null;

  return {
    update(on) {
      remove();
      const model = ctx.modelJson();
      const b = on && model ? groundMeshBounds(model) : null;
      if (!b || !model) return;
      const footprint = groundFootprint(model);
      const { inside, outside } = groundShapes(footprint, b);
      group = new THREE.Group();
      group.name = "ground-level";
      group.add(slab(outside, GROUND_OPACITY, b.bottom, "ground-level-outside"));
      if (inside.length) group.add(slab(inside, GROUND_INNER_OPACITY, b.bottom, "ground-level-inside"));
      bounds = b;
      polygons = footprint.length;
      ctx.scene.add(group);
    },
    dispose: remove,
  };
}
