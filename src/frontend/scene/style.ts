/**
 * The viewer's presentation, switchable at runtime among the styles in lib/view-style.ts: plan
 * colouring's shader patches on the IFC's materials, the stair tread banding and edge outlines, the
 * background and grid of the current style, and the screen-space effect of the styles that have one
 * (scene/effects/). Snapshot mode keeps the IFC's own colours unless `?style=` says otherwise.
 *
 * A material's patch is a function of the style and of the IFC colour it carries, so a style switch
 * walks every material Fragments has made and changes only those whose patch differs. Materials
 * Fragments makes later reach `patchMaterial` through the viewer's material hook.
 */
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import { C } from "../../shared/render/style.js";
import { GROUND_MARGIN, buildingPlanExtent, groundMargin, groundSurface } from "../../shared/geometry/ground.js";
import { groundHorizonGeometry, HORIZON_REACH_MM } from "../lib/ground-shape.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import { groundPlaneY } from "../lib/ground-plane.js";
import { drawsGround, isPostProcessed, type StyleId } from "../lib/view-style.js";
import { FADE } from "./context.js";
import { createEffect } from "./effects/index.js";
import { FRAGMENTS_BIAS, setDepthBias, TERRAIN_BIAS } from "./grid-depth.js";
import type { MaterialKind, StyleEffect } from "./effects/types.js";
import { stairBandRiser } from "./stair-bands.js";
import { styleOfColour } from "./style-of.js";

/**
 * What the style reads of the viewer's scene context (scene/context.ts), spelled out so the style can
 * be tested with a small fake and does not depend on the whole context.
 */
export interface StyleHost {
  readonly scene: THREE.Scene;
  /** Fragments' materials, by the viewer's material hook and by `apply()`. */
  readonly fragments: {
    readonly core: {
      readonly models: { readonly materials: { readonly list: { values(): Iterable<THREE.Material> } } };
    };
  };
  readonly renderer: {
    /** Hands the effect over: the renderer draws through it and disposes the previous one. */
    setEffect(effect: StyleEffect | null): void;
    readonly three: { readonly properties: { remove(material: THREE.Material): void } };
  };
  setPlanVisible(on: boolean): void;
  /** The view toggles the presentation follows: whether the ground is shown, and Transparency. */
  viewState(): { ground: boolean; xray: boolean };
  /** The model whose materials the style draws; null while none is shown. */
  currentModel(): FragmentsModel | null;
}

export interface StairMesh {
  mesh: THREE.Mesh;
  edges: THREE.LineSegments;
}

export interface Style {
  /** The style in use. */
  current(): StyleId;
  /**
   * Switch to another style: its materials, background, grid, plan layers and effect. Nothing is
   * reloaded and no state outside the presentation changes. A no-op for the style already in use.
   */
  setStyle(id: StyleId): void;
  /**
   * Set what the style takes from the model JSON: the one riser all stairs band on, the ground's soft
   * edge, and the ground level the grid lies at.
   */
  setModel(model: BuildingModel | null): void;
  /** The height of the ground's top face in scene metres: where every style's grid lies. */
  groundY(): number;
  /**
   * The height (scene metres) of the grid the current style draws, or null when it draws none
   * (`sketch`). The `ifc` and `plan` styles' grid mesh and the blueprint's drafting grid are all at
   * `groundY()`; this reads each one's own height, which tests compare with the ground level.
   */
  gridY(): number | null;
  /** Re-apply the presentation to every material, the background, the grid and the plan layers. */
  apply(): void;
  /** Adopt the model now in the scene's terrain material and show the field, part-way through a load. */
  refreshHorizon(): void;
  /** The presentation of one material in the current style, by the IFC colour it carries. */
  patchMaterial(m: THREE.MeshLambertMaterial): void;
  /**
   * The viewer-only horizon ground's inner plan bounds (mm, the IFC slab's outer edge) and whether
   * it is drawn now; null without a model. The field reaches `HORIZON_REACH_MM` past them.
   */
  horizon(): { minX: number; maxX: number; minY: number; maxY: number; visible: boolean } | null;
  /** Add an edge outline to each stair mesh, into `meshes` so it is disposed with the model. */
  addStairEdges(model: FragmentsModel, meshes: StairMesh[]): void;
  /** Re-patch the stair materials and show the loaded model's stair edges. */
  applyStairPresentation(meshes: readonly StairMesh[]): void;
}

/** One shader patch: the program key three.js caches by, and the `onBeforeCompile` that builds that program. */
interface ShaderPatch {
  key: string;
  compile: THREE.Material["onBeforeCompile"];
  /** Material settings the patch needs, applied with it. */
  prepare?(m: THREE.MeshLambertMaterial): void;
}

export function createStyle(ctx: StyleHost, grid: THREE.Object3D, initial: StyleId): Style {
  let current: StyleId = initial;
  /** The ground's top face in scene metres, from the model JSON; the grid lies here in every style that has one. */
  let groundY = 0;
  /** The effect of the current style, which the renderer owns and disposes; null for `plan` and `ifc`. */
  let effect: StyleEffect | null = null;

  /** Which of the IFC's presentation colours (src/shared/ifc/styles.ts) a material carries, if any. */
  const styleOf = (material: THREE.MeshLambertMaterial): keyof typeof STYLES | undefined =>
    styleOfColour(material.color);

  const wallTop = new THREE.Color(C.wall); // linear, as the shader works in linear

  /**
   * Patch a material for plan style. `mode` 1 paints upward faces in the plan's wall colour; `mode` 2
   * keeps only downward faces, so a slab contributes its underside — the ceiling of the storey below —
   * and nothing else: no grey top over the room fills, and no grey edges floating on the facade.
   * `mode` 3 paints every face in the wall colour, unlit: a sill, all charcoal like the wall's tops.
   */
  const topsPatch = (mode: 1 | 2 | 3): ShaderPatch => ({
    key: `elmstead-plan-top-${mode}`,
    compile: (shader) => {
      shader.uniforms.planTopColour = { value: wallTop };
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform vec3 planTopColour;\nvoid main() {")
        // `normal` is view-space; `normal * mat3(viewMatrix)` is the world-space normal (the view
        // matrix is orthonormal). It is only defined by the time the opaque fragment runs.
        .replace(
          "#include <opaque_fragment>",
          `float planTopNy = (normal * mat3(viewMatrix)).y;
        ${mode === 3 ? "outgoingLight = planTopColour;" : mode === 1 ? "if (planTopNy > 0.7) { outgoingLight = planTopColour; }" : "if (planTopNy > 0.7) discard;"}
        #include <opaque_fragment>`,
        );
    },
  });
  /**
   * The plan-style patch for each kind that has one. This table is the whole list: `patchFor` looks
   * a kind up in it rather than repeating the names, so adding an entry cannot leave it unpatched.
   */
  const PLAN_TOPS: Partial<Record<MaterialKind, ShaderPatch>> = {
    wall: topsPatch(1),
    sill: topsPatch(3),
    slab: topsPatch(2),
    ground: topsPatch(2),
    paving: topsPatch(2),
    grass: topsPatch(2),
  };

  /**
   * Stair readability presentation, applied in every viewer mode including snapshots (the ifc-viewer
   * spec allows the stair recolour in snapshots so the steps read there too).
   *
   * From straight down a flight's tread tops are uniformly lit and its risers are edge-on, so the steps
   * read as a flat slab. Banding the upward faces by floor(worldY / riser) alternates the floor cream
   * with a darker cream (tread tops are integer multiples of the stair's riser); vertical faces take the
   * wall colour; an EdgesGeometry outline reads the nosings from corner views. All stairs share one
   * riser, taken from the stair with the largest riser, because Fragments renders them under one
   * material; a model whose stairs differ bands them all on that riser (see ifc-viewer). The material stays the
   * safe stair green so the viewer's classifier leaves it alone; only the shaded output is recoloured.
   */
  const stairEdgeMaterial = new THREE.LineBasicMaterial({ color: C.ink });
  const stairCream = new THREE.Color(C.room);
  const stairCreamDark = stairCream.clone().multiplyScalar(0.8);
  const stairWall = new THREE.Color().setRGB(
    STYLES.wall.rgb[0],
    STYLES.wall.rgb[1],
    STYLES.wall.rgb[2],
    THREE.SRGBColorSpace,
  );
  let stairRiser = 0; // metres, set from the model on load
  const stairBandsPatch: ShaderPatch = {
    key: "elmstead-stair-bands",
    compile: (shader) => {
      shader.uniforms.uRiser = { value: stairRiser };
      shader.uniforms.uCream = { value: stairCream };
      shader.uniforms.uCreamDark = { value: stairCreamDark };
      shader.uniforms.uWall = { value: stairWall };
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "varying float vWorldY;\nvarying vec3 vWorldN;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWorldY = (modelMatrix * vec4(position, 1.0)).y;\nvWorldN = normalize(mat3(modelMatrix) * normal);",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "uniform float uRiser;\nuniform vec3 uCream;\nuniform vec3 uCreamDark;\nuniform vec3 uWall;\nvarying float vWorldY;\nvarying vec3 vWorldN;\nvoid main() {",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        if (uRiser > 0.0) {
          if (vWorldN.y > 0.7) {
            float band = mod(floor(vWorldY / uRiser + 0.001), 2.0);
            diffuseColor.rgb = mix(uCreamDark, uCream, band);
          } else {
            diffuseColor.rgb = uWall;
          }
        }`,
        );
    },
  };

  /**
   * The ground's soft edge, in the viewer only (the IFC's ground is one flat slab). The viewer draws
   * a horizon field beyond the slab (see `groundHorizonGeometry`), so the ground is solid from the
   * building to HORIZON_FADE_START of that field and fades to nothing at its rim, with no border at
   * the slab's own edge. The extent is in scene metres: x is plan x, z is minus plan y. Until a model
   * is set the box is huge, so nothing fades.
   */
  const HORIZON_FADE_START = 0.8; // the fraction of the horizon reach that stays solid
  /** The IFC terrain's own alpha, which the patch writes itself so Transparency fades it uniformly. */
  const TERRAIN_ALPHA = 1 - STYLES.terrain.transparency;
  const terrainAlpha = { value: TERRAIN_ALPHA };
  const groundBox = { value: new THREE.Vector4(-1e6, 1e6, -1e6, 1e6) }; // minX, maxX, minZ, maxZ
  const groundFade = {
    value: new THREE.Vector2((HORIZON_REACH_MM / 1000) * HORIZON_FADE_START, HORIZON_REACH_MM / 1000),
  };
  const terrainPatch: ShaderPatch = {
    key: "elmstead-terrain-steady-fade",
    // a fading material is drawn as transparent; it is the lowest thing, so nothing sorts behind it
    prepare: (m) => {
      m.transparent = true;
      setDepthBias(m, FRAGMENTS_BIAS); // Fragments' own, as it comes
    },
    compile: (shader) => {
      shader.uniforms.uGroundBox = groundBox;
      shader.uniforms.uGroundFade = groundFade;
      shader.uniforms.uTerrainAlpha = terrainAlpha;
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "varying vec3 vGroundPos;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvGroundPos = (modelMatrix * vec4(position, 1.0)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "uniform vec4 uGroundBox;\nuniform vec2 uGroundFade;\nuniform float uTerrainAlpha;\nvarying vec3 vGroundPos;\nvoid main() {",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        // How far outside the building's extent this point is, straight-line, so the corners round off.
        float groundOutX = max(max(uGroundBox.x - vGroundPos.x, vGroundPos.x - uGroundBox.y), 0.0);
        float groundOutZ = max(max(uGroundBox.z - vGroundPos.z, vGroundPos.z - uGroundBox.w), 0.0);
        // The viewer writes the terrain's alpha itself: Fragments fades the slab under Transparency
        // by swapping in a copied material, which the horizon field does not share.
        diffuseColor.a = uTerrainAlpha * (1.0 - smoothstep(uGroundFade.x, uGroundFade.y, length(vec2(groundOutX, groundOutZ))));
        if (diffuseColor.a < 0.004) discard;`,
        )
        .replace(
          "#include <opaque_fragment>",
          `// The ground keeps its sun-off colour, so its soft edge does not shift when the sun is on.
        // OBC's lights are a white ambient and directional at 1.5 each, the directional from (5,10,3)
        // toward the origin; the sun's ground shadow is the separate decal (scene/sun.ts), not this.
        vec3 terrainWorldN = normalize(normal * mat3(viewMatrix));
        float terrainNL = max(dot(terrainWorldN, normalize(vec3(5.0, 10.0, 3.0))), 0.0);
        outgoingLight = diffuseColor.rgb * (1.5 + 1.5 * terrainNL) / PI;
        #include <opaque_fragment>`,
        );
    },
  };

  /**
   * The same soft edge in the styles that show the viewer's own grid (`ifc` and `plan`), where the
   * ground is also the furthest surface in the depth buffer, so the grid that lies on the same level is
   * drawn over it (see scene/grid-depth.ts). No other style has a grid in the scene, so the ground keeps
   * Fragments' own bias there and its picture is as it was.
   */
  const terrainBehindGridPatch: ShaderPatch = {
    ...terrainPatch,
    key: "elmstead-terrain-steady-fade-behind-grid",
    prepare: (m) => {
      m.transparent = true;
      setDepthBias(m, TERRAIN_BIAS);
    },
  };

  /**
   * The viewer-only ground beyond the IFC's slab, so the ground runs to the horizon instead of ending
   * at the slab. It shares the model's terrain material, so its colour, its style patch and
   * Transparency's fade are the slab's; a model with no terrain material (an IFC with no ground) hides
   * it. See `groundHorizonGeometry` in lib/ground-shape.ts.
   */
  const horizon = new THREE.Mesh(new THREE.BufferGeometry());
  horizon.visible = false;
  horizon.castShadow = false;
  horizon.receiveShadow = false;
  horizon.frustumCulled = false; // its bounds span the site; when the ground is in view, it is
  ctx.scene.add(horizon);
  let horizonHasGeometry = false;
  /** The horizon field's inner plan bounds (the slab's outer edge), for the test hook. */
  let horizonBounds: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  /** The current model's own terrain material, found once per model, before Transparency copies it. */
  let terrainMaterial: THREE.MeshLambertMaterial | null = null;

  /** The first terrain-coloured material on the current model's own meshes, if it has one. */
  function findTerrainMaterial(): THREE.MeshLambertMaterial | null {
    const model = ctx.currentModel();
    if (!model) return null;
    let found: THREE.MeshLambertMaterial | null = null;
    model.object.traverse((object) => {
      if (found || !(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshLambertMaterial && styleOf(material) === "terrain") {
          found = material;
          return;
        }
      }
    });
    return found;
  }

  /** Show the horizon field only when there is ground, the style draws it and it has a material. */
  function updateHorizon() {
    if (!terrainMaterial) terrainMaterial = findTerrainMaterial();
    if (terrainMaterial) horizon.material = terrainMaterial;
    horizon.visible = horizonHasGeometry && terrainMaterial !== null && drawsGround(current) && ctx.viewState().ground;
  }

  /**
   * Adopt the model now in the scene and show the field, so a load draws the ground whole as soon as
   * the model's meshes exist, rather than ending at the slab until `apply()` at the end of the load.
   */
  function refreshHorizon() {
    terrainMaterial = null;
    updateHorizon();
  }

  /**
   * Whether the current style shows the viewer's own grid mesh: `ifc` and `plan` do, and an effect that
   * draws a grid of its own hides it (`blueprint`). The ground ranks behind the grid exactly when it
   * shows, and reads its height from it.
   */
  const sceneGrid = () => effect?.grid ?? true;

  /** The viewer's own patch for a material of this IFC colour in the current style, if any: plan-style tops, stair bands, the ground's soft edge. */
  function patchFor(name: MaterialKind | undefined): ShaderPatch | null {
    if (name === "stair") return stairBandsPatch;
    if (name === "terrain") return sceneGrid() ? terrainBehindGridPatch : terrainPatch;
    // PLAN_TOPS is the list of kinds with a plan-style patch; look the kind up in it.
    if (current === "plan" && name) return PLAN_TOPS[name] ?? null;
    return null;
  }

  /**
   * What each material was last patched as, and whether that was any patch. A material whose patch
   * would not change is left alone: three.js compiles a program only when the key it asks for is new.
   */
  const patched = new WeakMap<THREE.Material, { signature: string; patched: boolean }>();

  /**
   * The presentation of one material in the current style, by the IFC colour it carries. The material
   * is first reset to three.js's own (no `onBeforeCompile`, the default program key) and then given
   * the viewer's patch and the effect's, so going back to a style restores exactly the old shaders.
   *
   * three.js keeps the uniforms of the last program a material compiled, and reuses a program it has
   * already built for a key without running `onBeforeCompile` again, so a material switched back to an
   * old key would draw with another program's uniforms. Dropping the renderer's record of the material
   * makes the next draw build it afresh; the program itself is still shared by key, so nothing is
   * recompiled that was compiled before.
   */
  function patchMaterial(m: THREE.MeshLambertMaterial) {
    const name = styleOf(m);
    const base = patchFor(name);
    const signature = `${base?.key ?? "-"}|${effect?.patchMaterial ? effect.id : "-"}`;
    const last = patched.get(m);
    if (last?.signature === signature) return;
    Reflect.deleteProperty(m, "onBeforeCompile");
    Reflect.deleteProperty(m, "customProgramCacheKey");
    if (base) {
      base.prepare?.(m);
      m.onBeforeCompile = base.compile;
      m.customProgramCacheKey = () => base.key;
    }
    effect?.patchMaterial?.(m, name);
    const has = Object.hasOwn(m, "onBeforeCompile") || Object.hasOwn(m, "customProgramCacheKey");
    patched.set(m, { signature, patched: has });
    if (!has && !last?.patched) return; // never patched, and still not: leave it as three.js has it
    ctx.renderer.three.properties.remove(m);
    m.needsUpdate = true;
  }

  const lambertMaterials = () =>
    [...ctx.fragments.core.models.materials.list.values()].filter(
      (m): m is THREE.MeshLambertMaterial => m instanceof THREE.MeshLambertMaterial,
    );

  function patchStairMaterials() {
    for (const m of lambertMaterials()) if (styleOf(m) === "stair") patchMaterial(m);
  }

  function apply() {
    terrainAlpha.value = TERRAIN_ALPHA * (ctx.viewState().xray ? FADE : 1);
    for (const m of lambertMaterials()) patchMaterial(m);
    ctx.scene.background = new THREE.Color(
      current === "plan" ? C.paper : effect?.background !== undefined ? effect.background : 0xf4f4f2,
    );
    grid.visible = sceneGrid();
    ctx.setPlanVisible(current === "plan");
    updateHorizon();
  }

  /** Make the effect of a style, or none, and hand it to the renderer, which disposes the previous one. */
  function useEffectOf(id: StyleId) {
    effect = createEffect(id);
    if (isPostProcessed(id) !== (effect !== null))
      throw new Error(`style ${id}: effect registry and view-style disagree`);
    ctx.renderer.setEffect(effect);
  }

  function setStyle(id: StyleId) {
    if (id === current) return;
    current = id;
    useEffectOf(id);
    apply();
  }

  function addStairEdges(model: FragmentsModel, meshes: StairMesh[]) {
    model.object.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const m = obj.material;
      if (!(m instanceof THREE.MeshLambertMaterial) || styleOf(m) !== "stair") return;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(obj.geometry, 30), stairEdgeMaterial);
      obj.add(edges);
      meshes.push({ mesh: obj, edges });
    });
  }

  function applyStairPresentation(meshes: readonly StairMesh[]) {
    patchStairMaterials();
    for (const s of meshes) s.edges.visible = true;
  }

  function setModel(model: BuildingModel | null) {
    stairRiser = stairBandRiser(model);
    groundY = groundPlaneY(model);
    grid.position.y = groundY;
    horizon.position.y = groundY;
    const surface = model ? groundSurface(model) : null;
    const previous = horizon.geometry;
    horizon.geometry = surface ? groundHorizonGeometry(surface) : new THREE.BufferGeometry();
    previous.dispose();
    horizonHasGeometry = surface !== null;
    horizonBounds = surface ? { minX: surface.minX, maxX: surface.maxX, minY: surface.minY, maxY: surface.maxY } : null;
    horizon.visible = false; // apply() shows it once the model's terrain material is found
    terrainMaterial = null;
    const e = model ? buildingPlanExtent(model) : null;
    if (e) groundBox.value.set(e.minX / 1000, e.maxX / 1000, -e.maxY / 1000, -e.minY / 1000);
    else groundBox.value.set(-1e6, 1e6, -1e6, 1e6);
    const margin = ((model ? groundMargin(model) : GROUND_MARGIN) + HORIZON_REACH_MM) / 1000;
    // Solid through the whole IFC slab and most of the horizon field, fading at its rim: the slab's
    // edge is deep inside the solid region, so the join does not show.
    groundFade.value.set(margin * HORIZON_FADE_START, margin);
  }

  const gridY = () => (grid.visible ? grid.position.y : (effect?.gridY?.() ?? null));

  useEffectOf(current);

  return {
    current: () => current,
    setStyle,
    setModel,
    groundY: () => groundY,
    gridY,
    apply,
    refreshHorizon,
    patchMaterial,
    horizon: () => (horizonBounds ? { ...horizonBounds, visible: horizon.visible } : null),
    addStairEdges,
    applyStairPresentation,
  };
}
