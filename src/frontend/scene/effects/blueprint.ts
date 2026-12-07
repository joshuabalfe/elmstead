/**
 * The blueprint style. A working stub: a flat colour tint through one ShaderPass, so the whole chain
 * (selector, URL, composer, overlays over the result, resize, dispose) is provable before the look
 * is made. Replace the shader and the passes; the rest of the file's shape (a `createBlueprintEffect`
 * returning a `StyleEffect`) stays.
 */
import * as THREE from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { StyleEffect } from "./types.js";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec3 uTint;
  uniform float uAmount;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    gl_FragColor = vec4(mix(c.rgb, uTint, uAmount), c.a);
  }
`;

export function createBlueprintEffect(): StyleEffect {
  const pass = new ShaderPass({
    name: "blueprint-stub",
    uniforms: {
      tDiffuse: { value: null },
      uTint: { value: new THREE.Vector3(0.01, 0.08, 0.3) }, // linear RGB
      uAmount: { value: 0.55 },
    },
    vertexShader,
    fragmentShader,
  });
  return {
    id: "blueprint",
    background: 0x1d4f91,
    grid: false,
    createPasses: () => [pass],
    dispose: () => {}, // the viewer disposes the passes; nothing else to free
  };
}
