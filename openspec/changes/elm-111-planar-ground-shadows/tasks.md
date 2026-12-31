# Tasks

## 1. Planar ground-shadow pass in the sun rig

- [ ] 1.1 Add the projected ground-shadow texture to `scene/sun.ts`: gather visible casters (including
  hidden-storey proxies, honouring the shadow camera's layers and `castShadow`), cache a material per
  fade line and a solid material, project raw world positions along the sun direction onto
  `groundY`, map to the ground-bounds UV, union with a MAX blend and clip like the shadow pass.
- [ ] 1.2 Compute shadow strength in the projected fragment: `1` for a solid caster; for a fading line
  `min(caster fade, ground fade)` with the `smoothstep(0.3, 0.5)` cutoff; verify a fading model's
  shadow thins on faded ground and is gone on fully faded ground.
- [ ] 1.3 Allocate the texture over the ground surface bounds at the chosen resolution and MSAA,
  with a fallback if the single-channel multisampled target is unsupported; size/clear/restore and
  dispose with the ground and sun lifecycle; expose the texture and bounds on `SunShadow`; render it
  alongside the shadow map when `invalidate()` marks the sun stale, and add a `SunInfo` flag for tests.
  Verify with `npm run typecheck` and the sun/context viewer tests.
- [ ] 1.4 Unit-test the projection and fade-strength maths/shader construction in the existing style/
  context-fade unit tests; verify with `npm run test:unit`.

## 2. Sample the projected texture for ground shadows

- [ ] 2.1 Replace the Drawing styles' ground-shadow overlay sampling in `scene/post.ts`: drop the
  shadow-map PCF loop, caster-fade map sampling and fade-line uniforms; sample the projected texture at
  the ground bounds UV; keep the ground mask, depth hide, ghost-mask hide, decal edge fade and opacity.
- [ ] 2.2 Switch the direct styles' ground decal in `scene/sun.ts` from `getShadowMask()` to the
  projected texture sampled by its world xz plan position; keep the radial decal fade and opacity.
- [ ] 2.3 Keep the shadow map for wall/surface shading and plan floor fills; verify in `ifc`, `plan`
  and the Drawing styles with the sun on and off.
- [ ] 2.4 Add viewer coverage: a low-sun high-zoom ground shadow shows a straight anti-aliased edge,
  fading ground shadows still follow caster and ground fade, and context-off removes its shadow.
  Verify with the affected viewer tests.

## 3. Documentation and verification

- [ ] 3.1 Update `docs/rendering.md` to describe planar projected ground shadows and the retained
  shadow map for surfaces.
- [ ] 3.2 Run `npm run format`, `npm run typecheck`, `npm run test:changed` and
  `npx openspec validate --all`; inspect before/after screenshots at the low-sun high-zoom view and
  the faded-run views, and fix any regressions.
- [ ] 3.3 Review the change (spec and code), apply findings, tick every task, and open the PR with
  screenshots and before/after comparisons.
