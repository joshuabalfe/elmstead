/**
 * The viewer's renderer: That Open's `SimpleRenderer`, plus a style's screen-space effect.
 *
 * With no effect (the `plan` and `ifc` styles) `update()` is the base class's, a direct
 * `renderer.render(scene, camera)`, so those styles draw exactly as they did before effects existed.
 * With an effect the frame is drawn in two stages:
 *
 * 1. the building, with every overlay hidden, through an `EffectComposer`: any passes the effect runs
 *    before the scene is drawn, a `RenderPass`, the effect's passes, then an `OutputPass` for the
 *    screen's colour space and tone mapping;
 * 2. the overlays (labels, dimensions, constraint and measure drawings; see overlay-mark.ts) straight
 *    onto the canvas over that result, with the depth buffer cleared so the building's depth cannot
 *    hide them and nothing the effect did can blur or tint them.
 *
 * The composer is made on the first frame an effect draws, follows the renderer's size and pixel
 * ratio, and is disposed with its render targets and passes when the effect changes or the renderer
 * is disposed.
 *
 * While the camera moves the effect draws at a lower pixel ratio (MOVING_PIXEL_RATIO), and at the
 * display's once the camera has been still for SETTLE_MS. A pan or an orbit changes the picture every
 * frame anyway, so softer pixels cost little there, and an effect's cost follows its pixel count. The
 * frames are redrawn when due, so the sharp picture arrives by itself.
 *
 * A tick draws only when the picture can have changed. OBC calls `update()` every animation frame, and
 * its default draws each time; here a tick is skipped when none of these is so: the frame's fingerprint
 * (frame-signature.ts: the camera, the scene graph, the renderer's size and clipping) differs from the
 * one last drawn; `invalidate()` opened a window (the engine does for input, calls into the viewer's API
 * and Fragments' streaming, which the fingerprint cannot see); `needsUpdate` is set (`requestDraw()`: the
 * engine does when Fragments applies an update to a model and when a change is applied); the sharp frame
 * after motion is owed; or the optional heartbeat has come round. The heartbeat is off: a viewer at rest
 * draws nothing. Set `?heartbeat=<ms>` to redraw that often whatever else, as a net under a change nothing
 * above saw (it would show within that time instead of staying stale).
 */
import * as OBC from "@thatopen/components";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import type { EffectContext, StyleEffect } from "./effects/types.js";
import { firstDifference, FrameSignature } from "./frame-signature.js";
import { isOverlay } from "./overlay-mark.js";
import type { SunShadow } from "./sun.js";

/** Why a tick drew a frame instead of being skipped. */
export type DrawReason = "always" | "request" | "window" | "heartbeat" | "sharp" | "changed";
const REASONS: readonly DrawReason[] = ["always", "request", "window", "heartbeat", "sharp", "changed"];

/** The context the renderer keeps up to date for the effect. */
type LiveContext = { -readonly [K in keyof EffectContext]: EffectContext[K] };

/** MSAA samples for the composer's targets when the canvas itself is antialiased. */
const SAMPLES = 4;

/**
 * The most device pixels per CSS pixel an effect draws at while the camera moves. The display's own ratio
 * is capped at 2 (OBC's `SimpleRenderer`), so 2 is no reduction: the drop is there to opt into with
 * `?moving=<ratio>`. It first shipped on as 0.75, then 1.25 and 1.5, each softer than wanted.
 */
export const MOVING_PIXEL_RATIO = 2;

/** How long the camera must be still, in ms, before an effect draws at the display's pixel ratio again. */
export const SETTLE_MS = 150;

/** How long, in ms, `invalidate()` keeps the renderer drawing every tick by default. */
export const INVALIDATE_MS = 500;

/** How often, in ms, an idle renderer draws anyway. Infinity: never, so a viewer at rest draws nothing. */
export const HEARTBEAT_MS = Number.POSITIVE_INFINITY;

/**
 * The ground shadow the effect styles get after their picture: a screen-space overlay that
 * reconstructs the ground plane from the camera and the scene depth, rejects ground hidden behind
 * the building, and darkens it where the sun's shadow map says it is shadowed. It is drawn after the
 * style has finished, so it never enters the style's colour target: a style that draws its own
 * ground keeps it.
 */
/** How many fade lines the ground shadow overlay can measure its own ground's fade along; further lines are ignored. */
const MAX_OVERLAY_FADE_LINES = 8;

const GROUND_SHADOW_SHADER = {
  uniforms: {
    tDepth: { value: null },
    tShadow: { value: null },
    tShadowFade: { value: null },
    tGhostMask: { value: null },
    uGhostMaskOn: { value: 0 },
    tGroundMask: { value: null },
    uShadowFadeOn: { value: 0 },
    uFadeLineFrom: { value: Array.from({ length: MAX_OVERLAY_FADE_LINES }, () => new THREE.Vector2()) },
    uFadeLineDir: { value: Array.from({ length: MAX_OVERLAY_FADE_LINES }, () => new THREE.Vector2()) },
    uFadeLineLen2: { value: new Array<number>(MAX_OVERLAY_FADE_LINES).fill(0) },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uCameraWorld: { value: new THREE.Matrix4() },
    uShadowMapSize: { value: new THREE.Vector2(1, 1) },
    uShadowBias: { value: 0 },
    uShadowRadius: { value: 1 },
    uGroundY: { value: 0 },
    uGroundBounds: { value: new THREE.Vector4(0, 0, 1, 1) },
    uCentre: { value: new THREE.Vector2() },
    uRadius: { value: 1 },
    uFade: { value: 1 },
    uOpacity: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDepth;
    uniform sampler2DShadow tShadow;
    uniform sampler2D tShadowFade;
    uniform sampler2D tGhostMask;
    uniform float uGhostMaskOn;
    uniform sampler2D tGroundMask;
    uniform float uShadowFadeOn;
    uniform vec2 uFadeLineFrom[${MAX_OVERLAY_FADE_LINES}];
    uniform vec2 uFadeLineDir[${MAX_OVERLAY_FADE_LINES}];
    uniform float uFadeLineLen2[${MAX_OVERLAY_FADE_LINES}];
    uniform mat4 uShadowMatrix;
    uniform mat4 uProjectionInverse;
    uniform mat4 uCameraWorld;
    uniform vec2 uShadowMapSize;
    uniform float uShadowBias;
    uniform float uShadowRadius;
    uniform float uGroundY;
    uniform vec4 uGroundBounds;
    uniform vec2 uCentre;
    uniform float uRadius;
    uniform float uFade;
    uniform float uOpacity;
    varying vec2 vUv;

    // How much shadow the sun throws on a ground point: each PCF tap's shadow is weighted by how much of the caster
    // that tap landed on is left (red; blue 1 marks a caster there, and an empty or edge texel is no shadow). Pairing
    // the fade with the same taps keeps the shadow's soft edge from being left as a bright outline at a fading end.
    float shadowAmount(vec3 world) {
      vec4 shadowCoord = uShadowMatrix * vec4(world, 1.0);
      if (shadowCoord.x < 0.0 || shadowCoord.x > 1.0 || shadowCoord.y < 0.0 || shadowCoord.y > 1.0) return 0.0;
      float compare = shadowCoord.z - uShadowBias;
      vec2 texel = uShadowRadius / uShadowMapSize;
      // A deterministic 16-tap Vogel disk about one texel across: at the sun's lowest and high zoom, where one shadow-map
      // texel covers several screen pixels, a 3x3 box shows its texel steps along the shadow's edge; this disk smooths
      // the steps without blurring the edge wider than a texel, and keeps the picture reproducible (no per-pixel noise).
      float sum = 0.0;
      for (int i = 0; i < 16; i++) {
        float r = sqrt((float(i) + 0.5) / 16.0);
        float theta = float(i) * 2.399963229728653;
        vec2 uv = shadowCoord.xy + vec2(cos(theta), sin(theta)) * (r * 0.5) * texel;
        // The native depth texture compares with hardware bilinear PCF: reference <= stored is lit.
        float shade = 1.0 - texture(tShadow, vec3(uv, compare));
        // Only a fading caster's shadow is thinned; a solid caster's is left whole, so the face of the caster-fade
        // map's coarser texels never clips a solid shadow's soft edge.
        if (uShadowFadeOn > 0.5) {
          vec4 caster = texture2D(tShadowFade, uv);
          if (caster.g > 0.5) {
            float fade = caster.b > 0.5 ? caster.r : 0.0;
            // A fading caster's shadow also follows how much the ground itself is left along the same fade line, so a
            // shadow reaching into the fully faded ground is gone there even when a less faded part cast it.
            int line = int(floor(caster.a * 255.0 + 0.5)) - 1;
            if (line >= 0 && line < ${MAX_OVERLAY_FADE_LINES} && uFadeLineLen2[line] > 0.0) {
              vec2 p = world.xz;
              float t = clamp(dot(p - uFadeLineFrom[line], uFadeLineDir[line]) / uFadeLineLen2[line], 0.0, 1.0);
              float groundFade = 1.0 - t * t * (3.0 - 2.0 * t);
              fade = min(fade, groundFade);
            }
            fade *= smoothstep(0.3, 0.5, fade);
            shade *= fade;
          }
        }
        sum += shade;
      }
      return sum / 16.0;
    }

    void main() {
      vec2 ndc = vUv * 2.0 - 1.0;
      vec4 viewNear = uProjectionInverse * vec4(ndc, -1.0, 1.0);
      vec4 viewFar = uProjectionInverse * vec4(ndc, 1.0, 1.0);
      viewNear /= viewNear.w;
      viewFar /= viewFar.w;
      vec3 nearWorld = (uCameraWorld * viewNear).xyz;
      vec3 farWorld = (uCameraWorld * viewFar).xyz;
      float dy = farWorld.y - nearWorld.y;
      if (abs(dy) < 1e-6) { gl_FragColor = vec4(0.0); return; }
      float t = (uGroundY - nearWorld.y) / dy;
      if (t < 0.0 || t > 1.0) { gl_FragColor = vec4(0.0); return; }
      vec3 ground = mix(nearWorld, farWorld, t);

      // Hide the ground where the building (or anything else) is in front of it.
      float depth = texture2D(tDepth, vUv).r;
      vec4 viewPixel = uProjectionInverse * vec4(ndc, depth * 2.0 - 1.0, 1.0);
      viewPixel /= viewPixel.w;
      vec3 pixelWorld = (uCameraWorld * viewPixel).xyz;
      vec3 eye = uCameraWorld[3].xyz;
      if (depth < 1.0 && distance(pixelWorld, eye) < distance(ground, eye) - 0.02) {
        gl_FragColor = vec4(0.0);
        return;
      }
      // Fading context models write no scene depth, so the scene depth above cannot see them in front of the ground.
      // The ghost mask holds their nearest depth: where a fading model covers the ground (its walls, roofs or its flat
      // garden plates, which lie in the ground's own plane), no shadow is drawn there through its translucent volume,
      // so the ground shadow is not doubled with the surface's own shadow.
      if (uGhostMaskOn > 0.5) {
        float ghostDepth = texture2D(tGhostMask, vUv).r;
        if (ghostDepth < 1.0) {
          vec4 viewGhost = uProjectionInverse * vec4(ndc, ghostDepth * 2.0 - 1.0, 1.0);
          viewGhost /= viewGhost.w;
          vec3 ghostWorld = (uCameraWorld * viewGhost).xyz;
          if (distance(ghostWorld, eye) < distance(ground, eye) + 0.25) {
            gl_FragColor = vec4(0.0);
            return;
          }
        }
      }

      // Draw only where ground exists: a hole over a sunken area has no ground to shade, and a
      // cleared background (depth 1.0) says nothing about whether the ground is there.
      vec2 planMm = vec2(ground.x * 1000.0, -ground.z * 1000.0);
      vec2 maskUv = (planMm - uGroundBounds.xy) / (uGroundBounds.zw - uGroundBounds.xy);
      if (maskUv.x < 0.0 || maskUv.x > 1.0 || maskUv.y < 0.0 || maskUv.y > 1.0) {
        gl_FragColor = vec4(0.0);
        return;
      }
      if (texture2D(tGroundMask, maskUv).r < 0.5) {
        gl_FragColor = vec4(0.0);
        return;
      }

      float edge = 1.0 - smoothstep(uFade * uRadius, uRadius, length(ground.xz - uCentre));
      float dark = uOpacity * shadowAmount(ground) * edge;
      gl_FragColor = vec4(0.0, 0.0, 0.0, dark);
    }
  `,
};

export class StyledRenderer extends OBC.SimpleRenderer {
  private effect: StyleEffect | null = null;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private effectPasses: Pass[] = [];
  /** Passes the effect runs before the scene is drawn (see `createBeforePasses`). */
  private beforePasses: Pass[] = [];
  private output: OutputPass | null = null;
  /** The full-screen ground-shadow overlay drawn after the style's picture, and its little scene. */
  private shadowMaterial: THREE.ShaderMaterial | null = null;
  private shadowMesh: THREE.Mesh | null = null;
  private shadowScene: THREE.Scene | null = null;
  private shadowCamera: THREE.OrthographicCamera | null = null;
  private live: LiveContext | null = null;
  private warnedNoFloat = false;
  /** Whether the viewer's Transparency switch is on; the engine points this at its view state. */
  xray: () => boolean = () => false;
  /** The height of the ground's top face in scene metres, for effects that draw on it; the engine points this at the style's. */
  groundY: () => number = () => 0;
  /** The point the camera looks at, for effects that keep a size in proportion. */
  cameraTarget: () => THREE.Vector3 = () => new THREE.Vector3();
  /** The sun's shadow for the screen-space ground pass; null when the sun is off. */
  sunShadow: () => SunShadow | null = () => null;
  /** The fading context models' screen coverage as seen from `camera`; null when none are drawn. */
  sunGhostMask: (camera: THREE.Camera) => THREE.Texture | null = () => null;
  /**
   * Run just before a frame is drawn, before the scene's own render: the sun rig draws its caster-fade map here so
   * the shadow map and the fade map of a frame come from the same camera pose.
   */
  beforeDraw: () => void = () => {};
  /** Whether the sun is lit in this frame, so an effect can drop its own fake ground shade. */
  sunActive: () => boolean = () => false;
  /**
   * Whether the effect drops to MOVING_PIXEL_RATIO while the camera moves. The engine turns it off for
   * snapshots, which are taken the moment the camera is set and must be at the full ratio.
   */
  adaptiveResolution = true;
  /** The most device pixels per CSS pixel an effect draws at while the camera moves; `?moving=<ratio>` sets it. */
  movingPixelRatio = MOVING_PIXEL_RATIO;
  /** Whether a tick is skipped when the picture cannot have changed; turn off to draw every tick, as OBC does. */
  skipIdleFrames = true;
  /** The longest an idle renderer goes without drawing, in ms; Infinity (the default) is never. */
  heartbeatMs = HEARTBEAT_MS;
  /**
   * Whether `invalidate()` does anything. The tests turn it off, so that what they check is the frame's
   * fingerprint alone: a window can only add frames, so it can only hide a change the fingerprint missed.
   */
  windowsEnabled = true;
  private readonly signature = new FrameSignature();
  /** The fingerprint of the scene as it was after the last frame drawn. */
  private drawnSignature = "";
  /** When the last frame was drawn; the renderer's own birth until then, so the heartbeat counts from it. */
  private lastDrawAt = performance.now();
  private invalidUntil = 0;
  /** Changes with the effect and its composer, which are drawn from outside the scene graph. */
  private epoch = 0;
  /** Whether the last frame was drawn at a lower pixel ratio than the display's: the sharp one is owed. */
  private owesSharpFrame = false;
  /** The CSS size and pixel ratio the composer was last fitted to. */
  private fitted = { width: 0, height: 0, pixelRatio: 0 };
  /** The camera's pose last frame (position, rotation, zoom, projection), to see it move. */
  private pose = new Float64Array(10);
  private posed = false;
  /** When the camera was last seen to move, in `performance.now()` ms. */
  private lastMoved = Number.NEGATIVE_INFINITY;
  /** Counts what the post path has built, for tests: composers made, and disposed. */
  readonly stats = { composersCreated: 0, composersDisposed: 0, framesDrawn: 0, framesSkipped: 0 };
  /** How many frames each reason has been true for (a frame can have several), for the `?perf=1` overlay and tests. */
  readonly reasons: Record<DrawReason, number> = {
    always: 0,
    request: 0,
    window: 0,
    heartbeat: 0,
    sharp: 0,
    changed: 0,
  };
  /** What changed in the scene the last time the fingerprint was the reason: the scene child or part of the frame's state. */
  lastChangedBy = "";
  private drawnParts: number[] = [];
  private drawnPartCount = 0;

  /** The effect drawing now; null when the style draws straight to the canvas. */
  get activeEffect(): StyleEffect | null {
    return this.effect;
  }

  /** Whether the effect has passes to run through a composer. */
  private get wantsPasses(): boolean {
    return Boolean(this.effect?.createPasses);
  }

  /** Whether this GL context can render to the half-float targets the effects use. */
  private get hasFloatTargets(): boolean {
    const ext = this.three.extensions;
    return ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float");
  }

  /**
   * Whether frames go through the composer: the effect has passes and the GPU can run them. False
   * in the half-float fallback, where the frame is drawn straight, though an effect is set.
   */
  get postProcessing(): boolean {
    return this.wantsPasses && this.hasFloatTargets;
  }

  /** How the picture is being drawn, for tests. */
  describe(): {
    postProcessing: boolean;
    composer: { width: number; height: number } | null;
    targets: { scene: { samples: number; depth: boolean }; passes: { samples: number; depth: boolean } } | null;
    composersCreated: number;
    composersDisposed: number;
    /** Frames drawn and ticks skipped because the picture could not have changed. */
    framesDrawn: number;
    framesSkipped: number;
    /** How many frames each reason held true, and what changed the last time the fingerprint did. */
    reasons: Record<DrawReason, number>;
    lastChangedBy: string;
    /** The GPU textures three.js holds now, so a test can see a render target given back. */
    textures: number;
    /** The pixel ratio the effect is drawing at now: the display's, or the moving one. */
    pixelRatio: number;
    /** Whether the camera moved within SETTLE_MS, so the effect is at its moving pixel ratio. */
    moving: boolean;
  } {
    const target = this.composer?.renderTarget1;
    const scene = this.composer?.renderTarget2;
    const of = (t: THREE.WebGLRenderTarget) => ({ samples: t.samples, depth: t.depthBuffer });
    return {
      postProcessing: this.postProcessing,
      composer: target ? { width: target.width, height: target.height } : null,
      targets: target && scene ? { scene: of(scene), passes: of(target) } : null,
      ...this.stats,
      textures: this.three.info.memory.textures,
      pixelRatio: this.fitted.pixelRatio || this.three.getPixelRatio(),
      moving: this.isMoving(),
      reasons: { ...this.reasons },
      lastChangedBy: this.lastChangedBy,
    };
  }

  /**
   * Draw through `effect` from the next frame, or straight to the canvas with null. The renderer owns
   * the effect from here: it disposes the previous one, composer and passes included.
   */
  setEffect(effect: StyleEffect | null): void {
    if (effect === this.effect) return;
    this.epoch++;
    this.invalidate();
    this.releaseComposer();
    this.live = null; // the context may exist without a composer (direct draws), and is the old effect's
    this.posed = false; // the camera may have moved while the old style drew; that is not motion now
    this.lastMoved = Number.NEGATIVE_INFINITY;
    this.effect?.dispose();
    this.effect = effect;
  }

  /**
   * Keep drawing every tick for `ms` from now. For a change the frame's fingerprint cannot see (a
   * shader's uniform, a texture's pixels, work finishing later), and for a quiet spell after input.
   */
  invalidate(ms = INVALIDATE_MS): void {
    if (!this.windowsEnabled) return;
    this.invalidUntil = Math.max(this.invalidUntil, performance.now() + ms);
  }

  /**
   * Draw on the next tick. For an event that says the scene has changed (Fragments applied an update,
   * the viewer applied a change), which the fingerprint may not show: unlike `invalidate`, it is not
   * a guess about what might follow, so it is always honoured.
   */
  requestDraw(): void {
    this.needsUpdate = true;
  }

  /** The fingerprint of what would be drawn now. */
  private fingerprint(scene: THREE.Scene, camera: THREE.Camera): string {
    return this.signature.compute(scene, camera, this.three, [
      this.xray() ? 1 : 0,
      this.groundY(),
      this.epoch,
      this.composer ? 1 : 0,
    ]);
  }

  /**
   * Why this tick must draw, as the reasons that hold (an index into REASONS for each set bit); 0 when the
   * canvas can be left as it is: nothing that could change the picture has happened.
   */
  private drawReasons(): number {
    const world = this.currentWorld;
    if (!this.skipIdleFrames || !this.enabled || !world) return 1 << 0;
    let bits = 0;
    if (this.needsUpdate) bits |= 1 << 1;
    const now = performance.now();
    if (now < this.invalidUntil) bits |= 1 << 2;
    if (now - this.lastDrawAt >= this.heartbeatMs) bits |= 1 << 3;
    if (this.owesSharpFrame && !this.isMoving()) bits |= 1 << 4;
    if (this.fingerprint(world.scene.three as THREE.Scene, world.camera.three) !== this.drawnSignature) bits |= 1 << 5;
    return bits;
  }

  /** Name what differs between the scene as last drawn and now, for the diagnostics. */
  private nameChange(scene: THREE.Scene): void {
    const at = firstDifference(this.drawnParts, this.drawnPartCount, this.signature.parts, this.signature.partCount);
    const child = at > 0 ? scene.children[at - 1] : undefined;
    this.lastChangedBy =
      at < 0
        ? ""
        : at === 0
          ? "the camera, canvas or style"
          : child
            ? `${child.name || child.type}#${child.id}`
            : "a scene child added or removed";
  }

  /** Note what was drawn, so the next tick can tell whether anything has changed since. */
  private noteDrawn(): void {
    const world = this.currentWorld;
    if (!world) return;
    this.stats.framesDrawn++;
    this.lastDrawAt = performance.now();
    this.owesSharpFrame = this.composer !== null && this.fitted.pixelRatio < this.three.getPixelRatio();
    this.drawnSignature = this.fingerprint(world.scene.three as THREE.Scene, world.camera.three);
    this.drawnParts = this.signature.parts.slice(0, this.signature.partCount);
    this.drawnPartCount = this.signature.partCount;
  }

  override update(): void {
    const reasons = this.drawReasons();
    if (reasons === 0) {
      this.stats.framesSkipped++;
      return;
    }
    for (let i = 0; i < REASONS.length; i++) if (reasons & (1 << i)) this.reasons[REASONS[i]!]++;
    if (reasons & (1 << 5)) this.nameChange(this.currentWorld!.scene.three as THREE.Scene);
    // Only a frame three.js drew is a frame drawn: the renderer can be held (the viewer pauses it while a
    // view change dissolves) or have no world, and a tick that draws nothing must not record the scene it
    // did not draw as the one on the canvas.
    const frame = this.three.info.render.frame;
    this.drawFrame();
    if (this.three.info.render.frame !== frame) this.noteDrawn();
  }

  private drawFrame(): void {
    if (this.wantsPasses && !this.hasFloatTargets) this.warnNoFloat();
    // The effect cannot run through a composer: no style effect (plan, ifc), a GPU without float
    // targets, or a renderer with no size (its container is hidden: every framebuffer operation
    // would be invalid, and GL logs an error each frame).
    if (!this.postProcessing || this.isEmpty()) {
      this.updateDirect();
      return;
    }
    // What the base class checks before it draws, repeated so a frame is held and paused alike.
    const world = this.currentWorld;
    if (!world || !this.shouldDraw()) return;
    this.needsUpdate = false;
    this.onBeforeUpdate.trigger(this);
    this.beforeDraw();
    const scene = world.scene.three as THREE.Scene; // a SimpleScene, whose root is a Scene
    const camera = world.camera.three;
    this.drawThroughEffect(scene, camera);
    this.onAfterUpdate.trigger(this);
  }

  /** What the base class checks before it draws, repeated so a frame is held and paused alike. */
  private shouldDraw(): boolean {
    if (!this.enabled || !this.currentWorld) return false;
    return !(this.mode === OBC.RendererMode.MANUAL && !this.needsUpdate);
  }

  /** Whether the renderer has no area to draw into (a hidden container). */
  private isEmpty(): boolean {
    const size = this.three.getSize(new THREE.Vector2());
    return size.x * size.y === 0;
  }

  /**
   * Draw straight to the canvas, the base class's render. An effect that is set but not run through
   * a composer (see `update`) still gets its per-frame `update`, so what it reads off the frame (the
   * pixel ratio the blueprint's fills scale their lines by, its grid height) stays right.
   */
  private updateDirect(): void {
    const world = this.currentWorld;
    const effect = this.effect;
    const drawing = this.shouldDraw();
    if (effect?.update && world && drawing) {
      // Drawn straight, so at the display's own pixel ratio.
      effect.update(this.syncContext(world.scene.three as THREE.Scene, world.camera.three, this.three.getPixelRatio()));
    }
    if (drawing) this.beforeDraw();
    super.update();
  }

  /**
   * Without EXT_color_buffer_float or EXT_color_buffer_half_float the framebuffers are incomplete and
   * the picture would be empty, so the effect's passes are skipped and the building is drawn straight
   * (in the style's material look), with a console warning once.
   */
  private warnNoFloat(): void {
    if (this.warnedNoFloat) return;
    this.warnedNoFloat = true;
    console.warn("elmstead: no float render targets on this GPU; drawing without the style's screen effect");
  }

  override dispose(): void {
    this.releaseComposer();
    this.shadowMesh?.geometry.dispose();
    this.shadowMaterial?.dispose();
    this.shadowMesh = null;
    this.shadowMaterial = null;
    this.shadowScene = null;
    this.shadowCamera = null;
    this.effect?.dispose();
    this.effect = null;
    super.dispose();
  }

  private drawThroughEffect(scene: THREE.Scene, camera: THREE.Camera): void {
    const effect = this.effect!;
    // After a lost WebGL context OBC swaps in a new WebGLRenderer; a composer built on the old one is stale.
    if (this.composer && this.composer.renderer !== this.three) this.releaseComposer();
    this.trackMotion(camera);
    const live = this.syncContext(scene, camera, this.effectPixelRatio());
    const composer = this.composer ?? this.createComposer(effect, live);
    this.fitComposer(composer, live.pixelRatio);
    this.renderPass!.scene = scene;
    this.renderPass!.camera = camera;
    effect.update?.(live);

    // Stage 1: the building alone, through the effect.
    const overlays = scene.children.filter(isOverlay);
    const overlayVisible = overlays.map((o) => o.visible);
    for (const o of overlays) o.visible = false;
    try {
      composer.render();
    } finally {
      overlays.forEach((o, i) => (o.visible = overlayVisible[i]!));
    }
    // The ground shadow over the finished picture, before the labels and other overlays.
    this.drawShadowOverlay(composer, camera);

    // Stage 2: the overlays, over the canvas. Everything else in the scene is hidden for it, except
    // the lights; the background is dropped so it does not paint over stage 1.
    const others = scene.children.filter((o) => !isOverlay(o) && !(o as THREE.Light).isLight);
    const otherVisible = others.map((o) => o.visible);
    const { background } = scene;
    const { autoClear } = this.three;
    for (const o of others) o.visible = false;
    scene.background = null;
    this.three.autoClear = false;
    try {
      this.three.setRenderTarget(null);
      this.three.clearDepth();
      this.three.render(scene, camera);
    } finally {
      this.three.autoClear = autoClear;
      scene.background = background;
      others.forEach((o, i) => (o.visible = otherVisible[i]!));
    }
  }

  /** Note the time the camera last moved: its pose against the last frame's. The first frame is not motion. */
  private trackMotion(camera: THREE.Camera): void {
    const c = camera as THREE.PerspectiveCamera;
    const { position: p, quaternion: q } = camera;
    const e = c.projectionMatrix.elements;
    const pose = this.pose;
    const next = [p.x, p.y, p.z, q.x, q.y, q.z, q.w, c.zoom, e[0]!, e[5]!];
    let moved = false;
    for (let i = 0; i < next.length; i++) {
      if (pose[i] !== next[i]) moved = true;
      pose[i] = next[i]!;
    }
    if (moved && this.posed) this.lastMoved = performance.now();
    this.posed = true;
  }

  /** Whether the camera moved within SETTLE_MS. */
  private isMoving(): boolean {
    return this.adaptiveResolution && performance.now() - this.lastMoved < SETTLE_MS;
  }

  /** The pixel ratio the effect draws at this frame: the display's, or lower while the camera moves. */
  private effectPixelRatio(): number {
    const display = this.three.getPixelRatio();
    return this.isMoving() ? Math.min(display, this.movingPixelRatio) : display;
  }

  /** The effect's view of the frame: the camera and the picture's size in device pixels at `pixelRatio`. */
  private syncContext(scene: THREE.Scene, camera: THREE.Camera, pixelRatio: number): LiveContext {
    const size = this.three.getSize(new THREE.Vector2());
    const live = (this.live ??= {
      renderer: this.three,
      scene,
      camera,
      width: 0,
      height: 0,
      pixelRatio,
      xray: false,
      sunActive: false,
      groundY: 0,
      target: new THREE.Vector3(),
    });
    live.scene = scene;
    live.camera = camera;
    live.xray = this.xray();
    live.sunActive = this.sunActive();
    live.groundY = this.groundY();
    live.target!.copy(this.cameraTarget());
    live.pixelRatio = pixelRatio;
    live.width = Math.floor(size.x * pixelRatio);
    live.height = Math.floor(size.y * pixelRatio);
    return live;
  }

  private createComposer(effect: StyleEffect, live: LiveContext): EffectComposer {
    const antialias = this.three.getContext().getContextAttributes()?.antialias ?? false;
    // The composer keeps this target and a clone of it. The `RenderPass` draws the scene into the clone
    // (its read buffer); this one only receives full-screen passes, so it needs neither MSAA nor depth.
    const target = new THREE.WebGLRenderTarget(Math.max(1, live.width), Math.max(1, live.height), {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    const composer = new EffectComposer(this.three, target);
    composer.renderTarget2.depthBuffer = true;
    composer.renderTarget2.samples = antialias ? SAMPLES : 0;
    // The ground-shadow pass reads the scene's depth; the depth texture rides on the scene target.
    const depth = new THREE.DepthTexture(Math.max(1, live.width), Math.max(1, live.height));
    depth.format = THREE.DepthFormat;
    depth.type = THREE.UnsignedIntType;
    composer.renderTarget2.depthTexture = depth;
    this.renderPass = new RenderPass(live.scene, live.camera);
    this.beforePasses = effect.createBeforePasses?.(live) ?? [];
    this.effectPasses = effect.createPasses?.(live) ?? [];
    this.output = new OutputPass();
    this.composer = composer;
    this.stats.composersCreated++;
    this.fitted = { width: 0, height: 0, pixelRatio: 0 };
    this.fitComposer(composer, live.pixelRatio);
    for (const pass of [...this.beforePasses, this.renderPass, ...this.effectPasses, this.output])
      composer.addPass(pass);
    return composer;
  }

  /** Follow the renderer's size and the effect's pixel ratio (see `effectPixelRatio`); the window and the display change both. */
  private fitComposer(composer: EffectComposer, pixelRatio: number): void {
    const size = this.three.getSize(new THREE.Vector2());
    const f = this.fitted;
    if (f.width === size.x && f.height === size.y && f.pixelRatio === pixelRatio) return;
    this.fitted = { width: size.x, height: size.y, pixelRatio };
    composer.setPixelRatio(pixelRatio); // resizes too, to the size it had
    composer.setSize(Math.max(1, size.x), Math.max(1, size.y)); // a render target cannot be 0 pixels wide
    const depth = composer.renderTarget2.depthTexture;
    if (depth) {
      depth.image.width = composer.renderTarget2.width;
      depth.image.height = composer.renderTarget2.height;
      depth.needsUpdate = true;
    }
  }

  /** Point the ground-shadow overlay at this frame's shadow, depth and camera. */
  private drawShadowOverlay(composer: EffectComposer, camera: THREE.Camera): void {
    const shadow = this.sunShadow();
    if (!shadow || !shadow.mask) return;
    const material = this.shadowMaterial ?? this.createShadowOverlay();
    const u = material.uniforms;
    u.tDepth!.value = composer.renderTarget2.depthTexture;
    u.tShadow!.value = shadow.map;
    u.tShadowFade!.value = shadow.fadeMap;
    u.uShadowFadeOn!.value = shadow.fadeMap ? 1 : 0;
    const from = u.uFadeLineFrom!.value as THREE.Vector2[];
    const dir = u.uFadeLineDir!.value as THREE.Vector2[];
    const len2 = u.uFadeLineLen2!.value as number[];
    for (let i = 0; i < MAX_OVERLAY_FADE_LINES; i++) {
      const line = shadow.fadeLines[i];
      if (!line) {
        len2[i] = 0;
        continue;
      }
      const [fx, fy, tx, ty] = line;
      const dx = (tx - fx) / 1000;
      const dz = -(ty - fy) / 1000;
      from[i]!.set(fx / 1000, -fy / 1000);
      dir[i]!.set(dx, dz);
      len2[i] = dx * dx + dz * dz;
    }
    const ghost = this.sunGhostMask(camera);
    u.tGhostMask!.value = ghost;
    u.uGhostMaskOn!.value = ghost ? 1 : 0;
    (u.uShadowMatrix!.value as THREE.Matrix4).copy(shadow.matrix);
    (u.uProjectionInverse!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (u.uCameraWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    (u.uShadowMapSize!.value as THREE.Vector2).copy(shadow.mapSize);
    u.uShadowBias!.value = shadow.bias + 0.001;
    u.uShadowRadius!.value = Math.max(shadow.radius, 1);
    u.uGroundY!.value = shadow.groundY;
    u.tGroundMask!.value = shadow.mask.texture;
    (u.uGroundBounds!.value as THREE.Vector4).set(
      shadow.mask.minX,
      shadow.mask.minY,
      shadow.mask.maxX,
      shadow.mask.maxY,
    );
    (u.uCentre!.value as THREE.Vector2).copy(shadow.centre);
    u.uRadius!.value = shadow.radiusWorld;
    u.uFade!.value = shadow.fade;
    u.uOpacity!.value = shadow.opacity;
    const { autoClear } = this.three;
    this.three.autoClear = false;
    this.three.setRenderTarget(null);
    this.three.render(this.shadowScene!, this.shadowCamera!);
    this.three.autoClear = autoClear;
  }

  /** Make the full-screen shadow overlay once; it is a plane in a little scene of its own. */
  private createShadowOverlay(): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      uniforms: GROUND_SHADOW_SHADER.uniforms,
      vertexShader: GROUND_SHADOW_SHADER.vertexShader,
      fragmentShader: GROUND_SHADOW_SHADER.fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.shadowMaterial = material;
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.shadowMesh.frustumCulled = false;
    this.shadowScene = new THREE.Scene();
    this.shadowScene.add(this.shadowMesh);
    this.shadowCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return material;
  }

  private releaseComposer(): void {
    if (!this.composer) return;
    this.epoch++;
    for (const pass of [...this.beforePasses, this.renderPass, ...this.effectPasses, this.output]) pass?.dispose();
    this.beforePasses = [];
    this.composer.dispose();
    this.composer = null;
    this.renderPass = null;
    this.effectPasses = [];
    this.output = null;
    this.live = null;
    this.fitted = { width: 0, height: 0, pixelRatio: 0 };
    this.stats.composersDisposed++;
  }
}
