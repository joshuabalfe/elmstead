/**
 * The viewer's sun: an opt-in directional light on a fixed south-east → south → south-west arc, with
 * one shadow map, drawn only in the `ifc` style. The arc and its URL value are pure functions in
 * `lib/sun.ts`; this module owns the three.js light, the shadow camera and the per-tile flags.
 *
 * The scene is Y up with plan +y along −Z. OBC's `SimpleScene` already has one directional light and
 * one ambient light; the rig hides the directional while it is active and restores both exactly when
 * it goes off, so every other style keeps its picture.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { GROUND_MARGIN } from "../../shared/geometry/ground.js";
import { sunDirection, sunLighting } from "../lib/sun.js";
import type { StyleId } from "../lib/view-style.js";
import type { StyledRenderer } from "./post.js";
import { styleOfColour } from "./style-of.js";

/** The ambient's intensity while the sun is on; OBC's own (1.5) is restored when it goes off. */
const AMBIENT = 0.65;
/** The shadow map's edge, in texels. */
const SHADOW_MAP = 2048;
/** Toward the normal, small enough to avoid peter-panning on coplanar joints. */
const NORMAL_BIAS = 0.03;

/** What the sun rig reads of the viewer, spelled out so it can be tested with a fake. */
export interface SunHost {
  readonly scene: THREE.Scene;
  readonly renderer: StyledRenderer;
  readonly canvas: HTMLCanvasElement;
  /** The sun's position on the arc, or null when it is off. */
  sun(): number | null;
  /** The style in use; the sun is drawn only in `ifc`. */
  style(): StyleId;
  /** True north, counter-clockwise from plan +y, degrees; 0 when the model has none. */
  northAngle(): number;
  /** The model's full bounds in scene metres. */
  modelBox(): THREE.Box3;
}

/** What a test reads of the rig. */
export interface SunInfo {
  active: boolean;
  value: number | null;
  bounds: { radius: number; near: number; far: number } | null;
  casters: number;
  receivers: number;
  /** Look-alike overlays (labels, constraints, measurements) wrongly flagged as casters or receivers. */
  overlays: number;
  /** Shell tiles of glazing, which receive sunlight but do not cast. */
  glazing: number;
  /** Glazing tiles wrongly flagged as casters; 0 is right. */
  glazingCasters: number;
}

export interface SunRig {
  /** Re-read the setting, style and north angle: activate, move the light, or deactivate. */
  apply(): void;
  /** The model's full bounds: refit the target and the shadow camera. */
  fit(box: THREE.Box3): void;
  /** Hook this model's tiles as casters and receivers, and unhook the previous model. */
  attach(model: FragmentsModel | null): void;
  /** Give a material the section plane, for shadow clipping. */
  patchMaterial(material: THREE.Material): void;
  /** The shadow map needs one update on the next draw. */
  invalidate(): void;
  /** Re-apply after a lost WebGL context replaced the renderer. */
  reapply(): void;
  info(): SunInfo;
  dispose(): void;
}

export function createSunRig(host: SunHost): SunRig {
  const light = new THREE.DirectionalLight(0xffffff, 1.8);
  light.castShadow = true;
  light.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  light.shadow.normalBias = NORMAL_BIAS;
  light.shadow.camera.near = 0.1;
  light.shadow.camera.far = 1000;
  light.visible = false;
  host.scene.add(light);
  host.scene.add(light.target);

  const base = findBaseLights(host.scene, light);
  let active = false;
  let modelBox: THREE.Box3 | null = null;
  let attached: FragmentsModel | null = null;
  let onTile: ((event: { value: THREE.Mesh }) => void) | null = null;
  /** Materials this rig gave the section plane to, so it can take it back exactly. */
  const clipped = new Set<THREE.Material>();

  /** OBC's own lights, which the rig hides and restores. */
  function findBaseLights(
    scene: THREE.Scene,
    own: THREE.DirectionalLight,
  ): { directional: THREE.DirectionalLight | null; ambient: THREE.AmbientLight | null } {
    let directional: THREE.DirectionalLight | null = null;
    let ambient: THREE.AmbientLight | null = null;
    for (const child of scene.children) {
      if (child === own) continue;
      if (!directional && (child as THREE.DirectionalLight).isDirectionalLight)
        directional = child as THREE.DirectionalLight;
      else if (!ambient && (child as THREE.AmbientLight).isAmbientLight) ambient = child as THREE.AmbientLight;
    }
    return { directional, ambient };
  }

  /** The base lights' own state, read when the sun turns on. */
  const baseState = { directionalVisible: true, ambientColor: new THREE.Color(), ambientIntensity: 1 };

  /** The sphere the shadow camera must cover: the model's bounds plus the ground's 5 m margin. */
  function boundsSphere(box: THREE.Box3): THREE.Sphere {
    const margin = GROUND_MARGIN / 1000; // the JSON and the geometry are millimetres
    return new THREE.Box3(
      new THREE.Vector3(box.min.x - margin, box.min.y, box.min.z - margin),
      new THREE.Vector3(box.max.x + margin, box.max.y, box.max.z + margin),
    ).getBoundingSphere(new THREE.Sphere());
  }

  function configureShadows(): void {
    const renderer = host.renderer.three;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false; // the engine calls invalidate() when a change settles
    renderer.localClippingEnabled = true; // also lost when OBC replaces the renderer after a context loss
  }

  function activate(): void {
    if (!active) {
      active = true;
      if (base.directional) {
        baseState.directionalVisible = base.directional.visible;
        base.directional.visible = false;
      }
      if (base.ambient) {
        baseState.ambientColor.copy(base.ambient.color);
        baseState.ambientIntensity = base.ambient.intensity;
        base.ambient.intensity = AMBIENT;
      }
      if (attached) for (const [, mesh] of attached.tiles) clip(mesh.material);
    }
    configureShadows();
  }

  /** Give a shell material the renderer's section planes, so the shadow pass honours the cut. */
  function clip(material: THREE.Material | THREE.Material[]): void {
    for (const m of Array.isArray(material) ? material : [material]) {
      if (!(m instanceof THREE.MeshLambertMaterial)) continue;
      const planes = host.renderer.three.clippingPlanes;
      if (!planes || planes.length === 0) continue;
      if (m.clippingPlanes === planes && m.clipShadows) continue;
      m.clippingPlanes = planes;
      m.clipShadows = true;
      m.needsUpdate = true;
      clipped.add(m);
    }
  }

  function deactivate(): void {
    if (!active) return;
    active = false;
    light.visible = false;
    light.castShadow = false;
    if (base.directional) base.directional.visible = baseState.directionalVisible;
    if (base.ambient) {
      base.ambient.color.copy(baseState.ambientColor);
      base.ambient.intensity = baseState.ambientIntensity;
    }
    host.renderer.three.shadowMap.enabled = false;
    for (const material of clipped) {
      material.clippingPlanes = null;
      material.clipShadows = false;
      material.needsUpdate = true;
    }
    clipped.clear();
    light.shadow.map?.dispose();
    light.shadow.map = null;
  }

  function fitCamera(sphere: THREE.Sphere): void {
    const radius = Math.max(sphere.radius, 1);
    const distance = radius * 3;
    const camera = light.shadow.camera;
    camera.left = -radius;
    camera.right = radius;
    camera.top = radius;
    camera.bottom = -radius;
    camera.near = Math.max(0.1, distance - radius * 1.2);
    camera.far = distance + radius * 1.2;
    camera.updateProjectionMatrix(); // three would keep the old projection until the map is recreated
  }

  function positionLight(value: number): void {
    if (!modelBox) {
      light.visible = false;
      return;
    }
    const sphere = boundsSphere(modelBox);
    const direction = sunDirection(value, host.northAngle());
    const distance = Math.max(sphere.radius, 1) * 3;
    light.target.position.copy(sphere.center);
    light.target.updateMatrixWorld();
    light.position
      .copy(sphere.center)
      .addScaledVector(new THREE.Vector3(direction.x, direction.y, direction.z), distance);
    const lighting = sunLighting(value);
    light.color.setRGB(lighting.rgb[0], lighting.rgb[1], lighting.rgb[2], THREE.SRGBColorSpace);
    light.intensity = lighting.intensity;
    light.visible = true;
    light.castShadow = true;
  }

  function apply(): void {
    const value = host.sun();
    if (value === null || host.style() !== "ifc") {
      deactivate();
      return;
    }
    activate();
    if (modelBox) fitCamera(boundsSphere(modelBox));
    positionLight(value);
    invalidate();
  }

  function fit(box: THREE.Box3): void {
    modelBox = box.clone();
    if (!modelBox.isEmpty()) fitCamera(boundsSphere(modelBox));
    if (active) apply();
  }

  function mark(mesh: THREE.Mesh): void {
    const kind = shellKind(mesh);
    if (kind === undefined) return; // lines, outlines and effects are not shell geometry
    // Glazing lets sunlight through; the ground receives but has nothing to cast onto.
    const casts = kind !== "glazing" && kind !== "ground" && kind !== "terrain";
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    if (active) clip(mesh.material);
  }

  /** The style kind of a tile's shell material, or undefined when the tile has none. */
  function shellKind(mesh: THREE.Mesh): string | undefined {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const shell = materials.find((m): m is THREE.MeshLambertMaterial => m instanceof THREE.MeshLambertMaterial);
    return shell ? styleOfColour(shell.color) : undefined;
  }

  function attach(model: FragmentsModel | null): void {
    if (model === attached) return;
    if (attached && onTile) attached.tiles.onItemSet.remove(onTile);
    onTile = null;
    attached = model;
    if (!model) return;
    for (const [, mesh] of model.tiles) mark(mesh); // tiles made before the rig attached
    onTile = (event) => mark(event.value);
    model.tiles.onItemSet.add(onTile);
  }

  function invalidate(): void {
    if (!active) return;
    host.renderer.three.shadowMap.needsUpdate = true;
  }

  function reapply(): void {
    if (!active) return;
    light.shadow.map?.dispose();
    light.shadow.map = null;
    configureShadows();
    if (modelBox) fitCamera(boundsSphere(modelBox));
    apply();
    host.renderer.needsUpdate = true; // the new renderer has not drawn this scene yet
  }

  function info(): SunInfo {
    let casters = 0;
    let receivers = 0;
    let glazing = 0;
    let glazingCasters = 0;
    if (attached) {
      for (const [, mesh] of attached.tiles) {
        if (mesh.castShadow) casters++;
        if (mesh.receiveShadow) receivers++;
        if (shellKind(mesh) === "glazing") {
          glazing++;
          if (mesh.castShadow) glazingCasters++;
        }
      }
    }
    const inModel = new Set<THREE.Object3D>();
    attached?.object.traverse((o) => inModel.add(o));
    let overlays = 0;
    host.scene.traverse((o) => {
      if (inModel.has(o) || (o as THREE.Light).isLight) return; // our own light casts, deliberately
      if ((o as THREE.Mesh).castShadow || (o as THREE.Mesh).receiveShadow) overlays++;
    });
    const camera = light.shadow.camera;
    return {
      active,
      value: host.sun(),
      bounds: modelBox ? { radius: camera.right, near: camera.near, far: camera.far } : null,
      casters,
      receivers,
      overlays,
      glazing,
      glazingCasters,
    };
  }

  /** OBC replaces the renderer on `webglcontextrestored`; its replacement loses the clipping and shadow settings. */
  const onRestored = () => reapply();
  host.canvas.addEventListener("webglcontextrestored", onRestored);

  function dispose(): void {
    deactivate();
    attach(null);
    host.canvas.removeEventListener("webglcontextrestored", onRestored);
    host.scene.remove(light.target);
    host.scene.remove(light);
    light.dispose();
  }

  return {
    apply,
    fit,
    attach,
    patchMaterial: (material) => active && clip(material),
    invalidate,
    reapply,
    info,
    dispose,
  };
}
