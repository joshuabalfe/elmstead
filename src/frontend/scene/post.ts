/**
 * The viewer's renderer: That Open's `SimpleRenderer`, plus a style's screen-space effect.
 *
 * With no effect (the `plan` and `ifc` styles) `update()` is the base class's, a direct
 * `renderer.render(scene, camera)`, so those styles draw exactly as they did before effects existed.
 * With an effect the frame is drawn in two stages:
 *
 * 1. the building, with every overlay hidden, through an `EffectComposer`: a `RenderPass`, the
 *    effect's passes, then an `OutputPass` for the screen's colour space and tone mapping;
 * 2. the overlays (labels, dimensions, constraint and measure drawings; see overlay-mark.ts) straight
 *    onto the canvas over that result, with the depth buffer cleared so the building's depth cannot
 *    hide them and nothing the effect did can blur or tint them.
 *
 * The composer is made on the first frame an effect draws, follows the renderer's size and pixel
 * ratio, and is disposed with its render targets and passes when the effect changes or the renderer
 * is disposed.
 */
import * as OBC from "@thatopen/components";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import type { EffectContext, StyleEffect } from "./effects/types.js";
import { isOverlay } from "./overlay-mark.js";

/** The context the renderer keeps up to date for the effect. */
type LiveContext = { -readonly [K in keyof EffectContext]: EffectContext[K] };

/** MSAA samples for the composer's targets when the canvas itself is antialiased. */
const SAMPLES = 4;

export class StyledRenderer extends OBC.SimpleRenderer {
  private effect: StyleEffect | null = null;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private effectPasses: Pass[] = [];
  private output: OutputPass | null = null;
  private live: LiveContext | null = null;
  private warnedNoFloat = false;
  /** Whether the viewer's Transparency switch is on; the engine points this at its view state. */
  xray: () => boolean = () => false;
  /** The height of the ground's top face in scene metres, for effects that draw on it; the engine points this at the style's. */
  groundY: () => number = () => 0;
  /** The CSS size and pixel ratio the composer was last fitted to. */
  private fitted = { width: 0, height: 0, pixelRatio: 0 };
  /** Counts what the post path has built, for tests: composers made, and disposed. */
  readonly stats = { composersCreated: 0, composersDisposed: 0 };

  /** The effect drawing now; null when the style draws straight to the canvas. */
  get activeEffect(): StyleEffect | null {
    return this.effect;
  }

  /** Whether frames go through the composer: the effect has passes. */
  get postProcessing(): boolean {
    return Boolean(this.effect?.createPasses);
  }

  /** How the picture is being drawn, for tests. */
  describe(): {
    postProcessing: boolean;
    composer: { width: number; height: number } | null;
    targets: { scene: { samples: number; depth: boolean }; passes: { samples: number; depth: boolean } } | null;
    composersCreated: number;
    composersDisposed: number;
    /** The GPU textures three.js holds now, so a test can see a render target given back. */
    textures: number;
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
    };
  }

  /**
   * Draw through `effect` from the next frame, or straight to the canvas with null. The renderer owns
   * the effect from here: it disposes the previous one, composer and passes included.
   */
  setEffect(effect: StyleEffect | null): void {
    if (effect === this.effect) return;
    this.releaseComposer();
    this.effect?.dispose();
    this.effect = effect;
  }

  override update(): void {
    if (!this.postProcessing || !this.canPostProcess()) {
      super.update(); // the unchanged direct render
      return;
    }
    // What the base class checks before it draws, repeated so a frame is held and paused alike.
    if (!this.enabled || !this.currentWorld) return;
    if (this.mode === OBC.RendererMode.MANUAL && !this.needsUpdate) return;
    this.needsUpdate = false;
    this.onBeforeUpdate.trigger(this);
    const scene = this.currentWorld.scene.three as THREE.Scene; // a SimpleScene, whose root is a Scene
    const camera = this.currentWorld.camera.three;
    this.drawThroughEffect(scene, camera);
    this.onAfterUpdate.trigger(this);
  }

  /**
   * Whether this GL context can render to the half-float targets the effects use. Without
   * EXT_color_buffer_float or EXT_color_buffer_half_float the framebuffers are incomplete and the
   * picture would be empty, so the effect is skipped and the building is drawn straight (in the
   * style's material look), with a console warning once.
   */
  private canPostProcess(): boolean {
    const ext = this.three.extensions;
    if (ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float")) return true;
    if (!this.warnedNoFloat) {
      this.warnedNoFloat = true;
      console.warn("elmstead: no float render targets on this GPU; drawing without the style's screen effect");
    }
    return false;
  }

  override dispose(): void {
    this.releaseComposer();
    this.effect?.dispose();
    this.effect = null;
    super.dispose();
  }

  private drawThroughEffect(scene: THREE.Scene, camera: THREE.Camera): void {
    const effect = this.effect!;
    // After a lost WebGL context OBC swaps in a new WebGLRenderer; a composer built on the old one is stale.
    if (this.composer && this.composer.renderer !== this.three) this.releaseComposer();
    const live = this.syncContext(scene, camera);
    const composer = this.composer ?? this.createComposer(effect, live);
    this.fitComposer(composer);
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

  /** The effect's view of the frame: the camera and the picture's size in device pixels. */
  private syncContext(scene: THREE.Scene, camera: THREE.Camera): LiveContext {
    const size = this.three.getSize(new THREE.Vector2());
    const pixelRatio = this.three.getPixelRatio();
    const live = (this.live ??= {
      renderer: this.three,
      scene,
      camera,
      width: 0,
      height: 0,
      pixelRatio,
      xray: false,
      groundY: 0,
    });
    live.camera = camera;
    live.xray = this.xray();
    live.groundY = this.groundY();
    live.pixelRatio = pixelRatio;
    live.width = Math.floor(size.x * pixelRatio);
    live.height = Math.floor(size.y * pixelRatio);
    return live;
  }

  private createComposer(effect: StyleEffect, live: LiveContext): EffectComposer {
    const antialias = this.three.getContext().getContextAttributes()?.antialias ?? false;
    // The composer keeps this target and a clone of it. The `RenderPass` draws the scene into the clone
    // (its read buffer); this one only receives full-screen passes, so it needs neither MSAA nor depth.
    const target = new THREE.WebGLRenderTarget(live.width, live.height, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    const composer = new EffectComposer(this.three, target);
    composer.renderTarget2.depthBuffer = true;
    composer.renderTarget2.samples = antialias ? SAMPLES : 0;
    this.renderPass = new RenderPass(live.scene, live.camera);
    this.effectPasses = effect.createPasses?.(live) ?? [];
    this.output = new OutputPass();
    this.composer = composer;
    this.stats.composersCreated++;
    this.fitted = { width: 0, height: 0, pixelRatio: 0 };
    this.fitComposer(composer);
    for (const pass of [this.renderPass, ...this.effectPasses, this.output]) composer.addPass(pass);
    return composer;
  }

  /** Follow the renderer's size and pixel ratio, which the window and the display change. */
  private fitComposer(composer: EffectComposer): void {
    const size = this.three.getSize(new THREE.Vector2());
    const pixelRatio = this.three.getPixelRatio();
    const f = this.fitted;
    if (f.width === size.x && f.height === size.y && f.pixelRatio === pixelRatio) return;
    this.fitted = { width: size.x, height: size.y, pixelRatio };
    composer.setPixelRatio(pixelRatio); // resizes too, to the size it had
    composer.setSize(size.x, size.y);
  }

  private releaseComposer(): void {
    if (!this.composer) return;
    for (const pass of [this.renderPass, ...this.effectPasses, this.output]) pass?.dispose();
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
