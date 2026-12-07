/**
 * The tiltshift style. A working stub: a flat colour tint through one ShaderPass, so the whole chain
 * (selector, URL, composer, overlays over the result, resize, dispose) is provable before the look
 * is made. Replace the shader and the passes; the rest of the file's shape (a `createTiltshiftEffect`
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

export function createTiltshiftEffect(): StyleEffect {
  const pass = new ShaderPass({
    name: "tiltshift-stub",
    uniforms: {
      tDiffuse: { value: null },
      uTint: { value: new THREE.Vector3(1.0, 0.8, 0.5) }, // linear RGB
      uAmount: { value: 0.25 },
    },
    vertexShader,
    fragmentShader,
  });
  return {
    id: "tiltshift",
    background: 0xf4f4f2,
    grid: true,
    createPasses: () => [pass],
    dispose: () => {}, // the viewer disposes the passes; nothing else to free
  };
}
