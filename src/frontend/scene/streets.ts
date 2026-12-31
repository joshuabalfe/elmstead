/**
 * Street names lying flat on the road in the 3D scene. The placement and sizing come from the shared
 * street module, so the plan and the viewer agree; the text is a flat unlit texture plane at the
 * model's ground level, depth-tested so buildings hide it, and visible in every style and snapshot
 * unless `?streets=0`.
 */
import * as THREE from "three";
import { groundPlaneY } from "../lib/ground-plane.js";
import { onUnlessOff } from "../lib/switches.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { C, PX_PER_MM } from "../../shared/render/style.js";
import { street3dLabel, type StreetLabel } from "../../shared/render/street.js";
import type { SceneContext } from "./context.js";
import { disposeTree } from "./dispose.js";
import { STREET_LIFT } from "./lifts.js";
import { M_PER_PX } from "./overlay.js";
import { labelTexture } from "./text.js";

export interface Streets {
  /** Rebuild the street-name group for a model (or clear it for null). */
  build(model: BuildingModel | null): void;
  clear(): void;
  dispose(): void;
}

interface StreetRow {
  id: string;
  name: string;
  position: { x: number; y: number; z: number };
  angle: number;
  height: number;
  drawn: boolean;
  depthTest: boolean;
}

export function createStreets(ctx: SceneContext): Streets {
  const root = new THREE.Group();
  root.visible = onUnlessOff(ctx.params, "streets");
  ctx.scene.add(root);
  let rows: StreetRow[] = [];

  const isDrawn = (object: THREE.Object3D) => {
    for (let n: THREE.Object3D | null = object; n; n = n.parent) if (!n.visible) return false;
    return true;
  };

  function clear() {
    disposeTree(root);
    root.clear();
    rows = [];
  }

  function build(model: BuildingModel | null) {
    clear();
    if (!model?.streets?.length) return;
    const turn = ctx.params.get("orient") === "project" ? 0 : (model.site.northAngle ?? 0);
    const groundY = groundPlaneY(model) + STREET_LIFT / 1000;
    for (const street of model.streets) {
      const label: StreetLabel = street3dLabel(street, turn);
      const sizePx = label.height * PX_PER_MM;
      const { map, width, height } = labelTexture(
        [{ text: street.name, size: sizePx, dy: 0, bold: true }],
        C.street,
        0,
        800_000,
        sizePx * 0.3,
        true,
      );
      // No mipmaps: at any angle and distance the glyph cores keep the one fill colour instead of
      // averaging with their alpha into a lighter, angle-dependent grey (the canvas RGB is bled to
      // the fill colour, so linear filtering does not darken the edges either).
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width * M_PER_PX, height * M_PER_PX),
        // Transparent text, depth-writing only on its glyphs (alphaTest): the Drawing styles'
        // ground-shadow pass then sees the plane 30 mm above the ground on the glyphs and leaves the
        // colour alone, while transparent parts of the quad do not write depth or colour.
        new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5 }),
      );
      mesh.rotation.x = -Math.PI / 2;
      // The drawing-style G-buffers leave the transparent text out, so it gets no wash fill or ink box;
      // the colour pass and its depth test still draw it on the road.
      mesh.userData.noInk = true;
      const holder = new THREE.Group();
      holder.position.set(label.at.x / 1000, groundY, -label.at.y / 1000);
      holder.rotation.y = label.angle;
      holder.add(mesh);
      root.add(holder);
      rows.push({
        id: street.id,
        name: street.name,
        position: { x: holder.position.x, y: holder.position.y, z: holder.position.z },
        angle: label.angle,
        height: label.height,
        drawn: isDrawn(holder),
        depthTest: mesh.material.depthTest,
      });
    }
  }

  window.__elmsteadStreets = () => rows.map((row) => ({ ...row }));

  return {
    build,
    clear,
    dispose() {
      clear();
      ctx.scene.remove(root);
      delete window.__elmsteadStreets;
    },
  };
}
