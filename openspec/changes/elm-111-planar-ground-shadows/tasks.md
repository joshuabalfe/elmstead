# Tasks

## 1. Planar shadow module (maths, shaders, resolution)

- [x] 1.1 Add `src/frontend/scene/planar-shadow.ts`: sun-to-ground projection, plan-mm UV mapping with
      `-z` sign, strength (`f * smoothstep(0.3, 0.5, f)`), vertex/fragment shader strings (raw-world ground
      clip `discard`, fade lines, MAX/anti-aliased output), and resolution/density constants. Verify with
      new unit tests for projected points (ground unchanged, shifted by height along the sun), UV corners and
      non-square bounds, fade strength at 1 / 0.5 / 0.4 / ≤0.3, and shader strings containing the clip, fade
      and projection terms.
- [x] 1.2 Unit-test the resolution helper: 2 cm world texels over the bounds, clamped to `[64, 8192]` and
      the device `maxTextureSize`, and the UV mapping used identically by the pass, overlay and decal.

## 2. Planar ground-shadow pass in the sun rig

- [x] 2.1 Create the lazy projected render target over ground bounds: `RedFormat`/`UnsignedByteType`,
      `NoColorSpace`, linear filters, no mipmaps, `depthBuffer: false`, `stencilBuffer: false`,
      `samples = min(4, maxSamples)`; clear to 0, render once with a fixed pass camera, resolve by switching
      target, and restore renderer state. Resize/rebuild when ground bounds change; dispose on ground null,
      deactivate, dispose and reapply. Verify with `npm run typecheck` and a viewer check that a ground
      shadow appears in every style with the sun on and none with the sun off.
- [x] 2.2 Build the planar caster scene: walk visible `castShadow` meshes passing the shadow camera's
      layers (including hidden-storey proxies), share geometry, copy world matrices, wrap `InstancedMesh`,
      cache materials per fade line + clipping config + context exemption, write strength 1 for solid and
      min(caster, ground) with early cut-off for fading lines, MAX blend, double-sided, discard below-ground
      fragments. Verify a basement casts no ground shadow outside the cut holes and that fading shadows fade
      on faded ground and vanish on fully faded ground.
- [x] 2.3 Clip shown-storey casters by their source material's world-space section planes
      (`clippingPlanes`, `clipShadows`, `clipIntersection`), copying the planes into the projected shader's
      uniforms each render because the sweep plane moves in place; hidden-storey proxies and context
      materials stay unclipped (context keeps its full silhouette under the sweep); global planes are
      cleared for the pass. Verify the section-plane and hidden-storey viewer tests, plus a
      context-under-sweep check.
- [x] 2.4 Seed and advance the planar texture from a separate dirty signature: `SunInfo` reports
      `planarShadow` (drawn), `planarPasses`, `planarSize` (width, height, samples); `shadowState()` no
      longer waits for the shadow map. Verify with a viewer test that orbiting/zooming and style changes do
      not increment `planarPasses`, while sun, model/revision, storey/section, Context/group, Ground switch
      and ground changes do, and that the picture matches a fresh load after each.

## 3. Sample the projected texture for ground shadows

- [x] 3.1 Rewrite the post-processed ground-shadow overlay in `scene/post.ts`: sample the projected
      texture at the ground-mask UV, drop PCF/shadow-map/caster-fade/fade-line sampling and uniforms, keep the
      depth hide, ghost-mask hide, ground mask, edge fade and opacity. Verify the `blueprint` and Drawing
      styles with the sun on in `viewer-sun`/`viewer-styles`.
- [x] 3.2 Rewrite the direct-style decal shader in `scene/sun.ts` to sample the projected texture at the
      decal's plan UV with its radial fade/opacity and an on/off fallback; keep the shadow map out of the
      decal. Verify the `ifc` and `plan` ground-shadow tests (including the sunken slab cut and the hidden
      storey silhouette).
- [x] 3.3 Trim `SunShadow` to the fields the overlay and decal need and keep the shadow map for non-ground
      receivers (lit surfaces, `contextShadowPatch`, `planFloorMaterial`, external ground slabs, excavation
      surfaces). Verify the existing `shadowFade`, wall-shadow and plan-floor tests still pass.

## 4. Tests, docs, inspection and review

- [x] 4.1 Add tests mapped to the spec scenarios: unit tests for projection, UV, fade strength, target
      sizing and shader terms; viewer tests for the straight low-sun high-zoom edge (headless tests draw
      without MSAA, so the anti-aliased 4-sample path is covered by the target-size unit test and the
      inspected screenshots), fading shadow near `from`, half-fade, fully faded ground and
      solid-over-fading overlap in `ifc`, `plan`, `drawing-wash` and `blueprint`, Ground off/on, Furniture
      toggle and covering-visibility style switch matching a fresh load, Context switch bounds, resident
      Diff ghost, hidden-storey silhouette and hidden ground, section-plane downpipe cut, context under the
      sweep, and camera/style pass counts. Curved silhouettes, below-ground casters, separate fade lines and
      ghost-volume hiding in Drawing vs direct were inspected in screenshots and shader rules (4.4).
- [x] 4.2 Update `docs/rendering.md` (Sun and shadows, fade note): ground shadows projected from casters
      over the IFC ground surface; shadow map retained for non-ground receivers; resolution/AA/memory; fade
      and ghost-volume rules; context/section/below-ground rules; invalidation on sun, scene, Furniture and
      covering-visibility changes.
- [x] 4.3 Align `openspec/changes/elm-103-fade-out-terrace/` proposal, design, delta spec and tasks with the
      fading-shadow rule (updated in this change) and mention the merge/archive order in the PR.
- [x] 4.4 Inspect before/after screenshots at the low-sun high-zoom views (`sun=0`/`sun=1`), faded-run
      views, and `ifc`/`plan`/`blueprint`; capture evidence for the PR. Fix any visual regressions (clipped
      extents, mirrored UV, wrong fade, doubled shadows, frame-to-frame drift).
- [x] 4.5 Run `npm run format`, `npm run typecheck`, `npm run test:changed` and
      `npx openspec validate --all --strict`; measure `viewer-sun` runtime and GPU texture memory; review the
      code with a review workflow, apply findings, re-run checks, tick tasks and open the PR with screenshots
      and before/after comparisons.
