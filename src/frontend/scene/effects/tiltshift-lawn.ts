/**
 * The tilt-shift style's ground: the IFC's grey terrain, repainted as a lawn on a finite, crisp
 * "diorama base" instead of the viewer's own soft edge. Three things change in the terrain's fragment
 * shader, all functions of the world position alone (so the same picture every frame):
 *
 * - the colour: a light green with mowing stripes and a slow mottle, a darker rim at the edge;
 * - the edge: the viewer fades the terrain's alpha out over its 5 m margin, which on a tinted page is a
 *   pale halo and, once blurred, a green puddle. Here the fade is moved in to {@link LAWN_EDGE} metres
 *   outside the building and made a hair's width, so the lawn is a rounded rectangle with a clean edge;
 * - the opacity: solid, and in Transparency not below {@link XRAY_ALPHA_FLOOR}, so it is not washed out.
 */
import * as THREE from "three";
import { chainShaderPatch } from "./patch.js";
import type { MaterialKind } from "./types.js";

/** The lawn's colour: a fresh, slightly yellow green (so a green Diff ghost still stands out from it). */
export const LAWN = 0x9fba78;
/** The rim at the lawn's edge, darker and a little deeper. */
const LAWN_RIM = 0x658f4f;

/** How far outside the building's plan extent the lawn goes, in metres; its corners round off at this radius. */
const LAWN_EDGE = 3.4;
/** The width of the antialiased edge, and of the darker rim inside it, in metres. */
const EDGE_SOFT = 0.05;
const RIM_WIDTH = 0.22;
/**
 * The terrain is 90% opaque, which shows the basement through the lawn as a pale ghost: here it is solid.
 * Transparency lowers the opacity well below that, and then the lawn is that much see-through, but
 * never less than this, so it is still a green base the building stands on.
 */
const XRAY_ALPHA_FLOOR = 0.55;

export function patchLawn(material: THREE.Material, kind: MaterialKind | undefined): void {
  // The ground is the lawn. The viewer's own patch (its alpha fade) has already been applied.
  if (kind !== "terrain") return;
  const lawn = new THREE.Color(LAWN);
  const rim = new THREE.Color(LAWN_RIM);
  chainShaderPatch(material, "tiltshift-lawn", (shader) => {
    const box = shader.uniforms.uGroundBox ?? { value: new THREE.Vector4(-1e6, 1e6, -1e6, 1e6) };
    shader.uniforms.uTsBox = box;
    shader.uniforms.uTsLawn = { value: lawn };
    shader.uniforms.uTsRim = { value: rim };
    // The viewer's soft edge, moved in and sharpened; its shader reads this uniform.
    shader.uniforms.uGroundFade = { value: new THREE.Vector2(LAWN_EDGE - EDGE_SOFT, LAWN_EDGE) };
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vTsPos;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTsPos = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `
        uniform vec4 uTsBox;
        uniform vec3 uTsLawn;
        uniform vec3 uTsRim;
        varying vec3 vTsPos;
        float tsHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tsNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(tsHash(i), tsHash(i + vec2(1.0, 0.0)), f.x),
                     mix(tsHash(i + vec2(0.0, 1.0)), tsHash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          float tsOutX = max(max(uTsBox.x - vTsPos.x, vTsPos.x - uTsBox.y), 0.0);
          float tsOutZ = max(max(uTsBox.z - vTsPos.z, vTsPos.z - uTsBox.w), 0.0);
          float tsOut = length(vec2(tsOutX, tsOutZ));
          // Mown stripes a metre and a bit wide, and a slow mottle across them.
          float stripe = mod(floor(vTsPos.x / 1.1), 2.0);
          float mottle = tsNoise(vTsPos.xz * 0.45) * 0.6 + tsNoise(vTsPos.xz * 1.7) * 0.4;
          vec3 grass = uTsLawn * (0.95 + 0.07 * stripe + 0.07 * (mottle - 0.5));
          float rimMix = smoothstep(${(LAWN_EDGE - RIM_WIDTH).toFixed(3)}, ${(LAWN_EDGE - 0.02).toFixed(3)}, tsOut);
          diffuseColor.rgb = mix(grass, uTsRim, rimMix);
          diffuseColor.a = diffuseColor.a > 0.85 ? 1.0 : max(diffuseColor.a, ${XRAY_ALPHA_FLOOR.toFixed(3)});
        }`,
      );
  });
}
