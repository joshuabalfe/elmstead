/**
 * The contract between the viewer and a style's screen-space effect. A style that is more than
 * recolouring materials (`blueprint`, `sketch`, `tiltshift`) is one `StyleEffect` in its own file in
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

/** Which of the IFC's presentation colours a material carries (src/shared/ifc/styles.ts). */
export type MaterialKind = keyof typeof STYLES;

/**
 * What an effect may read. One object lives as long as the effect is active, and the viewer updates
 * its fields in place before each frame, so read `camera`, `width` and `height` when you use them
 * and never keep a copy: the camera is another object after a switch between perspective and
 * orthographic, and the size changes with the window.
 */
export interface EffectContext {
  readonly renderer: THREE.WebGLRenderer;
  /** The scene as it is drawn through the effect: the building, without the labels and other overlays. */
  readonly scene: THREE.Scene;
  /** The camera drawing this frame. */
  readonly camera: THREE.Camera;
  /** The size of the picture in device pixels, which is what a pass's render targets are. */
  readonly width: number;
  readonly height: number;
  /** Device pixels per CSS pixel; a line a few CSS pixels wide is `pixelRatio` times that in `width`. */
  readonly pixelRatio: number;
}

export interface StyleEffect {
  readonly id: StyleId;
  /** The scene background while this style is on; the IFC's grey when omitted. */
  readonly background?: THREE.ColorRepresentation;
  /** Whether the viewer's grid shows while this style is on; true when omitted. */
  readonly grid?: boolean;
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
  /** Set the uniforms that depend on the frame: the camera, the size, the pixel ratio. Called before each frame. */
  update?(ctx: EffectContext): void;
  /** Free anything the passes do not own: textures, render targets, materials made for `patchMaterial`. */
  dispose(): void;
}

/** Makes a fresh effect: one per time its style is switched on. */
export type StyleEffectFactory = () => StyleEffect;
