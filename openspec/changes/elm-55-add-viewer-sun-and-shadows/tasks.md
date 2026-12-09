# Tasks

## 1. Sun maths, state and URL

- [x] 1.1 Add `src/frontend/lib/sun.ts`: `parseSun` (absent, empty or non-finite is off; finite is
      clamped to 0..1), `sunDirection(u, northAngle)` returning the unit vector toward the sun, and
      `sunLighting(u)` returning the light colour and intensity. Verify with `tests/sun.test.ts`
      covering east/south/west at `northAngle` 0, a turned model, absent/empty/`abc`/
      `Infinity`/`2`/`-1`/`0`/`0.75`, and a warmer, dimmer light at the arc's ends; `npm run
test:unit` passes.
- [x] 1.2 Add `sun: number | null` to `ViewerState` and `initialState` in
      `src/frontend/state/store.ts`, and include it in the engine's initial store reset
      (`src/frontend/scene/engine.ts`, the `store.set` that resets every mode) so a remounted viewer
      starts from its own URL. Verify `npm run typecheck` passes.
- [x] 1.3 Wire `?sun=` at startup in `src/frontend/scene/engine.ts`: parse it into `viewState.sun`,
      rewrite the URL to the clamped value, remove an invalid value, and leave the style alone
      (`?sun=` does not select a style; the control writes `style=ifc` when it switches). Verify
      with the first cases in `tests/viewer-sun.test.ts` (`?style=ifc&sun=0.75` opens sunlit;
      `?sun=0.75` alone opens the default style with the value kept; `?sun=0` is on at east;
      `?sun=2` becomes `?sun=1`; `?sun=abc` is removed) and `npm run typecheck`.

## 2. Light rig and shadows

- [x] 2.1 Add `src/frontend/scene/sun.ts`: a rig that owns a `DirectionalLight` and its target, at
      the model's bounding-box centre; hides OBC's directional light; reads the live ambient colour
      and intensity, lowers the ambient to the tuned level (start around 0.65), and restores the
      stored values on deactivate/dispose; applies `sunDirection`/`sunLighting`; sets
      `world.renderer.three.localClippingEnabled = true`; and disposes everything it adds. Create and
      dispose it from `src/frontend/scene/engine.ts`, pass `northAngle` when the model JSON lands
      (`engine.ts:393`), and pass the model bounds after `box = model.box.clone()`. Verify with
      `npm run typecheck` and `?sun=0.5&style=ifc` in `npm run view`: the south side is lit and the
      ambient is visibly lower than with the sun off.
- [x] 2.2 Enable `world.renderer.three.shadowMap` with `autoUpdate = false`, a 4096² PCF map where
      the device's `maxTextureSize` allows it and a small `normalBias`. Fit the shadow camera to the
      full model box plus `GROUND_MARGIN` (5 m, converted from millimetres), call
      `light.shadow.camera.updateProjectionMatrix()` after every fit, and refit on each load,
      rebuild and revision switch. Fit the field to the current sun, and cover the footprint's
      diagonal plus the shadow reach so no shadow is cut or faded. Dirty the map through a rig
      `invalidate()` called at the engine's settle points — the end of `load` (after
      `fragments.core.update(true)`, `storeyMotion.apply` and `style.apply`), inside
      `applyViewChange` before the frame hold is released, `chooseStyle`, and the storey-motion
      sweep's settle — and as each streamed tile is marked. Verify with
      `?sun=0.5&style=ifc`: the ground receives a building shadow; hiding a storey, toggling
      furniture and zooming to stream tiles refresh it; a model whose footprint exceeds 10 m has no
      shadow cut off.
- [x] 2.3 Attach shadow flags to each model that becomes current (load, rebuild, revision switch)
      and detach the previous model. On attach, iterate the existing `model.tiles` and also
      subscribe to `tiles.onItemSet`; mark shell meshes `castShadow`/`receiveShadow`, mark the
      ground/terrain `receiveShadow`, and classify glazing from `STYLES.glazing`
      (`src/shared/ifc/styles.ts`) so it receives but does not cast. Never attach the Diff ghost
      model; leave stair-edge `LineSegments`, diff outlines, labels and measurement layers
      untouched. Verify with screenshots of a window (sunlight passes through), a Diff ghost (no
      shadow), and a storey toggle; `__elmsteadSun` reports the expected caster and receiver counts.
- [x] 2.4 Mirror the resting section plane (the `sweepPlanes` array in
      `src/frontend/scene/storey-motion.ts`, holding the sweep's `THREE.Plane`) onto each shell
      material's `clippingPlanes` with `clipShadows = true`, assign the **same** array and keep it
      for as long as the rig is active; add it to new materials through the material hook; clear it
      only on deactivate/dispose. Verify a storey shown alone with a downpipe cut at the floor: the
      part above the cut casts no shadow.
- [x] 2.5 Add a note to the design and the PR that a lost WebGL context is a known pre-existing
      limit (`docs/rendering.md:371-377`: the viewer is blank in every style because Fragments
      releases the model's CPU geometry). The rig still re-applies its own settings on
      `webglcontextrestored`, so it is ready if Fragments/OBC ever recovers the model; this change
      does not claim the picture returns. Verify the note says that.
- [x] 2.6 Add `tests/viewer-sun.test.ts` cases for the shadow rules: with `?sun=0.5&style=ifc`, the
      picture differs from the no-sun picture and the ground is visibly darker in shadow; glazing
      casts none; the section-plane downpipe casts none above the cut; the Diff ghost casts none; a
      hidden storey casts none; labels, constraints and a measurement are unchanged and are not
      casters; Transparency keeps the full silhouette. Verify the group passes.
- [x] 2.7 Extend `tests/viewer-sun.test.ts` with determinism and extent: two loads with the same
      `?sun=` match pixel for pixel; `?snapshot=1&sun=0.75` is reproducible, shows the sun and draws
      no Sun control; a larger revision and a wider rebuild draw complete shadows; a turned model
      (`models/elmstead`, `northAngle` 153) casts its midday shadow on the true-north side. Verify
      the group passes and `window.__elmsteadReady` never fires before `__elmsteadSun` reports the
      rig active.
- [x] 2.8 Add `window.__elmsteadSun` to `src/shared/viewer-hooks.ts` and implement it in
      `src/frontend/scene/engine.ts`: `{ active, value, bounds, casters, receivers, overlays }` for
      the browser tests. Verify the cases in 2.6 and 2.7 use it and pass.
- [x] 2.9 Register the new browser group: add `"browser-sun": ["tests/viewer-sun.test.ts"]` to
      `GROUPS` in `vitest.config.ts` and a `- group: browser-sun` row to the matrix in
      `.github/workflows/ci.yml`. Verify `tests/ci-config.test.ts` and `tests/test-scope.test.ts`
      pass; `scripts/test-scope.ts` needs no change.
- [x] 2.10 Update `docs/architecture.md`'s scene-module list with `scene/sun.ts` and
      `docs/rendering.md`'s viewer section with the sun and shadow look. Verify the described module
      and behaviour match the code.
- [x] 2.11 Light every style. Give the `plan` floors a `MeshLambertMaterial` carrier that draws
      their flat no-sun colour through `getShadowMask()`, so the sun only darkens a shadowed floor
      and the no-sun picture is unchanged. Gate the sketch's old faked ground shade on the sun
      being enabled. Keep the terrain's fade on OBC's no-sun lighting formula so the ground's
      colour does not change with the sun. Verify each style's no-sun canvas hash is unchanged and
      each style's sun-on picture differs.
- [x] 2.12 Draw the ground shadow in the effect styles. For `blueprint` and `sketch`, draw a
      full-screen overlay after `composer.render()` that reconstructs the ground from the scene
      depth, rejects ground hidden behind the building, and samples the light's depth texture
      (`light.shadow.map.depthTexture`, hardware PCF). Keep the in-scene `ShadowMaterial` decal only
      for the direct styles. Verify the sketch's wash survives with the sun on, the overlay sits
      above the style's picture and below the labels, and the shadow aligns with the `ifc` style's.
- [x] 2.13 Assert the shadow itself, not only the lighting change: with a fixed top view, sample a
      ground pixel under the building's midday shadow and one on open ground beyond it, and require
      the shadowed pixel to be markedly darker with the sun on while the open pixel is unchanged.
      Verify a broken shadow lookup or an absent decal fails the test.

## 3. Control, store and URL

- [x] 3.1 Add the **Sun** `ToolSwitch` and the `E`/`S`/`W` `Slider` (`min=0`, `max=1`) to
      `src/frontend/components/Toolbar.tsx`, with distinct `sun` and `sun-slider` ids (the handle id
      through `handleHtmlProps`), `aria-label`, an `aria-valuetext` naming the nearest label. Add an
      `inSunSlider` fact to `src/frontend/lib/shortcuts.ts` and map it from `closest("#sun-slider")`
      in `src/frontend/hooks/useViewerShortcuts.ts`. Verify with `tests/shortcuts.test.ts` cases for
      Left/Right and Up/Down while the slider is focused (`npm run test:unit`), and a DOM assertion
      for the three labels and the absence of clock text.
- [x] 3.2 Implement the engine's `setSun`/`toggleSun` methods: turning on from `null` uses 0.5 and
      leaves the style alone; turning off removes `?sun=` and leaves the style. Verify with browser
      assertions on the store, the query string and `__elmsteadSun`.
- [x] 3.3 Extend `tests/viewer-sun.test.ts` with the control: turning the sun on in any style keeps
      that style and writes no `?style=`; dragging the slider moves the lit facade and the ground
      shadow in opposite directions; turning it off restores the no-sun picture exactly;
      `?style=ifc&sun=0.75` hydrates the slider; every style draws with the sun on. Verify the group
      passes.
- [x] 3.4 Add the `sun` parameter and the Sun control to the URL table and viewer notes in
      `docs/rendering.md`. Verify the documented `?sun=` value opens the documented picture.

## 4. Integration

- [x] 4.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; fix everything they
      report.
- [x] 4.2 Run the full `npm test`. Verify every group passes, including `browser-sun`.
- [x] 4.3 Run `npx openspec validate --all`. Verify the change and every spec validate.
- [x] 4.4 Take before/after pictures with the `inspect-the-rendered-output` skill (ifc style with the
      sun off, on at 0, 0.5 and 1, a window close-up and a single-storey view) and include them in
      the pull request with their URLs, per `AGENTS.md`.
- [x] 4.5 Check the no-sun picture against a build of `main` once, by hash or the inspect recipe
      (the precedent in `tests/viewer-styles.test.ts`), and record the query and result in the pull
      request. No committed baseline is added.

## Workflow follow-up

- Create the branch `elm-55-add-viewer-sun-and-shadows` and open a draft pull request titled
  `ELM-55: Add a sun and shadows to the viewer` as soon as the number is taken, so the next change
  sees it.
- Commit at each group boundary after `npm run test:changed`, `npm run typecheck` and
  `npm run format` pass, per `AGENTS.md`.
- Archive the change after the project's review requirements are satisfied.
