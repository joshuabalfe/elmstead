/**
 * Shader patches for an effect's `patchMaterial`. three.js runs a material's `onBeforeCompile` once
 * per program, keyed by `customProgramCacheKey`, so a patch must carry a key of its own, and it must
 * add to what the viewer's own patches already did to the material rather than replace it.
 */
import type * as THREE from "three";

type Compile = THREE.Material["onBeforeCompile"];

/**
 * Add `patch` after whatever the material is already patched with, and tell three.js the program is
 * different: `key` joins the material's existing program key. Call it only from an effect's
 * `patchMaterial`, which the viewer calls on a material that has been reset.
 */
export function chainShaderPatch(m: THREE.Material, key: string, patch: Compile): void {
  const before = m.onBeforeCompile;
  // Read now: the default key is the source of `onBeforeCompile`, which is about to change.
  const beforeKey = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    patch(shader, renderer);
  };
  m.customProgramCacheKey = () => `${beforeKey}+${key}`;
}
