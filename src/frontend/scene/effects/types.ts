/**
 * The contract between the viewer and a style's screen-space effect. A style that is more than
 * recolouring materials (`blueprint`, `drawing-wash`, `drawing-shade`) is one `StyleEffect` in its own file in
 * this folder, registered in `./index.ts`. The viewer owns everything else: the selector, the URL,
 * the render loop, the composer, resizing and drawing the labels over the result.
 *
 * Effects are deterministic: a pure function of the picture, the camera, the size and the screen or
 * world position, never of the clock or of a random number, so a snapshot is reproducible.
 */
import type * as THREE from "three";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import type { STYLES } from "../../../shared/ifc/styles.js";
import type { StyleId } from "../../lib/view-style.js";

/**
 * Which of the IFC's presentation colours a material carries (src/shared/ifc/styles.ts), or `covering`:
 * the free colour of a wall's covering, which the model's JSON names (see style-of.ts).
 */
export type MaterialKind = keyof typeof STYLES | "covering";

/**
 * What an effect may read. One object lives as long as the effect is active, and the viewer updates
 * its fields in place before each frame, so read `camera`, `width` and `height` when you use them
 * and never keep a copy: the camera is another object after a switch between perspective and
 * orthographic, and the size changes with the window.
 */
export interface EffectContext {
  readonly renderer: THREE.WebGLRenderer;
  /** The scene as it is drawn through the effect. `update()` runs before the overlays are hidden for the frame, so it sees them; the passes do not. */
  readonly scene: THREE.Scene;
  /** The camera drawing this frame. */
  readonly camera: THREE.Camera;
  /** The size of the picture in device pixels, which is what a pass's render targets are. */
  readonly width: number;
  readonly height: number;
  /** Device pixels per CSS pixel; a line a few CSS pixels wide is `pixelRatio` times that in `width`. */
  readonly pixelRatio: number;
  /** Whether the viewer's Transparency switch is on. Read this, not material opacities: Fragments keeps faded copies of materials after Transparency is off. */
  readonly xray: boolean;
  /** Whether the sun is on: the renderer composites its ground shadow after the effect. */
  readonly sunActive: boolean;
  /**
   * The point the camera is looking at, in scene metres: the model's middle, in practice. Effects
   * that keep a size in proportion as the camera zooms measure it here.
   */
  readonly target?: THREE.Vector3;
  /**
   * The height of the ground's top face in scene metres: the model's ground level, whatever storeys are
   * shown (`groundPlaneY` in lib/ground-plane.ts). An effect that draws a grid on the ground draws it here.
   */
  readonly groundY: number;
}

export interface StyleEffect {
  readonly id: StyleId;
  /** The scene background while this style is on; the IFC's grey when omitted. */
  readonly background?: THREE.ColorRepresentation;
  /** Whether the viewer's own grid shows while this style is on; true when omitted. */
  readonly grid?: boolean;
  /** The height (scene metres) of the grid this effect draws itself, as of the last `update()`; absent when it draws none. */
  gridY?(): number;
  /**
   * Change how one of the IFC's materials is shaded in this style, by its `kind` (the presentation
   * colour it carries; undefined for a colour that is none). Use `chainShaderPatch` from `./patch.js`,
   * which composes with the viewer's own patches and gives the program a key of its own. The viewer
   * calls this again whenever the style is applied, and on every material Fragments creates later.
   */
  patchMaterial?(material: THREE.MeshLambertMaterial, kind: MaterialKind | undefined): void;
  /**
   * The passes to run over the picture, in order, after the scene is drawn and before the viewer
   * converts it to the screen's colours (tone mapping and sRGB). Called once, when the style's first
   * frame is drawn. The viewer resizes every pass with the picture, and disposes them with the style.
   * The last pass need not render to the screen; the viewer adds that step.
   */
  createPasses?(ctx: EffectContext): Pass[];
  /**
   * The passes to run before the scene is drawn, for an effect whose own materials read something the picture must show
   * first: the Drawing styles draw their G-buffer here, so a fading context model's fill can follow the fade of the
   * nearest surface in the scene's own draw. Called once, when the style's first frame is drawn, like `createPasses`.
   */
  createBeforePasses?(ctx: EffectContext): Pass[];
  /** Set the uniforms that depend on the frame: the camera, the size, the pixel ratio. Called before each frame. */
  update?(ctx: EffectContext): void;
  /** Free anything the passes do not own: textures, render targets, materials made for `patchMaterial`. */
  dispose(): void;
}

/** Makes a fresh effect: one per time its style is switched on. */
export type StyleEffectFactory = () => StyleEffect;

/**
 * Materials fainter than this are hidden storeys (Fragments hides by fading to nothing), not part of the
 * drawing: an effect that draws line-work from the geometry leaves them out. Fragments leaves a hidden
 * storey's material copies resting a little above 4 percent, so the limit sits well clear of that; a
 * storey fading in or out is out of the drawing for its faintest tenth.
 */
export const GONE_OPACITY = 0.1;
