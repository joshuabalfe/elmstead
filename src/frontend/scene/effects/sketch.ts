/**
 * The sketch style: an architect's pen-and-wash drawing on warm paper. The viewer draws the scene as
 * usual; one pass (`SketchPass`) then rebuilds the picture as flat, mottled washes slightly off the
 * ink, wobbly pen outlines found from the scene's normals and depths, hatching in the shade, and
 * paper grain over all of it. See sketch-pass.ts and sketch-shaders.ts for how, and for the constants
 * to tune (the paper and ink colours, the hatch spacing, the wobble).
 */
import { chainShaderPatch } from "./patch.js";
import { NO_INK, SketchPass } from "./sketch-pass.js";
import type { StyleEffect } from "./types.js";

/**
 * The sketch's background is white: the washes are multiplied onto the paper afterwards, so an empty
 * pixel is exactly the paper, and the ground, which fades to nothing at its edge, fades into the
 * paper with no pale halo.
 */
const BACKGROUND = 0xffffff;

export function createSketchEffect(): StyleEffect {
  return {
    id: "sketch",
    background: BACKGROUND,
    grid: false,
    patchMaterial(material, kind) {
      if (kind !== "terrain") return;
      // The ground is a wash and a few strokes, with no outline: the pass leaves it out of its buffers.
      material.userData[NO_INK] = true;
      // Flat mid grey whatever the light: over the white background, its opacity (the soft edge)
      // is then 2 * (1 - brightness), which the pass turns into a ragged-edged wash.
      chainShaderPatch(material, "elmstead-sketch-ground", (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          "#include <opaque_fragment>\n        gl_FragColor.rgb = vec3(0.5);",
        );
      });
    },
    createPasses: (ctx) => [new SketchPass(ctx)],
    dispose: () => {}, // the viewer disposes the passes; nothing else to free
  };
}
