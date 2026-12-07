# Tasks

## 1. Foundation

- [x] 1.1 Add `src/frontend/lib/view-style.ts` with the style ids (`plan`, `ifc`, `blueprint`, `sketch`, `tiltshift`), their labels and one-line descriptions, `parseStyle(params, snapshot)` (unknown or missing falls back to `plan` interactively and `ifc` in a snapshot) and `isPostProcessed(id)`, verified by `npm run typecheck`.
- [x] 1.2 Add `src/frontend/scene/effects/types.ts` with the `StyleEffect` interface (id, optional background colour and grid visibility, optional per-material patch hook, optional `createPasses(ctx)`, optional per-frame uniform update, `dispose()`) and `src/frontend/scene/effects/index.ts` with the registry, verified by `npm run typecheck`.
- [x] 1.3 Add stub `create<Name>Effect()` factories in `effects/blueprint.ts`, `effects/sketch.ts` and `effects/tiltshift.ts` (each a flat colour tint through a `ShaderPass`) and register them, so every style is provably end to end, verified by `npm run typecheck`.
- [x] 1.4 Add `src/frontend/scene/post.ts`: a `SimpleRenderer` subclass whose `update()` renders with `EffectComposer`, `RenderPass`, the effect's passes and `OutputPass` only when the active style has passes, and calls `renderer.render(scene, camera)` exactly as before otherwise; follow container resize and pixel ratio; dispose the composer and targets, verified by `npm run typecheck`.
- [x] 1.5 Draw the overlays after the effect: hide every overlay (the marked direct children of the scene, see `scene/overlay-mark.ts`) for the effect passes, then render them in a second pass over the result with `autoClear` off and depth cleared, verified by a viewer test that the room, furnishing and constraint labels' pixels under each effect are those of `ifc` style, and by a mutation check that a tinted label fails it.
- [x] 1.6 Make `createStyle` in `src/frontend/scene/style.ts` runtime-switchable: replace the fixed `Presentation` with a current style id and `setStyle(id)`; give every `onBeforeCompile` patch a distinct `customProgramCacheKey`, set `needsUpdate` and drop the renderer's record of the material (three.js keeps the last program's uniforms), and re-patch or unpatch the materials Fragments creates later (faded xray copies, stair materials), verified by a unit test that plan to ifc to plan restores the original materials' patches.
- [x] 1.7 Add `chooseStyle(id)` to `ViewerApi` and `style` to the store and `initialState` in `src/frontend/state/store.ts`; in `engine.ts` read `?style=` through `parseStyle`, keep `?style=` in the URL with `replaceState` as other view state does, apply the style without reloading the model or changing the camera, storeys, revision or Diff, and queue it with the frame held (not through `applyViewChange`, which also rebuilds labels, Diff and dressing) so a switch lands complete, verified by `npm run typecheck`.
- [x] 1.8 Add the **Style** selector to `src/frontend/components/Toolbar.tsx` as a Blueprint.js `HTMLSelect` with id `style` in its own nav group, each option's description as its tooltip and the current one written under it, verified by the selector appearing in a viewer screenshot.
- [x] 1.9 Make `createStyle` read a narrow `StyleHost` instead of the whole `SceneContext`, so it is unit-tested with a small fake and the root `tsc` program does not pull in the frontend's global `Window` declarations, verified by `npm run typecheck` and `tests/style-effects.test.ts`.
- [x] 1.10 Add the `browser-styles` group (`tests/viewer-styles.test.ts`) to `vitest.config.ts` and the CI matrix, verified by `tests/ci-config.test.ts`.
- [ ] 1.11 Confirm `plan` and `ifc` are untouched: the existing viewer tests (which pin `?style=plan` or `?style=ifc`) pass unchanged and `npm run render` produces identical 3D PNGs, verified by `npm test`.

## 2. Blueprint

- [ ] 2.1 Make the blueprint effect a blue-paper drawing: a deep blue background with a faint drawing grid, white line-work from edge detection on depth and normals, fills reduced to a near-paper blue, unlit, as pure functions of screen position, in `effects/blueprint.ts` only.
- [ ] 2.2 Add `tests/effect-blueprint.test.ts` checking that the background is blue, that edges are drawn white and that a second render is identical, verified by the test passing.

## 3. Sketch

- [ ] 3.1 Make the sketch effect a hand-drawn drawing: ink outlines wobbled by a position-hashed noise, a paper tint with grain, and hatched shading that darkens with the surface's lighting, in `effects/sketch.ts` only and with no dependence on time.
- [ ] 3.2 Add `tests/effect-sketch.test.ts` checking that the picture has paper-coloured background, ink outlines and hatching, and that two renders are byte-identical, verified by the test passing.

## 4. Tilt-shift

- [ ] 4.1 Make the tiltshift effect a miniature: a sharp middle band with the top and bottom bands blurred in proportion to their distance from it, and boosted saturation and contrast, in `effects/tiltshift.ts` only.
- [ ] 4.2 Add `tests/effect-tiltshift.test.ts` checking that the middle band keeps its detail while the outer bands lose it and that colour is more saturated than `ifc`, verified by the test passing.

## 5. Docs

- [x] 5.1 Document the five styles, the **Style** selector, the `?style=` values and defaults, that snapshots keep `ifc`, that the effects are deterministic, and how to add a style (one effect file and a registry line), in the viewer section of `docs/rendering.md`, verified by reading the rendered Markdown.
- [x] 5.2 Update the sentence about `?style=ifc` or `?style=plan` in `docs/rendering.md` and the header comment in `src/frontend/scene/engine.ts` to list every id.

## 6. Tests

- [x] 6.1 Add `tests/view-style.test.ts` (a unit test) covering the id list, labels, `parseStyle` for each id, an unknown value, a missing value in both modes, and which styles are post-processed.
- [x] 6.2 Add viewer tests that the selector lists five styles, that choosing one changes the picture and the URL without reloading, that choosing the same style again changes nothing, and that the camera, shown storeys and revision are kept across a switch, verified by the tests passing.
- [x] 6.3 Add a viewer test that a switch from `plan` to `ifc` and back gives the original `plan` pixels, and that a snapshot with no `?style=` is unchanged from `ifc`.
- [x] 6.4 Add viewer tests that room and furnishing labels, constraint labels and spans and a measurement are drawn as in `ifc` style under each effect, and that an effect composer follows a container resize.
- [ ] 6.5 Run `npm test`, `npm run typecheck` and `npm run format`, regenerate nothing by hand, and confirm all pass.
