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
import type { GroundContext } from "../../shared/geometry/placement.js";
import type { FragmentsModel } from "@thatopen/fragments";
import * as THREE from "three";
import { STYLES } from "../../shared/ifc/styles.js";
import { C } from "../../shared/render/style.js";
import { buildingPlanExtent, groundSurface, type GroundSurface } from "../../shared/geometry/ground.js";
import {
  groundHorizonGeometry,
  HORIZON_REACH_MM,
  HORIZON_REACH_PER_HEIGHT,
  reversedWindings,
} from "../lib/ground-shape.js";
import { CAMERA_DEPTH_M } from "../lib/camera-range.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import type { Point3 } from "../../shared/viewer-hooks.js";
import { groundPlaneY } from "../lib/ground-plane.js";
import { drawsGround, isDrawing, isPostProcessed, type StyleId } from "../lib/view-style.js";
import { FADE } from "./context.js";
import { CONTEXT_OPACITY } from "./context-models.js";
import { CONTEXT_MATERIAL_PREFIX, fadingContextShadowGlsl, fadeOfMaterialId } from "./context-tones.js";
import { DECAL_OPACITY } from "./sun.js";
import { SHADOW_FADE_GLSL, shadowCasterFade } from "./shadow-fade.js";
import { createEffect } from "./effects/index.js";
import { chainShaderPatch } from "./effects/patch.js";
import { FRAGMENTS_BIAS, setDepthBias, TERRAIN_BIAS } from "./grid-depth.js";
import type { MaterialKind, StyleEffect } from "./effects/types.js";
import { stairBandRiser } from "./stair-bands.js";
import { hasCoverings, setCoveringColours, styleOfColour } from "./style-of.js";
import { createGroundLine } from "./ground-line.js";
import { GROUND_LINE, LINE, OVERSHOOT } from "./effects/measured-palette.js";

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
  /** The active camera's position in scene metres: the field follows it, so it surrounds the eye. */
  cameraPose(): Point3;
  /** How many scene metres one CSS pixel spans at the camera's target, so a line can keep its width on the screen. */
  metresPerPixel?(): number;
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
  setModel(model: BuildingModel | null, context?: readonly GroundContext[]): void;
  /** The holes the ground has for the shown context models, which the ground line follows: none while Context is off. */
  setContext(model: BuildingModel | null, context: readonly GroundContext[]): void;
  /** Draw wall coverings, or leave them out; they show only in the `ifc` and Drawing styles. */
  setExterior(on: boolean): void;
  /** Whether wall coverings are drawn (and so cast) in the current style and exterior state. */
  coveringsDrawn(): boolean;
  /** The height of the ground's top face in scene metres: where every style's grid lies. */
  groundY(): number;
  /**
   * The height (scene metres) of the grid the current style draws, or null when it draws none
   * (a Drawing style). The `ifc` and `plan` styles' grid mesh and the blueprint's drafting grid are all at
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
   * Follow the camera: keep the field around the eye and rebuild it when the eye has moved far
   * enough or the view risen far enough to need more ground. Called before every drawn frame, so
   * orbit navigation and first-person free flight both keep up. Returns the perspective far plane
   * the field needs now, so the engine can apply it when it changes.
   */
  followCamera(): number;
  /**
   * Rebuild the field at the camera now. A deliberate view change (`setView`, `?camera=`, framing a
   * change) can stay inside the follow thresholds while still moving the eye far enough to matter:
   * snapping removes the timing dependence, so the ring is always built at the pose the view shows.
   */
  snapHorizon(): void;
  /**
   * The viewer-only horizon ground's inner plan bounds (mm, the IFC slab's outer edge) and whether
   * it is drawn now; null without a model. The field reaches `reach` mm past them and the eye.
   */
  horizon(): { minX: number; maxX: number; minY: number; maxY: number; visible: boolean; reach: number } | null;
  /** Add an edge outline to each stair mesh, into `meshes` so it is disposed with the model. */
  addStairEdges(model: FragmentsModel, meshes: StairMesh[]): void;
  /** Re-patch the stair materials and show the loaded model's stair edges. */
  applyStairPresentation(meshes: readonly StairMesh[]): void;
  /** Drop the horizon field's meshes and their GPU buffers, on viewer teardown. */
  dispose(): void;
}

/** One shader patch: the program key three.js caches by, and the `onBeforeCompile` that builds that program. */
interface ShaderPatch {
  key: string;
  compile: THREE.Material["onBeforeCompile"];
  /** Material settings the patch needs, applied with it. */
  prepare?(m: THREE.MeshLambertMaterial): void;
}

/** A plan rectangle in millimetres: `GroundSurface`'s bounds, and the building's extent. */
type PlanBounds = { minX: number; maxX: number; minY: number; maxY: number };

/**
 * How far the field follows the eye, in scene metres: 10,000 km, far past any view of a building.
 * A URL camera outside it (or a pose that is not a number) is clamped, so the reach, the ring and
 * the far plane stay finite and the ring can still rebuild.
 */
const MAX_EYE_M = 1e7;
const clampPose = (v: number) => (Number.isFinite(v) ? Math.max(-MAX_EYE_M, Math.min(MAX_EYE_M, v)) : 0);

/** How far the eye may move, and the reach may grow, before the ring is rebuilt. */
const REBUILD_PER_FRACTION = 8;
const REBUILD_REACH_FRACTION = 10;

export function createStyle(ctx: StyleHost, grid: THREE.Object3D, initial: StyleId): Style {
  let current: StyleId = initial;
  /** The ground's top face in scene metres, from the model JSON; the grid lies here in every style that has one. */
  let groundY = 0;
  /** The effect of the current style, which the renderer owns and disposes; null for `plan` and `ifc`. */
  let effect: StyleEffect | null = null;
  /** Whether a wall's covering is drawn (`?exterior=0` turns it off). */
  let exterior = true;

  /** Which of the IFC's presentation colours (src/shared/ifc/styles.ts) a material carries, if any. */
  const styleOf = (material: THREE.MeshLambertMaterial): MaterialKind | undefined => styleOfColour(material.color);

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
    soil: topsPatch(2),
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
   * Procedural wall material patterns, drawn in the `ifc` style. World-space coordinates so the
   * coursing and pales scale with the building, not the screen, and stay fixed as the camera moves.
   * Stone is irregular rubble, brick regular running-bond courses, timber vertical pales. The stair
   * bands above are the precedent.
   */
  const mortarColour = new THREE.Color(0.15, 0.15, 0.16);
  const gapColour = new THREE.Color(0.28, 0.22, 0.16);
  /** A patch drawing `body` over the fill colour, with a world-position varying and the given helpers. */
  const worldPattern = (
    key: string,
    uniforms: Record<string, THREE.IUniform>,
    helpers: string,
    body: string,
  ): ShaderPatch => ({
    key,
    compile: (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "varying vec3 vWorldPos;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${helpers}varying vec3 vWorldPos;\nvoid main() {`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${body}`);
    },
  });
  const hashGlsl = `float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
  const noiseGlsl = `${hashGlsl}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;
  const stonePatternPatch = worldPattern(
    "elmstead-stone-rubble",
    { uMortar: { value: mortarColour } },
    `uniform vec3 uMortar;\n${noiseGlsl}`,
    `float h = vWorldPos.x + vWorldPos.z;
          float courseH = 0.34;
          // Wandering horizontal courses: the mortar line drifts up and down along the wall.
          float yy = vWorldPos.y + (vnoise(vec2(h * 1.3, 7.0)) - 0.5) * 0.10;
          float row = floor(yy / courseH);
          float course = mod(yy, courseH);
          // Larger stones, a different width each course.
          float stoneW = 0.50 + 0.25 * hash21(vec2(row, 3.7));
          float off = hash21(vec2(row, 9.1)) * stoneW;
          // Wandering vertical joints: each joint drifts as it climbs.
          float hh = h + (vnoise(vec2(vWorldPos.y * 2.2, row * 1.7)) - 0.5) * 0.12;
          float joint = mod(hh + off, stoneW);
          float lineH = 1.0 - smoothstep(0.0, 0.03, min(course, courseH - course));
          float lineV = 1.0 - smoothstep(0.0, 0.03, min(joint, stoneW - joint));
          float line = max(lineH, lineV);
          float col = floor((hh + off) / stoneW);
          float tone = hash21(vec2(row, col));
          diffuseColor.rgb *= 0.82 + 0.34 * tone;
          diffuseColor.rgb = mix(diffuseColor.rgb, uMortar, line * 0.9);`,
  );
  // Brick: the same coursing with the wander off and a regular half-brick bond, so it reads as
  // coursed masonry rather than rubble. Course sizes are for legibility at garden scale.
  const brickPatternPatch = worldPattern(
    "elmstead-brick-courses",
    { uMortar: { value: mortarColour } },
    `uniform vec3 uMortar;\n${hashGlsl}`,
    `float h = vWorldPos.x + vWorldPos.z;
          float courseH = 0.15;
          float row = floor(vWorldPos.y / courseH);
          float course = mod(vWorldPos.y, courseH);
          float stoneW = 0.30;
          float off = mod(row, 2.0) * stoneW * 0.5;
          float joint = mod(h + off, stoneW);
          float lineH = 1.0 - smoothstep(0.0, 0.02, min(course, courseH - course));
          float lineV = 1.0 - smoothstep(0.0, 0.02, min(joint, stoneW - joint));
          float line = max(lineH, lineV);
          float tone = hash21(vec2(row, floor((h + off) / stoneW)));
          diffuseColor.rgb *= 0.92 + 0.12 * tone;
          diffuseColor.rgb = mix(diffuseColor.rgb, uMortar, line * 0.9);`,
  );
  const timberPatternPatch = worldPattern(
    "elmstead-timber-pales",
    { uGap: { value: gapColour } },
    `uniform vec3 uGap;\n`,
    `float h = vWorldPos.x + vWorldPos.z;
          float pale = mod(h, 0.12);
          float gap = 1.0 - smoothstep(0.0, 0.012, min(pale, 0.12 - pale));
          // Vertical grain streaks only: no horizontal or diagonal component, so the boards read upright.
          float grain = 0.04 * sin(h * 70.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, uGap, gap * 0.85);
          diffuseColor.rgb += grain;`,
  );

  /**
   * The ground's soft edge, in the viewer only (the IFC's ground is one flat slab). The viewer draws
   * a horizon field beyond the slab (see `groundHorizonGeometry`), so the ground is solid from the
   * building to HORIZON_FADE_START of that field and fades to nothing at its rim, with no border at
   * the slab's own edge. The extent is in scene metres: x is plan x, z is minus plan y. Until a model
   * is set the box is huge, so nothing fades.
   */
  const HORIZON_FADE_START = 0.8; // the fraction of the horizon reach that stays solid
  /** The plan box the ground stays solid inside (scene metres, minX/maxX/minZ/maxZ) with no model. */
  const NO_FADE_BOX = [-1e6, 1e6, -1e6, 1e6] as const;
  /** The IFC terrain's own alpha, which the patch writes itself so Transparency fades it uniformly. */
  const TERRAIN_ALPHA = 1 - STYLES.terrain.transparency;
  const terrainAlpha = { value: TERRAIN_ALPHA };
  const groundBox = { value: new THREE.Vector4(...NO_FADE_BOX) };
  const groundFade = { value: new THREE.Vector2() };
  /** Set the fade at a reach: solid from the fade box out to `HORIZON_FADE_START` of it, gone at it. */
  const setFade = (reachMm: number) => groundFade.value.set((reachMm / 1000) * HORIZON_FADE_START, reachMm / 1000);
  setFade(HORIZON_REACH_MM);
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
   *
   * The ring is held twice, wound both ways: with the slab's front-side material exactly one of the
   * two is drawn from any side, so the plane is there seen from below too without making the IFC's
   * solid slab two-sided (a solid's two faces would blend twice under Transparency). The copy facing
   * down carries downward normals, so the underside shades as the slab's own underside does and the
   * join does not show from underneath.
   */
  const horizonUp = new THREE.Mesh(new THREE.BufferGeometry());
  const horizonDown = new THREE.Mesh(new THREE.BufferGeometry());
  for (const mesh of [horizonUp, horizonDown]) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // its bounds span the site: it is always partly in view with the ground
  }
  const horizon = new THREE.Group();
  horizon.add(horizonUp, horizonDown);
  horizon.visible = false;
  ctx.scene.add(horizon);
  /** The heavy line round the building at ground level, in the Drawing styles. */
  const groundLine = createGroundLine(LINE.silhouette, OVERSHOOT);
  ctx.scene.add(groundLine.object);
  /** The same line round the context models, as heavy as the building's. It follows their merged outline, the fading ones' too, and fades along each fade line. */
  const contextLine = createGroundLine(LINE.silhouette, OVERSHOOT);
  ctx.scene.add(contextLine.object);
  let lineHalfWidth = 0.004;
  /** The ground surface the ring is built from, kept so it can be rebuilt around the eye. */
  let horizonSurface: GroundSurface | null = null;
  /** The building's plan extent in mm, for the fade's centre: solid from the slab to the eye. */
  let planExtent: PlanBounds | null = null;
  /** Where and how far the ring was built: the ring follows the eye, so it is rebuilt as it moves. */
  let horizonBuild: { eyeX: number; eyeY: number; reachMm: number } | null = null;
  /** The far plane the field now needs: beyond its far corner as seen from the eye. */
  let horizonFarM = CAMERA_DEPTH_M;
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
    if (terrainMaterial) for (const mesh of [horizonUp, horizonDown]) mesh.material = terrainMaterial;
    horizon.visible =
      horizonSurface !== null && terrainMaterial !== null && drawsGround(current) && ctx.viewState().ground;
    followCamera();
  }

  /**
   * Keep the ground around the eye. The field's outer edge is at least `reach` past the camera and
   * the slab, and the reach grows with the camera's height, so the ground always drains into the
   * horizon in every direction and never ends beside the camera or behind it. The fade's centre is
   * the ground solid from the slab to the eye and around both; its rim lies `reach` outside that.
   * The ring is rebuilt only once the eye has moved a noticeable fraction of its reach or the view
   * has risen far enough to need more, so a moving camera does not rebuild it every frame.
   *
   * Returns the perspective far plane the field now needs.
   */
  function followCamera(): number {
    // As wide on the screen at any zoom: half the width in pixels, in metres.
    const pixel = ctx.metresPerPixel?.() ?? 0.02;
    lineHalfWidth = Math.min(2, Math.max(0.004, (GROUND_LINE.px / 2) * pixel));
    groundLine.setScale(lineHalfWidth, pixel);
    contextLine.setScale(lineHalfWidth, pixel);
    if (!horizonSurface) return horizonFarM;
    const surface = horizonSurface;
    const pose = ctx.cameraPose();
    const eye = { x: clampPose(pose.x), y: clampPose(pose.y), z: clampPose(pose.z) };
    const eyeX = eye.x * 1000;
    const eyeY = -eye.z * 1000; // plan y is scene −z
    const heightMm = Math.max(0, (eye.y - groundY) * 1000);
    const reachMm = Math.max(HORIZON_REACH_MM, heightMm * HORIZON_REACH_PER_HEIGHT);
    const extent = planExtent;
    if (extent)
      groundBox.value.set(
        Math.min(extent.minX / 1000, eye.x),
        Math.max(extent.maxX / 1000, eye.x),
        Math.min(-extent.maxY / 1000, eye.z),
        Math.max(-extent.minY / 1000, eye.z),
      );
    else groundBox.value.set(...NO_FADE_BOX);
    // The fade and the far plane are functions of the pose alone, not of when the ring was last
    // rebuilt, so two views at the same pose draw identically.
    setFade(reachMm);
    const spanX = Math.max(Math.abs(eyeX - surface.minX), Math.abs(surface.maxX - eyeX)) + reachMm;
    const spanY = Math.max(Math.abs(eyeY - surface.minY), Math.abs(surface.maxY - eyeY)) + reachMm;
    horizonFarM = Math.max(CAMERA_DEPTH_M, (2 * Math.hypot(spanX, spanY)) / 1000);
    const built = horizonBuild;
    const moved = !built || Math.hypot(eyeX - built.eyeX, eyeY - built.eyeY) > built.reachMm / REBUILD_PER_FRACTION;
    const grown = !built || Math.abs(reachMm - built.reachMm) > built.reachMm / REBUILD_REACH_FRACTION;
    // A hidden field is not drawn, so its geometry can wait until it is shown again.
    if (horizon.visible && (moved || grown)) buildHorizon(surface, eyeX, eyeY, reachMm);
    return horizonFarM;
  }

  /** Build the ring around `eye` (plan mm) at `reach`, facing up and down. */
  function buildHorizon(surface: GroundSurface, eyeX: number, eyeY: number, reachMm: number) {
    horizonBuild = { eyeX, eyeY, reachMm };
    const previous = [horizonUp.geometry, horizonDown.geometry];
    horizonUp.geometry = groundHorizonGeometry(surface, reachMm, { x: eyeX, y: eyeY });
    horizonDown.geometry = reversedWindings(horizonUp.geometry);
    for (const geometry of previous) geometry.dispose();
  }

  /** Rebuild the ring at the camera now, after a deliberate view change. */
  function snapHorizon() {
    horizonBuild = null;
    followCamera();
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

  /**
   * How much a shadowed context material's colour is multiplied by, after colour correction, so the
   * sun's shadow reads on a context model at the weight it has on the ground. The ground shadow is
   * DECAL_OPACITY of black over the lit ground, a factor of G = 1 - DECAL_OPACITY on the encoded
   * colour. A context item is translucent and two-sided, so a ray through it meets two faces at
   * CONTEXT_OPACITY (the outer face and the inner face behind it, which is in shadow): coverage
   * c = 1 - (1 - a)². A lit surface then reads as C · (c + (1 - c)·f) for lit colour C and factor f,
   * and the same surface in shadow as C · f. Setting the shadowed pixel to G of the lit one gives
   *   f = G·c / (1 - (1 - c)·G),
   * the decal's own G for an opaque surface.
   *
   * A fading context model's surface is thinner still (its fade scales the coverage), so its shadow is
   * dark against that coverage: the factor is scaled by the fragment's remaining fade, keeping a shadow
   * on a faded model at about the solid weight while the model is visible and letting it go with the
   * model at the end.
   */
  const CONTEXT_COVERAGE = 1 - (1 - CONTEXT_OPACITY) ** 2;
  const CONTEXT_SHADOW_WEIGHT = 1 - DECAL_OPACITY;
  const CONTEXT_SHADOW_FACTOR =
    (CONTEXT_SHADOW_WEIGHT * CONTEXT_COVERAGE) / (1 - (1 - CONTEXT_COVERAGE) * CONTEXT_SHADOW_WEIGHT);

  /**
   * Three's `lights_fragment_begin` chunk with its directional shadow lookup passed through `elmsteadShadowFade`, so a
   * shadow cast by a fading context model thins as the model does. Taken from the installed three.js at load, so an
   * upgrade that rewrites the chunk fails loudly here instead of silently losing the fade.
   */
  const FADED_LIGHTS_FRAGMENT_BEGIN = (() => {
    const source = (THREE.ShaderChunk as unknown as Record<string, string>).lights_fragment_begin ?? "";
    const call =
      "directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;";
    if (!source.includes(call))
      throw new Error(
        "three.js's lights_fragment_begin chunk no longer has the directional shadow call this patch wraps",
      );
    return source.replace(
      call,
      "directLight.color *= ( directLight.visible && receiveShadow ) ? elmsteadShadowFade( getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ), vDirectionalShadowCoord[ i ] ) : 1.0;",
    );
  })();

  /**
   * Thins every sun shadow by how much of its caster is left (see scene/shadow-fade.ts): the uniforms and helper, and
   * the directional shadow lookup in three's lighting chunk wrapped in them. Chained after the material's own patch.
   */
  const shadowFadePatch: ShaderPatch = {
    key: "elmstead-sun-shadow-fade",
    compile: (shader) => {
      shader.uniforms.uShadowFadeMap = shadowCasterFade.map;
      shader.uniforms.uShadowFadeOn = shadowCasterFade.on;
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${SHADOW_FADE_GLSL}void main() {`)
        .replace("#include <lights_fragment_begin>", FADED_LIGHTS_FRAGMENT_BEGIN);
    },
  };

  /**
   * The sun's shadow on context models, drawn at the ground's weight: pale, translucent context
   * shows the lighting's own shadow (the sun's direct light removed) only faintly, so this lights a
   * context surface as if the sun were not blocked and darkens its shadowed colour below, like the
   * ground's decal. Inert with the sun off, when there is no shadow map.
   */
  const contextShadowPatch: ShaderPatch = {
    key: "elmstead-context-shadow",
    compile(this: THREE.Material, shader) {
      // A fading context surface takes no shadow from a fading caster, so the ghost does not shade itself inside;
      // a solid caster's shadow falls against it as before. Its flat garden and pavement plates are the exception:
      // they are ground, and take the shadow of their own fading house at the fade's weight, as solid context
      // gardens do, so the shadow on the faded ground matches theirs.
      const fading = fadeOfMaterialId(this.userData?.customId) !== null;
      const shadowCall = fading
        ? "contextWorldN.y > 0.9 ? elmsteadShadowFade( contextVis, vDirectionalShadowCoord[ 0 ] ) : elmsteadShadowFadeWithoutGhosts( contextVis, vDirectionalShadowCoord[ 0 ] )"
        : "elmsteadShadowFade( contextVis, vDirectionalShadowCoord[ 0 ] )";
      // A solid context surface darkens a shadowed pixel by CONTEXT_SHADOW_FACTOR. A fading one recovers the contrast
      // its transparent coverage loses, reading `elmsteadContextFade` (set by the fade patch below).
      const shadowDarken = fading
        ? `gl_FragColor.rgb *= mix( ${fadingContextShadowGlsl(CONTEXT_SHADOW_FACTOR)}, 1.0, contextShadow );`
        : `gl_FragColor.rgb *= mix( ${CONTEXT_SHADOW_FACTOR.toFixed(4)}, 1.0, contextShadow );`;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;",
          `float contextShadow = 1.0;
        vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && NUM_DIR_LIGHTS > 0
        {
          DirectionalLightShadow contextShadowLight = directionalLightShadows[ 0 ];
          float contextSun = dot( normal, directionalLights[ 0 ].direction );
          // A face turned away from the sun is in its own shade, already unlit by it: only a face
          // that the sun reaches can be in a cast shadow.
          vec3 contextWorldN = normal * mat3( viewMatrix );
          float contextVis = getShadow( directionalShadowMap[ 0 ], contextShadowLight.shadowMapSize, contextShadowLight.shadowIntensity, contextShadowLight.shadowBias, contextShadowLight.shadowRadius, vDirectionalShadowCoord[ 0 ] );
          contextShadow = contextSun > 0.0 && receiveShadow ? ${shadowCall} : 1.0;
          // Light the surface as if the sun were not blocked; the darkening below gives the shadow its weight.
          outgoingLight = reflectedLight.indirectDiffuse + totalEmissiveRadiance
            + directionalLights[ 0 ].color * saturate( contextSun ) * diffuseColor.rgb * RECIPROCAL_PI;
        }
        #endif`,
        )
        .replace(
          "#include <colorspace_fragment>",
          `#include <colorspace_fragment>
        ${shadowDarken}`,
        );
    },
  };

  /**
   * A faded context model (openspec change elm-103-fade-out-terrace): its alpha is multiplied by how much of it is left at the
   * fragment, which is a smoothstep along the fade line the material's id carries (the same sum as `fadeFactor` in
   * shared/geometry/fade.ts), and a fragment with none left is not drawn. The world position is in metres with x the
   * plan's x and z minus its y, so the line is turned into that frame here.
   */
  const fadeSource = (fade: readonly number[]) => {
    const [fx, fy, tx, ty] = fade as [number, number, number, number];
    const dx = (tx - fx) / 1000;
    const dy = -(ty - fy) / 1000;
    return { from: new THREE.Vector2(fx / 1000, -fy / 1000), dir: new THREE.Vector2(dx, dy), len2: dx * dx + dy * dy };
  };
  const contextFadePatch = (withShadow: boolean): ShaderPatch => ({
    key: withShadow ? "elmstead-context-fade-shadow" : "elmstead-context-fade",
    compile(this: THREE.Material, shader, renderer) {
      if (withShadow) contextShadowPatch.compile.call(this, shader, renderer);
      const fade = fadeOfMaterialId(this.userData?.customId);
      if (!fade) return; // not a faded material: it only has the program of one
      const line = fadeSource(fade);
      shader.uniforms.uFadeFrom = { value: line.from };
      shader.uniforms.uFadeDir = { value: line.dir };
      shader.uniforms.uFadeLen2 = { value: line.len2 };
      // The Drawing styles' effect fills these from the G-buffer's nearest-surface fade; in the styles drawn straight they stay off.
      shader.uniforms.uNearestFade = { value: null };
      shader.uniforms.uNearestFadeOn = { value: 0 };
      shader.uniforms.uFadeLine = { value: -1 };
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "varying vec2 vFadePlan;\nvoid main() {")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvFadePlan = (modelMatrix * vec4(position, 1.0)).xz;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "void main() {",
          "uniform vec2 uFadeFrom;\nuniform vec2 uFadeDir;\nuniform float uFadeLen2;\nvarying vec2 vFadePlan;\nuniform sampler2D uNearestFade;\nuniform float uNearestFadeOn;\nuniform float uFadeLine;\nvoid main() {\nfloat elmsteadContextFade = 1.0;",
        )
        .replace(
          "#include <alphatest_fragment>",
          `#include <alphatest_fragment>
        {
          float fadeT = clamp( dot( vFadePlan - uFadeFrom, uFadeDir ) / uFadeLen2, 0.0, 1.0 );
          elmsteadContextFade = 1.0 - fadeT * fadeT * ( 3.0 - 2.0 * fadeT );
          // The Drawing styles' pass leaves the fade of the nearest surface at this pixel, and where it follows this same fade line
          // it governs the fill too: a face seen through a faded one fades with it, so the model dissolves as one mass to the sheet
          // and the ground, as its ink does, and not as a faded skin over its solid inside.
          if ( uNearestFadeOn > 0.5 ) {
            vec4 nearestFade = texelFetch( uNearestFade, ivec2( gl_FragCoord.xy ), 0 );
            if ( abs( nearestFade.g - uFadeLine ) < 0.5 ) elmsteadContextFade = nearestFade.r;
          }
          diffuseColor.a *= elmsteadContextFade;
          if ( diffuseColor.a < 0.004 ) discard;
        }`,
        );
    },
  });
  const contextFadeShadowPatch = contextFadePatch(true);
  const contextFadeFlatPatch = contextFadePatch(false);

  /** Whether a material is one of the greys context models are highlighted in (scene/context-models.ts). */
  const isContextMaterial = (m: THREE.Material): boolean =>
    typeof m.userData?.customId === "string" && m.userData.customId.startsWith(CONTEXT_MATERIAL_PREFIX);

  /** The viewer's own patch for a material of this IFC colour in the current style, if any: plan-style tops, stair bands, the ground's soft edge. */
  function patchFor(name: MaterialKind | undefined): ShaderPatch | null {
    if (name === "stair") return stairBandsPatch;
    if (name === "terrain") return sceneGrid() ? terrainBehindGridPatch : terrainPatch;
    // Material patterns show in the ifc style; the plan style still paints tops charcoal.
    if (current === "ifc" && name === "stone") return stonePatternPatch;
    if (current === "ifc" && name === "brick") return brickPatternPatch;
    if (current === "ifc" && name === "timber") return timberPatternPatch;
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
  const sides = new WeakMap<THREE.Material, THREE.Side>();
  /**
   * Whether the loaded materials include a fading context model. Only then do the shown model's own materials need the
   * shadow-fade patch: until one exists, no shadow can be cast by a fading caster. A context material is patched with
   * it regardless, because its own shadow patch calls the helper.
   */
  let fadingContext = false;
  const hasFadingMaterial = () =>
    lambertMaterials().some((m) => isContextMaterial(m) && fadeOfMaterialId(m.userData?.customId) !== null);
  /** Whether wall coverings are drawn now: shown in `ifc` and the Drawing styles while `exterior` is on. */
  function coveringsDrawn(): boolean {
    return exterior && hasCoverings() && (current === "ifc" || isDrawing(current));
  }
  function patchMaterial(m: THREE.MeshLambertMaterial) {
    if (!fadingContext && isContextMaterial(m) && fadeOfMaterialId(m.userData?.customId) !== null) {
      fadingContext = true;
      // A fading model has arrived after the other materials were patched: give them the shadow fade too.
      for (const other of lambertMaterials()) if (other !== m) patchMaterial(other);
    }
    const name = styleOf(m);
    // Set on every call, before the unchanged-patch shortcut below: a switch of style or of the
    // exterior changes what shows without changing the patch.
    const coveringsShown = coveringsDrawn();
    // A covering is drawn only where coverings show.
    if (name === "covering") m.visible = coveringsShown;
    // Context materials carry no IFC colour; blueprint keeps them flat and unlit. One that fades also thins out.
    const faded = isContextMaterial(m) && fadeOfMaterialId(m.userData?.customId) !== null;
    const base =
      patchFor(name) ??
      (isContextMaterial(m)
        ? current !== "blueprint"
          ? faded
            ? contextFadeShadowPatch
            : contextShadowPatch
          : faded
            ? contextFadeFlatPatch
            : null
        : null);
    const withShadowFade = fadingContext || isContextMaterial(m);
    const signature = `${base?.key ?? "-"}|${effect?.patchMaterial ? effect.id : "-"}|${withShadowFade ? "+shadow-fade" : "-"}`;
    const last = patched.get(m);
    if (last?.signature === signature) return;
    Reflect.deleteProperty(m, "onBeforeCompile");
    Reflect.deleteProperty(m, "customProgramCacheKey");
    // An effect may draw both faces of a material (a section's poché is the inside of a cut solid): the
    // side the material came with is what every other style gets back.
    if (!sides.has(m)) sides.set(m, m.side);
    m.side = sides.get(m)!;
    if (base) {
      base.prepare?.(m);
      m.onBeforeCompile = base.compile;
      m.customProgramCacheKey = () => base.key;
    }
    // Every shadow receiver follows its caster's fade while a fading context model is in the scene.
    if (withShadowFade) chainShaderPatch(m, shadowFadePatch.key, shadowFadePatch.compile);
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
    // Re-read whether a fading context model is loaded: a model switch may have brought or taken one away.
    fadingContext = hasFadingMaterial();
    for (const m of lambertMaterials()) patchMaterial(m);
    ctx.scene.background = new THREE.Color(
      current === "plan" ? C.paper : effect?.background !== undefined ? effect.background : 0xf4f4f2,
    );
    grid.visible = sceneGrid();
    groundLine.object.visible = isDrawing(current);
    contextLine.object.visible = isDrawing(current);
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

  function setGroundHoles(model: BuildingModel | null, context: readonly GroundContext[]) {
    const surface = model ? groundSurface(model, context) : null;
    horizonSurface = surface;
    const ringsOf = (s: GroundSurface | null) =>
      (s?.polygons ?? []).flatMap((polygon) => polygon.slice(1).map((ring) => ring.map(([x, y]) => ({ x, y }))));
    // The building's holes get one line, and the context models, whose line is as heavy, another: it follows the outline of all of them, the fading ones too (whose
    // buildings have no hole in the ground, but are outlined as if they had), merged into one, so no edge is ruled where a solid model meets a fading one. It fades along
    // each fading model's own line: where it is far from a fade's start it is untouched by it, so it is solid among the solid models and fades into each fade-out.
    const buildingRings = ringsOf(model && context.length ? groundSurface(model, []) : surface);
    groundLine.setRings(buildingRings, groundY);
    const outlined = context.map((c) => (c.outline ? { ...c, footprint: c.outline } : c));
    // The ground's own surface is the outline when nothing fades; the building's rings, which the first line rules, are left out of the second.
    const outlineSurface = context.some((c) => c.outline) && model ? groundSurface(model, outlined) : surface;
    const ringKey = (ring: { x: number; y: number }[]) => JSON.stringify(ring);
    const ruled = new Set(buildingRings.map(ringKey));
    contextLine.setRings(
      context.length && model ? ringsOf(outlineSurface).filter((ring) => !ruled.has(ringKey(ring))) : [],
      groundY,
    );
    const fades = [
      ...new Map(context.flatMap((c) => (c.fade ? [[JSON.stringify(c.fade), c.fade] as const] : []))).values(),
    ];
    contextLine.setFades(fades.map((f) => [f.from.x, f.from.y, f.to.x, f.to.y]));
  }

  function setModel(model: BuildingModel | null, context: readonly GroundContext[] = []) {
    setCoveringColours(model);
    stairRiser = stairBandRiser(model);
    groundY = groundPlaneY(model);
    grid.position.y = groundY;
    horizon.position.y = groundY;
    setGroundHoles(model, context);
    horizonBuild = null;
    horizonFarM = CAMERA_DEPTH_M;
    horizon.visible = false; // apply() shows it once the model's terrain material is found
    terrainMaterial = null;
    planExtent = model ? buildingPlanExtent(model) : null;
    if (planExtent)
      groundBox.value.set(
        planExtent.minX / 1000,
        planExtent.maxX / 1000,
        -planExtent.maxY / 1000,
        -planExtent.minY / 1000,
      );
    else groundBox.value.set(...NO_FADE_BOX);
    // The fade's rim follows the reach (see followCamera); this is the near-building default until
    // the next apply or frame rebuilds it around the eye.
    setFade(HORIZON_REACH_MM);
  }

  const gridY = () => (grid.visible ? grid.position.y : (effect?.gridY?.() ?? null));

  useEffectOf(current);

  return {
    current: () => current,
    coveringsDrawn,
    setStyle,
    setModel,
    setContext(model, context) {
      setGroundHoles(model, context);
      horizonBuild = null; // the horizon is cut round the same holes
      apply();
    },
    setExterior(on) {
      exterior = on;
      apply();
    },
    groundY: () => groundY,
    gridY,
    apply,
    refreshHorizon,
    followCamera,
    snapHorizon,
    patchMaterial,
    horizon: () => {
      const surface = horizonSurface;
      if (!surface) return null;
      return {
        minX: surface.minX,
        maxX: surface.maxX,
        minY: surface.minY,
        maxY: surface.maxY,
        visible: horizon.visible,
        reach: horizonBuild?.reachMm ?? HORIZON_REACH_MM,
      };
    },
    /** Drop the field's meshes and their GPU buffers; the terrain materials belong to the model. */
    dispose() {
      ctx.scene.remove(groundLine.object);
      groundLine.dispose();
      ctx.scene.remove(contextLine.object);
      contextLine.dispose();
      ctx.scene.remove(horizon);
      horizonUp.geometry.dispose();
      horizonDown.geometry.dispose();
    },
    addStairEdges,
    applyStairPresentation,
  };
}
