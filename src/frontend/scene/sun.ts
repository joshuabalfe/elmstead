/**
 * The viewer's sun: an opt-in directional light on a fixed east → south → west arc, with
 * one shadow map. The arc and its URL value are pure functions in `lib/sun.ts`; this module owns the
 * three.js light, the shadow camera and the per-tile flags.
 *
 * The light is applied in every style; each style then draws what it can with it (the ifc style has
 * full Lambert lighting and shadows; plan, blueprint and the Drawing styles were built around their own looks).
 *
 * The scene is Y up with plan +y along −Z. OBC's `SimpleScene` already has one directional light and
 * one ambient light; the rig hides the directional while it is active and restores both exactly when
 * it goes off.
 */
import type { FragmentsModel, MeshData } from "@thatopen/fragments";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { GroundSurface } from "../../shared/geometry/ground.js";
import { SHADOW_FADE_MARGIN_MM } from "../../shared/geometry/sun.js";
import { groundCoverageMask, groundDecalGeometry, groundMaskSize, groundMaskTexture } from "../lib/ground-shape.js";
import { sunDirection, sunElevation, sunLighting, SUN_DEFAULT } from "../lib/sun.js";
import { isPostProcessed, type StyleId } from "../lib/view-style.js";
import type { StyledRenderer } from "./post.js";
import { CONTEXT_MATERIAL_PREFIX, fadeOfMaterialId, type FadeLine } from "./context-tones.js";
import {
  MAX_PLANAR_CLIP_PLANES,
  PLANAR_FRAGMENT_SHADER,
  PLANAR_VERTEX_SHADER,
  planarTargetSize,
  type PlanarBounds,
} from "./planar-shadow.js";
import { shadowCasterFade } from "./shadow-fade.js";
import { styleOfColour } from "./style-of.js";

/** What the renderer's screen-space ground-shadow pass reads from the sun. */
export interface SunShadow {
  /** The projected ground-shadow texture: shadow strength 1 where a caster shadows the ground, 0 lit. */
  groundShadow: THREE.Texture;
  /** The ground plane's height in scene metres. */
  groundY: number;
  /** The shadow's centre on the ground, the radius of its soft edge, and where that edge starts. */
  centre: THREE.Vector2;
  radiusWorld: number;
  /** Where the soft edge starts, as a fraction of `radiusWorld`: past the farthest shadow. */
  fade: number;
  opacity: number;
  /**
   * The ground's coverage: 1 where ground, 0 in a hole or past its edge. The pass draws nothing
   * where it is 0, because a hole has no depth of its own to test against.
   */
  mask: {
    texture: THREE.DataTexture;
    /** The mask's plan bounds, in millimetres. */
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } | null;
}

/** The ambient's intensity while the sun is on; OBC's own (1.5) is restored when it goes off. */
const AMBIENT = 0.65;
/**
 * The shadowless bounce fill while the sun is on: a neutral sky above and a warm ground bounce
 * below, so a surface in the sun's shade, such as an interior under a hidden floor, stays readable.
 */
const FILL_SKY = 0xd8e3f0;
const FILL_GROUND = 0x9a8b75;
const FILL = 1.2;
/** The shadow map's edge, in texels; the device's own cap may lower it. */
const SHADOW_MAP = 8192;
/** The caster-fade map's edge: its values are a smooth opacity, so it needs far fewer texels than the shadow map. */
const FADE_MAP = 1024;
/** Toward the normal, small enough to avoid peter-panning on coplanar joints. */
const NORMAL_BIAS = 0.03;
/** The ground decal's opacity where the building's shadow falls. */
export const DECAL_OPACITY = 0.35;
/** The decal reaches this many scene metres past the worst-case shadow; the ground reaches it too. */
const DECAL_MARGIN = SHADOW_FADE_MARGIN_MM / 1000;
/** The render layer the shadow-only proxies live on, so the picture never draws them. */
const PROXY_LAYER = 1;

/**
 * A unit hidden by the storey selection (a storey, or `roof:<storey>` for its roofs), with the
 * local ids of its items. Its silhouette stays in the sun's shadow map while it is not drawn.
 */
export interface HiddenUnit {
  id: string;
  items: readonly number[];
}

/** What the sun rig reads of the viewer, spelled out so it can be tested with a fake. */
export interface SunHost {
  readonly scene: THREE.Scene;
  readonly renderer: StyledRenderer;
  readonly canvas: HTMLCanvasElement;
  /** The sun's position on the arc, or null when it is off. */
  sun(): number | null;
  style(): StyleId;
  /** True north, counter-clockwise from plan +y, degrees; 0 when the model has none. */
  northAngle(): number;
  /** The model's full bounds in scene metres. */
  modelBox(): THREE.Box3;
  /** The ground's top face in scene metres, where the shadow decal lies. */
  groundY(): number;
}

/** What a test reads of the rig. */
export interface SunInfo {
  active: boolean;
  value: number | null;
  bounds: { radius: number; near: number; far: number } | null;
  casters: number;
  /** Tiles of the context models that cast shadows over the shown model. */
  contextCasters: number;
  receivers: number;
  /** Look-alike overlays (labels, constraints, measurements) wrongly flagged as casters or receivers. */
  overlays: number;
  /** Shell tiles of glazing, which receive sunlight but do not cast. */
  glazing: number;
  /** Glazing tiles wrongly flagged as casters; 0 is right. */
  glazingCasters: number;
  /** Shell tiles of external ground (grass and soil slabs), which receive sunlight but do not cast. */
  grass: number;
  /** Grass tiles wrongly flagged as casters; 0 is right. */
  grassCasters: number;
  /** Soil tiles; like grass, they receive sunlight but do not cast. */
  soil: number;
  /** Soil tiles wrongly flagged as casters; 0 is right. */
  soilCasters: number;
  /** Shadow-only proxies for the hidden units, which stay in the shadow map while unseen. */
  hiddenCasters: number;
  /** The triangles those proxies add to the shadow pass. */
  hiddenTriangles: number;
  /** Glazing items in the hidden units, left out of the proxies so sunlight still passes. */
  hiddenGlazing: number;
  /**
   * Structural members in the hidden units, left out of the proxies. The fragments return their
   * geometry as a displaced instance copy, so casting it would put detached bars on the ground; the
   * storey's walls, slab and roof already carry its silhouette.
   */
  hiddenStructure: number;
  /** External ground items in the hidden units, left out of the proxies so ground casts nothing. */
  hiddenGround: number;
  /** Triangles left out of the proxies because they lie outside their item's own bounds. */
  hiddenOutside: number;
  /** The bounce fill's intensity while the sun is on; 0 when it is off. */
  bounce: number;
  /** Whether the caster-fade map has been drawn: the shadows thin with fading casters. */
  shadowFade: boolean;
  /** Whether the projected ground-shadow texture has been drawn. */
  planarShadow: boolean;
  /** How many times the projected ground-shadow texture has been drawn. */
  planarPasses: number;
  /** The projected texture's edge lengths and samples, or null while none is drawn. */
  planarSize: { width: number; height: number; samples: number } | null;
}

export interface SunRig {
  /** Whether the sun is lit with a model to fit, so an effect can drop its own fake ground shade. */
  enabled(): boolean;
  /** Re-read the setting, style and north angle: activate, move the light, or deactivate. */
  apply(): Promise<void>;
  /** The model's full bounds: refit the target and the shadow camera. */
  fit(box: THREE.Box3): void;
  /**
   * The model's ground surface: the decal takes its shape and the screen-space pass its coverage
   * mask. `null` hides the decal and leaves no ground to shade.
   */
  setGround(surface: GroundSurface | null): void;
  /** Hook this model's tiles as casters and receivers, and unhook the previous model. */
  attach(model: FragmentsModel | null, layers?: readonly FragmentsModel[]): void;
  /**
   * Hook the context models' tiles: they cast shadows over the shown model and its ground, and receive
   * shadows, whatever their shell colour. Replaces the previous set; an empty list unhooks them.
   */
  attachContext(models: readonly FragmentsModel[]): void;
  /**
   * The units the storey selection hides. Their geometry is built into shadow-only proxies so the
   * sun still sees them; resolves once the proxies exist (or at once while the sun is off).
   */
  setHiddenUnits(model: FragmentsModel | null, units: readonly HiddenUnit[]): Promise<void>;
  /** Draw the caster-fade map and projected ground shadow when due (called by the renderer before drawing). */
  renderShadowCasters(): void;
  /**
   * A screen-space mask of the fading context models as seen from `camera` (1 where one covers the pixel, 0 elsewhere),
   * for hiding the Drawing styles' ground shadow overlay behind them; null when none are drawn.
   */
  ghostMask(camera: THREE.Camera): THREE.Texture | null;
  /** Give a material the section plane, for shadow clipping. */
  patchMaterial(material: THREE.Material): void;
  /** The shadow map needs one update on the next draw. */
  invalidate(): void;
  /**
   * The shadow the renderer's screen-space ground pass should composite, when an effect style is
   * drawing; null when the sun is off or no map exists yet. The direct styles use the decal instead.
   */
  shadowState(): SunShadow | null;
  /** Re-apply after a lost WebGL context replaced the renderer. */
  reapply(): void;
  info(): SunInfo;
  dispose(): void;
}

export function createSunRig(host: SunHost): SunRig {
  const light = new THREE.DirectionalLight(0xffffff, 1.8);
  light.castShadow = true;
  const mapSize = Math.min(SHADOW_MAP, host.renderer.three.capabilities.maxTextureSize);
  light.shadow.mapSize.set(mapSize, mapSize);
  light.shadow.normalBias = NORMAL_BIAS;
  light.shadow.camera.near = 0.1;
  light.shadow.camera.far = 1000;
  light.visible = false;
  host.scene.add(light);
  host.scene.add(light.target);

  // Soft light from the sky and the ground, so surfaces the sun's shadow covers are not left with
  // the low ambient alone.
  const fill = new THREE.HemisphereLight(FILL_SKY, FILL_GROUND, FILL);
  fill.visible = false;
  host.scene.add(fill);

  const base = findBaseLights(host.scene, light);
  let active = false;
  let modelBox: THREE.Box3 | null = null;
  let attached: FragmentsModel | null = null;
  /** The layers beneath a stack's shown model, which cast and receive shadows too. */
  let attachedLayers: FragmentsModel[] = [];
  const onTiles = new Map<FragmentsModel, (event: { value: THREE.Mesh }) => void>();
  const attachedAll = () => (attached ? [attached, ...attachedLayers] : []);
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

  /** The decal's shader uniforms, rewritten when the model or the sun changes. */
  const decalUniforms = {
    center: { value: new THREE.Vector2() },
    radius: { value: 1 },
    fade: { value: 1 },
  };
  /** The projected ground-shadow texture and its ground bounds, shared by the decal and read by the overlay. */
  const groundShadowUniforms = {
    map: { value: null as THREE.Texture | null },
    bounds: { value: new THREE.Vector4(0, 0, 1, 1) },
    on: { value: 0 },
  };
  const decalMaterial = new THREE.ShadowMaterial({
    color: 0x000000,
    opacity: DECAL_OPACITY,
    transparent: true,
    depthWrite: false,
  });
  decalMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uDecalCenter = decalUniforms.center;
    shader.uniforms.uDecalRadius = decalUniforms.radius;
    shader.uniforms.uDecalFade = decalUniforms.fade;
    shader.uniforms.uGroundShadow = groundShadowUniforms.map;
    shader.uniforms.uGroundBounds = groundShadowUniforms.bounds;
    shader.uniforms.uGroundShadowOn = groundShadowUniforms.on;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vDecalWorld;\nvoid main() {")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvDecalWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        `uniform vec2 uDecalCenter;\nuniform float uDecalRadius;\nuniform float uDecalFade;\nuniform sampler2D uGroundShadow;\nuniform vec4 uGroundBounds;\nuniform float uGroundShadowOn;\nvarying vec3 vDecalWorld;\nvoid main() {`,
      )
      .replace(
        "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
        `float decalShadow = 0.0;
        if ( uGroundShadowOn > 0.5 ) {
          vec2 decalPlanMm = vec2( vDecalWorld.x * 1000.0, -vDecalWorld.z * 1000.0 );
          vec2 decalUv = ( decalPlanMm - uGroundBounds.xy ) / ( uGroundBounds.zw - uGroundBounds.xy );
          if ( decalUv.x >= 0.0 && decalUv.x <= 1.0 && decalUv.y >= 0.0 && decalUv.y <= 1.0 )
            decalShadow = texture2D( uGroundShadow, decalUv ).r;
        }
        gl_FragColor = vec4( color, opacity * decalShadow );
        gl_FragColor.a *= 1.0 - smoothstep( uDecalFade * uDecalRadius, uDecalRadius, length( vDecalWorld.xz - uDecalCenter ) );`,
      );
  };
  // Its own program key: a patched ShadowMaterial must not reuse the standard one.
  decalMaterial.customProgramCacheKey = () => "elmstead-sun-decal";
  /** A ground-level shadow receiver shaped like the ground; sun-gated below. */
  const decal = new THREE.Mesh(new THREE.BufferGeometry(), decalMaterial);
  decal.receiveShadow = true;
  decal.castShadow = false;
  decal.visible = false;
  decal.userData.elmsteadShadowReceiver = true; // intended, not a stray overlay in info()
  host.scene.add(decal);
  /** The model's ground: the decal's shape and the screen-space pass's coverage. */
  let ground: GroundSurface | null = null;
  let groundTexture: THREE.DataTexture | null = null;

  /**
   * The caster-fade map: how much of the nearest shadow caster is left at each shadow texel, rendered from the shadow
   * camera just before the shadow map is due an update. A receiving shader reads it with its shadow lookup and lets
   * the shadow thin as its caster fades (see scene/shadow-fade.ts). Cleared to white, so a texel with no caster leaves
   * the shadow whole.
   */
  let fadeTarget: THREE.WebGLRenderTarget | null = null;
  /** Whether the caster-fade map is stale and must be drawn again before the next frame. */
  let fadeDirty = true;
  /**
   * The fading context models' screen coverage for the Drawing styles' ground shadow overlay. They write no depth (so
   * the ground shows through them), so the overlay would otherwise draw the ground shadow over them; this mask hides it
   * behind them, as solid context models hide it with their depth. Their flat ground plates are left out: those lie on
   * the ground, so the shadow meant for the ground beside them is not hidden by them.
   */
  let ghostTarget: THREE.WebGLRenderTarget | null = null;
  let ghostDirty = true;
  const ghostScene = new THREE.Scene();
  const ghostMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: true,
    colorWrite: false,
    toneMapped: false,
  });
  const ghostSize = new THREE.Vector2();
  const ghostClearColour = new THREE.Color();
  const planarScene = new THREE.Scene();
  const planarMaterials = new Map<string, THREE.ShaderMaterial>();
  /** A stable id for each distinct clipping-plane array, so two arrays of the same length never share a material. */
  const planarClipIds = new WeakMap<readonly THREE.Plane[], number>();
  let nextPlanarClipId = 1;
  const planarClipId = (planes: readonly THREE.Plane[]): number => {
    let id = planarClipIds.get(planes);
    if (id === undefined) {
      id = nextPlanarClipId++;
      planarClipIds.set(planes, id);
    }
    return id;
  };
  let planarSkip: THREE.ShaderMaterial | null = null;
  let planarTarget: THREE.WebGLRenderTarget | null = null;
  let planarSizeInfo: { width: number; height: number; samples: number } | null = null;
  let planarDirty = true;
  let planarPasses = 0;
  /** The last sun/model state the planar shadow was drawn for, so style-only redraws skip it. */
  let lastApplyKey = "";
  /** The sun direction (toward the sun) and ground height shared by every projected caster material. */
  const planarUniforms = {
    sun: { value: new THREE.Vector3(0, 1, 0) },
    groundY: { value: 0 },
  };
  /** The projected ground-shadow texture, its ground bounds and whether it is drawn; shared with the decal. */
  const fadeScene = new THREE.Scene();
  const fadeMaterials = new Map<string, THREE.ShaderMaterial>();
  let fadeSkip: THREE.ShaderMaterial | null = null;
  const fadeClearColour = new THREE.Color();
  /** The side the shadow map draws a caster on: three.js turns a front or back face around for the depth pass. */
  const SHADOW_SIDE: Record<number, THREE.Side> = {
    [THREE.FrontSide]: THREE.BackSide,
    [THREE.BackSide]: THREE.FrontSide,
    [THREE.DoubleSide]: THREE.DoubleSide,
  };
  const FADE_VERTEX = /* glsl */ `
    #include <clipping_planes_pars_vertex>
    varying vec2 vFadePlan;
    void main() {
      vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
      vFadePlan = worldPosition.xz;
      vec4 mvPosition = viewMatrix * worldPosition;
      gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
    }
  `;
  const FADE_FRAGMENT = /* glsl */ `
    #include <clipping_planes_pars_fragment>
    uniform vec2 uFadeFrom;
    uniform vec2 uFadeDir;
    uniform float uFadeLen2;
    varying vec2 vFadePlan;
    void main() {
      #include <clipping_planes_fragment>
      float fade = 1.0;
      if ( uFadeLen2 > 0.0 ) {
        float t = clamp( dot( vFadePlan - uFadeFrom, uFadeDir ) / uFadeLen2, 0.0, 1.0 );
        fade = 1.0 - t * t * ( 3.0 - 2.0 * t );
      }
      // Red: how much of the caster is left; green: 1 when the caster is a fading context model, 0 when solid;
      // blue: 1 where a caster is present (an empty texel has blue 0, so it is told apart from a solid caster).
      gl_FragColor = vec4( fade, uFadeLen2 > 0.0 ? 1.0 : 0.0, 1.0, 1.0 );
    }
  `;

  /** The fade line in scene metres (x, and z which is minus plan y), as the scene's shaders hold world positions. */
  function fadeLineScene(line: FadeLine) {
    const [fx, fy, tx, ty] = line;
    const dx = (tx - fx) / 1000;
    const dz = -(ty - fy) / 1000;
    return { from: new THREE.Vector2(fx / 1000, -fy / 1000), dir: new THREE.Vector2(dx, dz), len2: dx * dx + dz * dz };
  }

  /** A material that draws nothing, for a group whose source material is hidden, as the shadow pass skips it. */
  function skipFadeMaterial(): THREE.ShaderMaterial {
    fadeSkip ??= new THREE.ShaderMaterial({
      name: "elmstead-sun-caster-fade-skip",
      vertexShader: "void main() { gl_Position = vec4( 2.0 ); }",
      fragmentShader: "void main() { discard; }",
      depthTest: false,
      depthWrite: false,
    });
    return fadeSkip;
  }

  /** The fade material for one shadow caster's source material: its own fade line, side and clipping. */
  function fadeMaterialForSource(source: THREE.Material): THREE.Material {
    if (!source.visible) return skipFadeMaterial();
    // The shadow pass honours a caster's own clipping planes only when it clips shadows, and ignores the global planes;
    // the fade pass runs with the global planes cleared too (see renderShadowCasters), so it clips alike.
    const localClip =
      host.renderer.three.localClippingEnabled &&
      source.clipShadows &&
      Array.isArray(source.clippingPlanes) &&
      source.clippingPlanes.length > 0
        ? source.clippingPlanes
        : null;
    const line = fadeOfMaterialId(source.userData?.customId);
    const side = source.shadowSide ?? SHADOW_SIDE[source.side] ?? THREE.FrontSide;
    const key = `${line ? line.join(",") : "solid"}|${side}|${localClip ? localClip.length : 0}|${source.clipIntersection ? 1 : 0}`;
    let material = fadeMaterials.get(key);
    if (!material) {
      const lineData = line ? fadeLineScene(line) : null;
      material = new THREE.ShaderMaterial({
        name: "elmstead-sun-caster-fade",
        vertexShader: FADE_VERTEX,
        fragmentShader: FADE_FRAGMENT,
        uniforms: {
          uFadeFrom: { value: lineData?.from ?? new THREE.Vector2() },
          uFadeDir: { value: lineData?.dir ?? new THREE.Vector2() },
          uFadeLen2: { value: lineData?.len2 ?? 0 },
        },
        side,
        clipping: true,
        depthTest: true,
        depthWrite: true,
      });
      fadeMaterials.set(key, material);
    }
    material.clippingPlanes = localClip;
    material.clipIntersection = source.clipIntersection;
    return material;
  }

  /** Fill the little fade scene with a stand-in mesh for every shadow caster the shadow map will see, in its materials. */
  function buildFadeScene(): void {
    fadeScene.clear();
    const layers = light.shadow.camera.layers;
    const visit = (object: THREE.Object3D): void => {
      if (!object.visible) return; // the shadow pass skips the children of a hidden object too
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.castShadow && layers.test(mesh.layers)) {
        const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const material = Array.isArray(mesh.material)
          ? source.map((m) => fadeMaterialForSource(m))
          : fadeMaterialForSource(source[0]!);
        const stand = new THREE.Mesh(mesh.geometry, material);
        stand.matrixAutoUpdate = false;
        stand.matrix.copy(mesh.matrixWorld);
        stand.matrixWorld.copy(mesh.matrixWorld);
        stand.frustumCulled = false;
        fadeScene.add(stand);
      }
      for (const child of object.children) visit(child);
    };
    visit(host.scene);
  }

  /** A material that draws nothing, for a group whose source material is hidden. */
  function planarSkipMaterial(): THREE.ShaderMaterial {
    planarSkip ??= new THREE.ShaderMaterial({
      name: "elmstead-sun-planar-skip",
      vertexShader: "void main() { gl_Position = vec4( 2.0 ); }",
      fragmentShader: "void main() { discard; }",
      depthTest: false,
      depthWrite: false,
    });
    return planarSkip;
  }

  /** Whether a source material belongs to a context model (which keeps its full silhouette under the sweep). */
  const isContextSource = (source: THREE.Material): boolean =>
    typeof source.userData?.customId === "string" && source.userData.customId.startsWith(CONTEXT_MATERIAL_PREFIX);

  /** The projected ground-shadow material for a caster's source material: its fade line, clipping and side. */
  function planarMaterialForSource(source: THREE.Material): THREE.Material {
    if (!source.visible) return planarSkipMaterial();
    const context = isContextSource(source);
    // A shown-storey caster copies the section plane; context models belong to no storey and hidden-storey
    // proxies have no planes, so both keep casting their full silhouette.
    const localClip =
      !context &&
      host.renderer.three.localClippingEnabled &&
      source.clipShadows &&
      Array.isArray(source.clippingPlanes) &&
      source.clippingPlanes.length > 0
        ? source.clippingPlanes
        : null;
    const line = fadeOfMaterialId(source.userData?.customId);
    const key = `${line ? line.join(",") : "solid"}|${localClip ? planarClipId(localClip) : 0}|${source.clipIntersection ? 1 : 0}|${context ? 1 : 0}`;
    let material = planarMaterials.get(key);
    if (!material) {
      const lineData = line ? fadeLineScene(line) : null;
      material = new THREE.ShaderMaterial({
        name: "elmstead-sun-planar-ground-shadow",
        vertexShader: PLANAR_VERTEX_SHADER,
        fragmentShader: PLANAR_FRAGMENT_SHADER,
        uniforms: {
          uSunToSun: planarUniforms.sun,
          uGroundY: planarUniforms.groundY,
          uGroundBounds: groundShadowUniforms.bounds,
          uFadeFrom: { value: lineData?.from ?? new THREE.Vector2() },
          uFadeDir: { value: lineData?.dir ?? new THREE.Vector2() },
          uFadeLen2: { value: lineData?.len2 ?? 0 },
          uClipPlanes: { value: Array.from({ length: MAX_PLANAR_CLIP_PLANES }, () => new THREE.Vector4()) },
          uClipCount: { value: 0 },
          uClipIntersection: { value: 0 },
        },
        side: THREE.DoubleSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendEquationAlpha: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
      });
      planarMaterials.set(key, material);
    }
    material.userData.clipPlanes = localClip;
    material.userData.clipIntersection = source.clipIntersection;
    return material;
  }

  /** Copy each projected material's current section planes into its uniforms (the sweep plane moves in place). */
  function updatePlanarClipUniforms(): void {
    for (const material of planarMaterials.values()) {
      const planes = material.userData.clipPlanes as THREE.Plane[] | null | undefined;
      const count = planes ? Math.min(planes.length, MAX_PLANAR_CLIP_PLANES) : 0;
      const array = material.uniforms.uClipPlanes!.value as THREE.Vector4[];
      for (let i = 0; i < count; i++) {
        const plane = planes![i]!;
        array[i]!.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      }
      material.uniforms.uClipCount!.value = count;
      material.uniforms.uClipIntersection!.value = count > 0 && material.userData.clipIntersection ? 1 : 0;
    }
  }

  /** Fill the planar scene with a stand-in for every shadow caster the shadow pass sees. */
  function buildPlanarScene(): void {
    planarScene.clear();
    const layers = light.shadow.camera.layers;
    const visit = (object: THREE.Object3D): void => {
      if (!object.visible) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.castShadow && layers.test(mesh.layers)) {
        const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        let stand: THREE.Mesh;
        const instancedSource = mesh as THREE.InstancedMesh;
        if (instancedSource.isInstancedMesh) {
          const material = Array.isArray(mesh.material)
            ? source.map((m) => planarMaterialForSource(m))
            : planarMaterialForSource(source[0]!);
          const instanced = new THREE.InstancedMesh(mesh.geometry, material, instancedSource.count);
          // Share the source's instance buffer: no per-pass copy, and no GPU buffer left behind.
          instanced.instanceMatrix = instancedSource.instanceMatrix;
          stand = instanced;
        } else {
          const material = Array.isArray(mesh.material)
            ? source.map((m) => planarMaterialForSource(m))
            : planarMaterialForSource(source[0]!);
          stand = new THREE.Mesh(mesh.geometry, material);
        }
        stand.matrixAutoUpdate = false;
        stand.matrix.copy(mesh.matrixWorld);
        stand.matrixWorld.copy(mesh.matrixWorld);
        stand.frustumCulled = false;
        planarScene.add(stand);
      }
      for (const child of object.children) visit(child);
    };
    visit(host.scene);
  }

  function ensurePlanarTarget(bounds: PlanarBounds): THREE.WebGLRenderTarget {
    const renderer = host.renderer.three;
    const caps = renderer.capabilities as THREE.WebGLCapabilities & { maxSamples?: number };
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const maxRenderbuffer = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || caps.maxTextureSize;
    // Mirror the viewer's antialias setting: tests and software GL turn MSAA off for the canvas, so the projected
    // texture is drawn at 1x there too, keeping headless runs fast and low on memory.
    const antialias = renderer.getContext().getContextAttributes()?.antialias ?? false;
    const maxSamples = antialias ? (caps.maxSamples ?? 4) : 0;
    const size = planarTargetSize(bounds, Math.min(caps.maxTextureSize, maxRenderbuffer), maxSamples);
    if (
      !planarTarget ||
      !planarSizeInfo ||
      planarSizeInfo.width !== size.width ||
      planarSizeInfo.height !== size.height ||
      planarSizeInfo.samples !== size.samples
    ) {
      planarTarget?.dispose();
      planarSizeInfo = size;
      planarTarget = new THREE.WebGLRenderTarget(size.width, size.height, {
        format: THREE.RedFormat,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer: false,
        stencilBuffer: false,
        samples: size.samples,
      });
      planarTarget.texture.name = "elmstead-sun-planar-ground-shadow";
      planarTarget.texture.generateMipmaps = false;
      planarTarget.texture.colorSpace = THREE.NoColorSpace;
    }
    return planarTarget;
  }

  function disposePlanar(): void {
    groundShadowUniforms.on.value = 0;
    groundShadowUniforms.map.value = null;
    planarTarget?.dispose();
    planarTarget = null;
    planarSizeInfo = null;
    planarScene.clear();
    planarDirty = true;
  }

  function disposePlanarMaterials(): void {
    for (const material of planarMaterials.values()) material.dispose();
    planarMaterials.clear();
    planarSkip?.dispose();
    planarSkip = null;
  }

  /**
   * Draw the projected ground-shadow texture: every caster's triangles flattened along the sun onto the ground
   * plane and rasterised into the ground bounds, MAX-blended and multisampled. Drawn only when the planar dirty
   * flag is set (sun/scene/ground changes), not per frame.
   */
  function renderPlanarShadow(): void {
    if (!active || !modelBox || !planarDirty || !light.visible || !ground) return;
    const value = host.sun();
    if (value === null) return;
    const bounds: PlanarBounds = { minX: ground.minX, minY: ground.minY, maxX: ground.maxX, maxY: ground.maxY };
    if (!(bounds.maxX > bounds.minX) || !(bounds.maxY > bounds.minY)) {
      disposePlanar();
      planarDirty = false; // nothing to draw until a valid ground arrives (which invalidates)
      return;
    }
    planarDirty = false;
    const renderer = host.renderer.three;
    host.scene.updateMatrixWorld();
    light.updateMatrixWorld(true);
    light.target.updateMatrixWorld(true);
    light.shadow.updateMatrices(light);
    const direction = sunDirection(value, host.northAngle());
    planarUniforms.sun.value.set(direction.x, direction.y, direction.z);
    planarUniforms.groundY.value = host.groundY();
    groundShadowUniforms.bounds.value.set(bounds.minX, bounds.minY, bounds.maxX, bounds.maxY);
    const target = ensurePlanarTarget(bounds);
    buildPlanarScene();
    updatePlanarClipUniforms();

    const previousTarget = renderer.getRenderTarget();
    const previousAutoClear = renderer.autoClear;
    const previousClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(fadeClearColour);
    const previousShadowEnabled = renderer.shadowMap.enabled;
    const previousNeedsShadow = renderer.shadowMap.needsUpdate;
    const previousGlobalPlanes = renderer.clippingPlanes;
    renderer.clippingPlanes = [];
    renderer.autoClear = true;
    renderer.shadowMap.enabled = false;
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 1);
      renderer.render(planarScene, light.shadow.camera);
    } finally {
      renderer.clippingPlanes = previousGlobalPlanes;
      renderer.shadowMap.enabled = previousShadowEnabled;
      renderer.shadowMap.needsUpdate = previousNeedsShadow;
      renderer.setClearColor(fadeClearColour, previousClearAlpha);
      renderer.autoClear = previousAutoClear;
      renderer.setRenderTarget(previousTarget);
    }
    groundShadowUniforms.map.value = target.texture;
    groundShadowUniforms.on.value = 1;
    planarPasses++;
  }

  function ensureFadeTarget(): THREE.WebGLRenderTarget {
    const edge = Math.max(64, Math.min(FADE_MAP, host.renderer.three.capabilities.maxTextureSize));
    if (!fadeTarget) {
      fadeTarget = new THREE.WebGLRenderTarget(edge, edge, {
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer: true,
        stencilBuffer: false,
      });
      fadeTarget.texture.name = "elmstead-sun-caster-fade";
      fadeTarget.texture.generateMipmaps = false;
    } else if (fadeTarget.width !== edge || fadeTarget.height !== edge) {
      fadeTarget.setSize(edge, edge);
    }
    return fadeTarget;
  }

  function disposeFade(): void {
    shadowCasterFade.on.value = 0;
    shadowCasterFade.map.value = null;
    fadeTarget?.dispose();
    fadeTarget = null;
    fadeScene.clear();
    ghostTarget?.dispose();
    ghostTarget = null;
    ghostScene.clear();
    ghostDirty = true;
    fadeDirty = true;
    ghostDirty = true;
  }

  function disposeFadeMaterials(): void {
    for (const material of fadeMaterials.values()) material.dispose();
    fadeMaterials.clear();
    fadeSkip?.dispose();
    fadeSkip = null;
    ghostMaterial.dispose();
  }

  /**
   * Draw the caster-fade map when the shadow map is due an update, from the shadow camera and over the same casters,
   * so a receiver reading the shadow at a texel reads the fade of the caster that put that shadow there. Runs before
   * the frame's own draws; the shadow map itself is rendered later, by three.js, from the same camera pose.
   */
  function renderShadowCasters(): void {
    if (!active || !modelBox || !light.visible) return;
    if (!fadeDirty) {
      renderPlanarShadow();
      return;
    }
    fadeDirty = false;
    const renderer = host.renderer.three;
    host.scene.updateMatrixWorld();
    light.updateMatrixWorld(true);
    light.target.updateMatrixWorld(true);
    light.shadow.updateMatrices(light);
    const target = ensureFadeTarget();
    buildFadeScene();

    const previousTarget = renderer.getRenderTarget();
    const previousAutoClear = renderer.autoClear;
    const previousClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(fadeClearColour);
    const previousShadowEnabled = renderer.shadowMap.enabled;
    const previousNeedsShadow = renderer.shadowMap.needsUpdate;
    const previousGlobalPlanes = renderer.clippingPlanes;
    // The shadow pass ignores the global section planes and clips each caster by its own, so the fade pass does too.
    renderer.clippingPlanes = [];
    renderer.autoClear = true;
    renderer.shadowMap.enabled = false; // this is not the frame draw, and must not consume the shadow map's pending update
    try {
      renderer.setRenderTarget(target);
      // Cleared black: an empty texel holds no caster (blue 0) and its red stays low, so linear filtering at a
      // caster's edge does not blend a spurious high fade into it.
      renderer.setClearColor(0x000000, 1);
      renderer.render(fadeScene, light.shadow.camera);
    } finally {
      renderer.clippingPlanes = previousGlobalPlanes;
      renderer.shadowMap.enabled = previousShadowEnabled;
      renderer.shadowMap.needsUpdate = previousNeedsShadow;
      renderer.setClearColor(fadeClearColour, previousClearAlpha);
      renderer.autoClear = previousAutoClear;
      renderer.setRenderTarget(previousTarget);
    }
    shadowCasterFade.map.value = target.texture;
    shadowCasterFade.on.value = 1;
    renderPlanarShadow();
  }

  /** Whether any of a mesh's materials is a fading context material. */
  function isFadingMesh(mesh: THREE.Mesh): boolean {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    return materials.some((m) => fadeOfMaterialId(m.userData?.customId) !== null);
  }

  /** Fill the ghost scene with a stand-in mesh for every visible fading context mesh in the scene. */
  function buildGhostScene(): void {
    ghostScene.clear();
    const visit = (object: THREE.Object3D): void => {
      if (!object.visible) return;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && isFadingMesh(mesh)) {
        const stand = new THREE.Mesh(mesh.geometry, ghostMaterial);
        stand.matrixAutoUpdate = false;
        stand.matrix.copy(mesh.matrixWorld);
        stand.matrixWorld.copy(mesh.matrixWorld);
        stand.frustumCulled = false;
        ghostScene.add(stand);
      }
      for (const child of object.children) visit(child);
    };
    visit(host.scene);
    ghostDirty = false;
  }

  /**
   * Render the fading context models' nearest depth from the viewer's camera into the ghost mask. The Drawing styles'
   * ground shadow overlay compares it with the ground point and drops the shadow where a fading model is in front of
   * the ground, so no shadow is drawn through a fading model's translucent volume.
   */
  function ghostMask(camera: THREE.Camera): THREE.Texture | null {
    if (!active) return null;
    if (ghostDirty) {
      host.scene.updateMatrixWorld();
      buildGhostScene();
    }
    if (ghostScene.children.length === 0) return null;
    const renderer = host.renderer.three;
    renderer.getDrawingBufferSize(ghostSize);
    const width = Math.max(1, Math.floor(ghostSize.x));
    const height = Math.max(1, Math.floor(ghostSize.y));
    if (!ghostTarget) {
      ghostTarget = new THREE.WebGLRenderTarget(width, height, {
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer: true,
        stencilBuffer: false,
      });
      ghostTarget.texture.name = "elmstead-sun-ghost-mask";
      ghostTarget.texture.generateMipmaps = false;
      const depth = new THREE.DepthTexture(width, height);
      depth.format = THREE.DepthFormat;
      depth.type = THREE.UnsignedIntType;
      ghostTarget.depthTexture = depth;
    } else if (ghostTarget.width !== width || ghostTarget.height !== height) {
      ghostTarget.setSize(width, height);
      const depth = ghostTarget.depthTexture;
      if (depth) {
        depth.image.width = width;
        depth.image.height = height;
        depth.needsUpdate = true;
      }
    }

    const previousTarget = renderer.getRenderTarget();
    const previousAutoClear = renderer.autoClear;
    const previousClearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(ghostClearColour);
    const previousShadowEnabled = renderer.shadowMap.enabled;
    const previousNeedsShadow = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.enabled = false;
    renderer.autoClear = true;
    try {
      renderer.setRenderTarget(ghostTarget);
      renderer.render(ghostScene, camera);
    } finally {
      renderer.shadowMap.enabled = previousShadowEnabled;
      renderer.shadowMap.needsUpdate = previousNeedsShadow;
      renderer.setClearColor(ghostClearColour, previousClearAlpha);
      renderer.autoClear = previousAutoClear;
      renderer.setRenderTarget(previousTarget);
    }
    return ghostTarget.depthTexture ?? null;
  }

  /**
   * The hidden units' proxy casters. Each unit's item geometry is merged into one world-space mesh
   * on `PROXY_LAYER`, which the picture never draws but the shadow camera does, so a hidden storey
   * keeps casting the sun's shadow. The material is shared: only the shadow pass reads it.
   */
  const proxyMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const proxies = new Map<string, { mesh: THREE.Mesh; geometry: THREE.BufferGeometry }>();
  /** Glazing items left out of each proxy, so the tests can see the filter matched. */
  const proxyGlazing = new Map<string, number>();
  /** Structural members left out of each proxy; see `hiddenStructure`. */
  const proxyStructure = new Map<string, number>();
  /** External ground items left out of each proxy; ground never casts. */
  const proxyGround = new Map<string, number>();
  /** The unit's item list when its proxy was built, so a furniture toggle rebuilds a hidden storey's proxy. */
  const proxyItems = new Map<string, string>();
  /** Triangles left out of each proxy because they lie outside their item's bounds. */
  const proxyOutside = new Map<string, number>();
  /** The units each model of the shown stack hides, which is each model's own storey selection. */
  const hidden = new Map<FragmentsModel, readonly HiddenUnit[]>();
  /** A proxy's key: unit ids repeat across the models of a stack. */
  const proxyKey = (model: FragmentsModel, id: string) => `${model.modelId}|${id}`;
  /** The newest proxy build; a build whose number is stale is dropped rather than added. */
  let proxyBuild = 0;
  // The shadow camera tests objects against its own layers, so enabling layer 1 includes the
  // proxies in the shadow map; the camera on layer 0 still never draws them.
  light.shadow.camera.layers.enable(PROXY_LAYER);

  function disposeProxy(id: string): void {
    const proxy = proxies.get(id);
    if (!proxy) return;
    host.scene.remove(proxy.mesh);
    proxy.geometry.dispose();
    proxies.delete(id);
    proxyGlazing.delete(id);
    proxyStructure.delete(id);
    proxyGround.delete(id);
    proxyOutside.delete(id);
    proxyItems.delete(id);
  }

  function disposeProxies(): void {
    for (const id of [...proxies.keys()]) disposeProxy(id);
  }

  /**
   * One item's geometry, in world space; only what a depth pass needs. When `within` is given, the
   * triangles outside that box are dropped: a few items pack several stray instance copies into one
   * mesh, and those copies would cast bars that the model itself does not contain.
   */
  function geometryOf(data: MeshData, within?: THREE.Box3): { geometry: THREE.BufferGeometry | null; pruned: number } {
    if (!data.positions || !data.indices) return { geometry: null, pruned: 0 };
    const positions = data.positions instanceof Float64Array ? Float32Array.from(data.positions) : data.positions;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geometry.applyMatrix4(data.transform);
    if (!within) return { geometry, pruned: 0 };
    geometry.computeBoundingBox();
    if (geometry.boundingBox && !geometry.boundingBox.intersectsBox(within)) {
      const pruned = data.indices.length / 3;
      geometry.dispose();
      return { geometry: null, pruned };
    }
    const index = geometry.getIndex()!;
    const position = geometry.getAttribute("position") as THREE.BufferAttribute;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const triangle = new THREE.Box3();
    const keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const ia = index.getX(i);
      const ib = index.getX(i + 1);
      const ic = index.getX(i + 2);
      a.fromBufferAttribute(position, ia);
      b.fromBufferAttribute(position, ib);
      c.fromBufferAttribute(position, ic);
      triangle.makeEmpty();
      triangle.expandByPoint(a);
      triangle.expandByPoint(b);
      triangle.expandByPoint(c);
      if (triangle.intersectsBox(within)) keep.push(ia, ib, ic);
    }
    const pruned = (data.indices.length - keep.length) / 3;
    if (keep.length === 0) {
      geometry.dispose();
      return { geometry: null, pruned };
    }
    if (keep.length < index.count) geometry.setIndex(keep);
    return { geometry, pruned };
  }

  /**
   * The hidden items the proxies leave out, by style kind. Glazing lets sunlight through, like
   * visible glazing. Structural members come back as a displaced instance copy (the same fault as the
   * stray copies `geometryOf` clips), so casting one puts a detached bar on the ground; they sit
   * inside the roof and walls that already give the hidden storey its silhouette.
   */
  async function skippedItems(
    model: FragmentsModel,
    localIds: number[],
  ): Promise<{ glazing: Set<number>; structure: Set<number>; ground: Set<number> }> {
    const glazing = new Set<number>();
    const structure = new Set<number>();
    const ground = new Set<number>();
    const groups = await model.getItemsMaterialDefinition(localIds);
    for (const { definition, localIds: ids } of groups) {
      const kind = styleOfColour(definition.color);
      if (kind === "glazing") for (const id of ids) glazing.add(id);
      else if (kind === "structure") for (const id of ids) structure.add(id);
      else if (kind === "ground" || kind === "grass" || kind === "soil" || kind === "terrain")
        for (const id of ids) ground.add(id);
    }
    return { glazing, structure, ground };
  }

  /**
   * Build shadow-only proxies for the hidden units that do not have one yet, and drop the ones that
   * became shown. Runs after every settled storey selection; a newer selection (or a model change,
   * or the sun going off) supersedes a build still in flight.
   */
  async function buildProxies(): Promise<void> {
    const build = ++proxyBuild;
    if (!active) return;
    const wanted = new Map<string, { model: FragmentsModel; unit: HiddenUnit }>();
    for (const [model, units] of hidden)
      for (const unit of units) if (unit.items.length > 0) wanted.set(proxyKey(model, unit.id), { model, unit });
    let changed = false;
    for (const key of [...proxies.keys()]) {
      if (!wanted.has(key)) {
        disposeProxy(key);
        changed = true;
        continue;
      }
      const items = wanted.get(key)!.unit.items.join(",");
      if (proxyItems.get(key) !== items) {
        disposeProxy(key);
        changed = true;
      }
    }
    if (changed) invalidate(); // a proxy that became shown or changed its items must leave the shadow map
    const before = proxies.size;
    const missing = [...wanted].filter(([key]) => !proxies.has(key));
    for (const model of new Set(missing.map(([, w]) => w.model))) {
      const mine = missing.filter(([, w]) => w.model === model).map(([key, w]) => ({ key, unit: w.unit }));
      await buildModelProxies(model, build, mine);
    }
    if (proxies.size !== before) invalidate(); // only a new hidden-storey proxy changes the casters
  }

  /** The proxies for the hidden units of one model, as one build's part. */
  async function buildModelProxies(
    model: FragmentsModel,
    build: number,
    missing: { key: string; unit: HiddenUnit }[],
  ): Promise<void> {
    const localIds = missing.flatMap(({ unit }) => [...unit.items]);
    let data: MeshData[][];
    let skipped: { glazing: Set<number>; structure: Set<number>; ground: Set<number> };
    let boxes: THREE.Box3[];
    try {
      [data, skipped, boxes] = await Promise.all([
        model.getItemsGeometry(localIds),
        skippedItems(model, localIds),
        model.getBoxes(localIds),
      ]);
    } catch {
      return; // a model that cannot hand over its geometry simply casts nothing extra
    }
    if (build !== proxyBuild || !active || !hidden.has(model)) return;
    const byItem = new Map<number, MeshData[]>();
    localIds.forEach((id, i) => byItem.set(id, data[i] ?? []));
    const boxOf = new Map<number, THREE.Box3>();
    localIds.forEach((id, i) => {
      const box = boxes[i];
      if (box) boxOf.set(id, box.clone().expandByScalar(0.5));
    });
    for (const { key, unit } of missing) {
      const parts: THREE.BufferGeometry[] = [];
      let skippedGlazing = 0;
      let skippedStructure = 0;
      let skippedGround = 0;
      let skippedOutside = 0;
      for (const item of unit.items) {
        if (skipped.glazing.has(item)) {
          skippedGlazing++;
          continue;
        }
        if (skipped.structure.has(item)) {
          skippedStructure++;
          continue;
        }
        if (skipped.ground.has(item)) {
          skippedGround++;
          continue;
        }
        const itemBox = boxOf.get(item);
        const itemParts: THREE.BufferGeometry[] = [];
        let pruned = 0;
        for (const mesh of byItem.get(item) ?? []) {
          const result = geometryOf(mesh, itemBox);
          pruned += result.pruned;
          if (result.geometry) itemParts.push(result.geometry);
        }
        skippedOutside += pruned;
        if (pruned > 0) {
          // Some items pack stray, instanced copies of their geometry that the renderer never
          // draws. A hidden unit simply leaves such trim items out of its shadow rather than
          // casting copies that are not part of the building.
          for (const part of itemParts) part.dispose();
        } else {
          parts.push(...itemParts);
        }
      }
      if (parts.length === 0) continue;
      const merged = parts.length === 1 ? parts[0]! : mergeGeometries(parts, false);
      if (parts.length > 1) for (const part of parts) part.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, proxyMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false; // the shadow camera covers the whole model
      mesh.layers.set(PROXY_LAYER);
      mesh.matrixAutoUpdate = false; // the geometry is already in world space
      mesh.updateMatrix();
      mesh.raycast = () => {}; // never picked, even by a scene-wide raycast
      mesh.userData.elmsteadSunProxy = true;
      host.scene.add(mesh);
      proxies.set(key, { mesh, geometry: merged });
      proxyGlazing.set(key, skippedGlazing);
      proxyStructure.set(key, skippedStructure);
      proxyGround.set(key, skippedGround);
      proxyOutside.set(key, skippedOutside);
      proxyItems.set(key, unit.items.join(","));
    }
  }

  /** What the shadow camera and the ground decal must cover. */
  interface SunField {
    /** The sphere the shadow camera covers: the model and the whole decal. */
    sphere: THREE.Sphere;
    /** The decal's plane half-size, in scene metres. */
    decalRadius: number;
    /** The decal's centre on the ground, x and z. */
    decalCenter: THREE.Vector2;
    /** Where the decal's soft edge starts, as a fraction of `decalRadius`. */
    fade: number;
    /** The ground's top face, in scene metres. */
    groundY: number;
  }

  /**
   * The field the shadow camera and the decal cover: the model, plus the longest its shadow gets at
   * this slider value. The lower the sun, the longer the shadow: height / tan(elevation).
   */
  function field(box: THREE.Box3, value: number): SunField {
    const groundY = host.groundY();
    const height = Math.max(box.max.y - groundY, 1);
    const reach = height / Math.tan((sunElevation(value) * Math.PI) / 180);
    const halfX = (box.max.x - box.min.x) / 2;
    const halfZ = (box.max.z - box.min.z) / 2;
    // A corner's shadow reaches the footprint's diagonal plus the sun's reach. Size the disc from
    // that, not the wider side, so the shadow along a diagonal is neither cut nor faded.
    const spread = Math.hypot(halfX, halfZ) + reach;
    const decalRadius = spread + DECAL_MARGIN;
    const center = box.getCenter(new THREE.Vector3());
    const vertical = Math.max(center.y - Math.min(box.min.y, groundY), box.max.y - center.y) + DECAL_MARGIN;
    return {
      sphere: new THREE.Sphere(center, Math.hypot(decalRadius, vertical)),
      decalRadius,
      decalCenter: new THREE.Vector2(center.x, center.z),
      fade: spread / decalRadius, // the soft edge starts where the shadow ends
      groundY,
    };
  }

  /** Put the decal on the ground and give the shader its centre, radius and soft edge. */
  function placeDecal(f: SunField): void {
    decal.position.set(0, f.groundY + 0.005, 0);
    decalUniforms.center.value.copy(f.decalCenter);
    decalUniforms.radius.value = f.decalRadius;
    decalUniforms.fade.value = f.fade;
  }

  /**
   * Take the model's ground surface: shape the decal from its polygons and rasterize the mask the
   * screen-space pass samples. `null` leaves nothing to shade, so the ground shadow disappears.
   */
  function setGround(surface: GroundSurface | null): void {
    ground = surface;
    if (!surface) disposePlanar();
    decal.geometry.dispose();
    decal.geometry = surface ? groundDecalGeometry(surface) : new THREE.BufferGeometry();
    groundTexture?.dispose();
    groundTexture = surface
      ? groundMaskTexture(
          groundCoverageMask(
            surface,
            Math.min(host.renderer.three.capabilities.maxTextureSize, groundMaskSize(surface)),
          ),
        )
      : null;
    if (modelBox && !modelBox.isEmpty()) placeDecal(field(modelBox, host.sun() ?? SUN_DEFAULT));
    decal.visible = ground !== null && modelBox !== null && !isPostProcessed(host.style());
    invalidate();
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
      for (const m of attachedAll()) for (const [, mesh] of m.tiles) clip(mesh.material);
    }
    fill.visible = true;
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
    proxyBuild++; // a build still in flight belongs to the sun that just went off
    disposeProxies();
    fill.visible = false;
    light.visible = false;
    light.castShadow = false;
    decal.visible = false;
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
    disposeFade();
    disposePlanar();
    lastApplyKey = "off";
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

  function positionLight(value: number, sphere: THREE.Sphere): void {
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

  async function apply(): Promise<void> {
    const value = host.sun();
    if (value === null) {
      deactivate();
      return;
    }
    activate();
    if (modelBox) {
      const f = field(modelBox, value);
      placeDecal(f);
      fitCamera(f.sphere);
      positionLight(value, f.sphere);
    } else {
      light.visible = false;
    }
    decal.visible = modelBox !== null && ground !== null && !isPostProcessed(host.style());
    await buildProxies(); // a load, snapshot or sun toggle is not ready until the hidden casters are
    // A style switch or Transparency toggle re-applies the sun without changing the casters' projection; only a
    // changed sun, north angle, ground level or model extent needs the projected ground shadow redrawn.
    const key =
      value === null
        ? "off"
        : `${value}|${host.northAngle()}|${host.groundY()}|${modelBox ? `${modelBox.min.x},${modelBox.min.y},${modelBox.min.z},${modelBox.max.x},${modelBox.max.y},${modelBox.max.z}` : ""}`;
    const planar = key !== lastApplyKey;
    lastApplyKey = key;
    stale(planar);
  }

  function fit(box: THREE.Box3): void {
    modelBox = box.clone();
    if (!modelBox.isEmpty()) {
      const f = field(modelBox, host.sun() ?? SUN_DEFAULT);
      placeDecal(f);
      fitCamera(f.sphere);
    }
    if (active) void apply();
  }

  function mark(mesh: THREE.Mesh): void {
    const kind = shellKind(mesh);
    if (kind === undefined) return; // lines, outlines and effects are not shell geometry
    // Glazing lets sunlight through; the external ground (terrain, ground, grass and soil slabs)
    // receives but has nothing to cast onto.
    const casts = kind !== "glazing" && kind !== "ground" && kind !== "grass" && kind !== "soil" && kind !== "terrain";
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    if (active) {
      clip(mesh.material);
      invalidate(); // a tile that arrives after load must enter the shadow map before the next frame
    }
  }

  /** The style kind of a tile's shell material, or undefined when the tile has none. */
  function shellKind(mesh: THREE.Mesh): string | undefined {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const shell = materials.find((m): m is THREE.MeshLambertMaterial => m instanceof THREE.MeshLambertMaterial);
    return shell ? styleOfColour(shell.color) : undefined;
  }

  function attach(model: FragmentsModel | null, layers: readonly FragmentsModel[] = []): void {
    const next = model ? [model, ...layers] : [];
    if (model === attached && next.length === attachedAll().length && next.every((m) => onTiles.has(m))) return;
    const kept = new Set(next);
    for (const [m, handler] of onTiles) {
      m.tiles.onItemSet.remove(handler);
      // A model leaving the shown set may stay resident and come back as a Diff ghost: it must not keep
      // the caster flags mark() gave it as the shown model.
      if (!kept.has(m))
        for (const [, mesh] of m.tiles) {
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        }
    }
    onTiles.clear();
    attached = model;
    attachedLayers = [...layers];
    // The proxies' local ids belong to their model, so they cannot outlive it.
    for (const m of [...hidden.keys()]) {
      if (next.includes(m)) continue;
      hidden.delete(m);
      proxyBuild++;
      for (const key of [...proxies.keys()]) if (key.startsWith(`${m.modelId}|`)) disposeProxy(key);
    }
    for (const m of next) {
      for (const [, mesh] of m.tiles) mark(mesh); // tiles made before the rig attached
      const handler = (event: { value: THREE.Mesh }) => mark(event.value);
      onTiles.set(m, handler);
      m.tiles.onItemSet.add(handler);
    }
  }

  let contextHooks: { model: FragmentsModel; onTile: (event: { value: THREE.Mesh }) => void }[] = [];

  function markContext(mesh: THREE.Mesh): void {
    // The grey highlight replaces the shell materials, so there is no style kind to read: every
    // solid tile of a context model casts.
    if (!mesh.isMesh) return;
    // A fading model casts too: it is still a building that blocks the sun, and the caster-fade map thins its shadow
    // as the model fades, so no shadow stands where the model has gone.
    mesh.castShadow = true;
    mesh.receiveShadow = true; // shadows fall on the neighbour too: its own, and the shown model's
    if (active) {
      clip(mesh.material);
      invalidate();
    }
  }

  function attachContext(models: readonly FragmentsModel[]): void {
    const kept = new Set(models);
    for (const { model, onTile: hook } of contextHooks) {
      model.tiles.onItemSet.remove(hook);
      if (!kept.has(model))
        for (const [, mesh] of model.tiles) {
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        }
    }
    contextHooks = [];
    for (const model of models) {
      for (const [, mesh] of model.tiles) markContext(mesh);
      const hook = (event: { value: THREE.Mesh }) => markContext(event.value);
      model.tiles.onItemSet.add(hook);
      contextHooks.push({ model, onTile: hook });
    }
    invalidate();
  }

  function setHiddenUnits(model: FragmentsModel | null, units: readonly HiddenUnit[]): Promise<void> {
    if (model === null) {
      hidden.clear();
      proxyBuild++;
      disposeProxies();
      return Promise.resolve();
    }
    hidden.set(model, units);
    return buildProxies();
  }

  function stale(planar: boolean): void {
    if (!active) return;
    fadeDirty = true;
    ghostDirty = true;
    if (planar) planarDirty = true;
    host.renderer.three.shadowMap.needsUpdate = true;
  }

  function invalidate(): void {
    stale(true);
  }

  /** The projected ground shadow and ground coverage the effect styles composite after their picture. */
  function shadowState(): SunShadow | null {
    const value = host.sun();
    const groundShadow = groundShadowUniforms.on.value > 0.5 ? groundShadowUniforms.map.value : null;
    if (!active || !modelBox || value === null || !groundShadow) return null;
    const f = field(modelBox, value);
    return {
      groundShadow,
      groundY: f.groundY,
      centre: f.decalCenter,
      radiusWorld: f.decalRadius,
      fade: f.fade,
      opacity: DECAL_OPACITY,
      mask:
        ground && groundTexture
          ? {
              texture: groundTexture,
              minX: ground.minX,
              minY: ground.minY,
              maxX: ground.maxX,
              maxY: ground.maxY,
            }
          : null,
    };
  }

  function reapply(): void {
    if (!active) return;
    light.shadow.map?.dispose();
    light.shadow.map = null;
    disposeFade();
    disposePlanar();
    disposeFadeMaterials();
    disposePlanarMaterials();
    lastApplyKey = "";
    configureShadows();
    if (modelBox) fitCamera(field(modelBox, host.sun() ?? SUN_DEFAULT).sphere);
    void apply();
    host.renderer.needsUpdate = true; // the new renderer has not drawn this scene yet
  }

  function info(): SunInfo {
    let casters = 0;
    let receivers = 0;
    let glazing = 0;
    let glazingCasters = 0;
    let grass = 0;
    let grassCasters = 0;
    let soil = 0;
    let soilCasters = 0;
    {
      for (const [, mesh] of attachedAll().flatMap((m) => [...m.tiles])) {
        if (mesh.castShadow) casters++;
        if (mesh.receiveShadow) receivers++;
        if (shellKind(mesh) === "glazing") {
          glazing++;
          if (mesh.castShadow) glazingCasters++;
        }
        if (shellKind(mesh) === "grass") {
          grass++;
          if (mesh.castShadow) grassCasters++;
        }
        if (shellKind(mesh) === "soil") {
          soil++;
          if (mesh.castShadow) soilCasters++;
        }
      }
    }
    let contextCasters = 0;
    for (const { model } of contextHooks) for (const [, mesh] of model.tiles) if (mesh.castShadow) contextCasters++;
    const inModel = new Set<THREE.Object3D>();
    for (const m of attachedAll()) m.object.traverse((o) => inModel.add(o));
    let overlays = 0;
    host.scene.traverse((o) => {
      if (inModel.has(o) || (o as THREE.Light).isLight) return; // our own light casts, deliberately
      if (o.userData?.elmsteadShadowReceiver === true) return; // the decal and the plan fills
      if (o.userData?.elmsteadSunProxy === true) return; // hidden-unit casters, counted below
      if ((o as THREE.Mesh).castShadow || (o as THREE.Mesh).receiveShadow) overlays++;
    });
    let hiddenCasters = 0;
    let hiddenTriangles = 0;
    let hiddenGlazing = 0;
    let hiddenStructure = 0;
    let hiddenGround = 0;
    let hiddenOutside = 0;
    for (const { geometry } of proxies.values()) {
      hiddenCasters++;
      hiddenTriangles += (geometry.index?.count ?? 0) / 3;
    }
    for (const count of proxyGlazing.values()) hiddenGlazing += count;
    for (const count of proxyStructure.values()) hiddenStructure += count;
    for (const count of proxyGround.values()) hiddenGround += count;
    for (const count of proxyOutside.values()) hiddenOutside += count;
    const camera = light.shadow.camera;
    return {
      active,
      value: host.sun(),
      bounds: modelBox ? { radius: camera.right, near: camera.near, far: camera.far } : null,
      casters,
      contextCasters,
      receivers,
      overlays,
      glazing,
      glazingCasters,
      grass,
      grassCasters,
      soil,
      soilCasters,
      hiddenCasters,
      hiddenTriangles,
      hiddenGlazing,
      hiddenStructure,
      hiddenGround,
      hiddenOutside,
      bounce: fill.visible ? fill.intensity : 0,
      shadowFade: shadowCasterFade.on.value > 0.5,
      planarShadow: planarTarget !== null && groundShadowUniforms.on.value > 0.5,
      planarPasses,
      planarSize: planarSizeInfo ? { ...planarSizeInfo } : null,
    };
  }

  /** OBC replaces the renderer on `webglcontextrestored`; its replacement loses the clipping and shadow settings. */
  const onRestored = () => reapply();
  host.canvas.addEventListener("webglcontextrestored", onRestored);

  function dispose(): void {
    deactivate();
    attach(null);
    attachContext([]);
    disposeProxies();
    disposeFade();
    disposePlanar();
    disposeFadeMaterials();
    disposePlanarMaterials();
    proxyMaterial.dispose();
    host.canvas.removeEventListener("webglcontextrestored", onRestored);
    host.scene.remove(decal);
    decal.geometry.dispose();
    decalMaterial.dispose();
    groundTexture?.dispose();
    groundTexture = null;
    ground = null;
    host.scene.remove(light.target);
    host.scene.remove(fill);
    fill.dispose();
    host.scene.remove(light);
    light.dispose();
  }

  return {
    enabled: () => active && modelBox !== null,
    apply,
    fit,
    setGround,
    attach,
    attachContext,
    setHiddenUnits,
    renderShadowCasters,
    ghostMask,
    patchMaterial: (material) => active && clip(material),
    invalidate,
    shadowState,
    reapply,
    info,
    dispose,
  };
}
