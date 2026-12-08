# Tasks

## 1. Sun maths, state and URL

- [ ] 1.1 Add `src/frontend/lib/sun.ts`: `parseSun` (absent, empty or non-finite is off; finite is
      clamped to 0..1), `sunDirection(u, northAngle)` returning the unit vector toward the sun, and
      `sunLighting(u)` returning the light colour and intensity. Verify with `tests/sun.test.ts`
      covering south-east/south/south-west at `northAngle` 0, a turned model, absent/empty/`abc`/
      `Infinity`/`2`/`-1`/`0`/`0.75`, and a warmer, dimmer light at the arc's ends; `npm run
    test:unit` passes.
- [ ] 1.2 Add `sun: number | null` to `ViewerState` and `initialState` in
      `src/frontend/state/store.ts`, and include it in the engine's initial store reset
      (`src/frontend/scene/engine.ts`, the `store.set` that resets every mode) so a remounted viewer
      starts from its own URL. Verify `npm run typecheck` passes.
- [ ] 1.3 Wire `?sun=` at startup in `src/frontend/scene/engine.ts`: parse it into `viewState.sun`,
      rewrite the URL to the clamped value, remove an invalid value, and leave the style alone
      (`?sun=` does not select a style; the control writes `style=ifc` when it switches). Verify
      with the first cases in `tests/viewer-sun.test.ts` (`?style=ifc&sun=0.75` opens sunlit;
      `?sun=0.75` alone opens the default style with the value kept; `?sun=0` is on at south-east;
      `?sun=2` becomes `?sun=1`; `?sun=abc` is removed) and `npm run typecheck`.

## 2. Light rig and shadows

- [ ] 2.1 Add `src/frontend/scene/sun.ts`: a rig that owns a `DirectionalLight` and its target, at
      the model's bounding-box centre; hides OBC's directional light; reads the live ambient colour
      and intensity, lowers the ambient to the tuned level (start around 0.65), and restores the
      stored values on deactivate/dispose; applies `sunDirection`/`sunLighting`; sets
      `world.renderer.three.localClippingEnabled = true`; and disposes everything it adds. Create and
      dispose it from `src/frontend/scene/engine.ts`, pass `northAngle` when the model JSON lands
      (`engine.ts:393`), and pass the model bounds after `box = model.box.clone()`. Verify with
      `npm run typecheck` and `?sun=0.5&style=ifc` in `npm run view`: the south side is lit and the
      ambient is visibly lower than with the sun off.
- [ ] 2.2 Enable `world.renderer.three.shadowMap` with `autoUpdate = false`, a 2048² PCF map and a
      small `normalBias`. Fit the shadow camera to the full model box plus `GROUND_MARGIN` (5 m,
      converted from millimetres), call `light.shadow.camera.updateProjectionMatrix()` after every
      fit, and refit on each load, rebuild and revision switch. Dirty the map through a rig
      `invalidate()` called at the engine's settle points: the end of `load` (after
      `fragments.core.update(true)`, `storeyMotion.apply` and `style.apply`), inside
      `applyViewChange` before the frame hold is released, `chooseStyle`, and the storey-motion
      sweep's settle. Verify with
      `?sun=0.5&style=ifc`: the ground receives a building shadow; hiding a storey and toggling
      furniture refresh it; a model whose footprint exceeds 10 m has no shadow cut off.
- [ ] 2.3 Attach shadow flags to each model that becomes current (load, rebuild, revision switch)
      and detach the previous model. On attach, iterate the existing `model.tiles` and also
      subscribe to `tiles.onItemSet`; mark shell meshes `castShadow`/`receiveShadow`, mark the
      ground/terrain `receiveShadow`, and classify glazing from `STYLES.glazing`
      (`src/shared/ifc/styles.ts`) so it receives but does not cast. Never attach the Diff ghost
      model; leave stair-edge `LineSegments`, diff outlines, labels and measurement layers
      untouched. Verify with screenshots of a window (sunlight passes through), a Diff ghost (no
      shadow), and a storey toggle; `__elmsteadSun` reports the expected caster and receiver counts.
- [ ] 2.4 Mirror the resting section plane (the `sweepPlanes` array in
      `src/frontend/scene/storey-motion.ts`, holding the sweep's `THREE.Plane`) onto each shell
      material's `clippingPlanes` with `clipShadows = true`, assign the **same** array and keep it
      for as long as the rig is active; add it to new materials through the material hook; clear it
      only on deactivate/dispose. Verify a storey shown alone with a downpipe cut at the floor: the
      part above the cut casts no shadow.
- [ ] 2.5 Re-apply the sun state after a lost WebGL context swaps the renderer: set
      `localClippingEnabled`, `shadowMap.enabled`, the map type, `autoUpdate = false`, the camera fit
      and a `needsUpdate`, and release the old shadow map. Verify by forcing a context loss with the
      `WEBGL_lose_context` extension in the existing `tests/viewer-hot-reload.test.ts` group or a
      `tests/viewer-sun.test.ts` case, and with `npm run typecheck`.
- [ ] 2.6 Add `tests/viewer-sun.test.ts` cases for the shadow rules: with `?sun=0.5&style=ifc`, the
      picture differs from the no-sun picture and the ground is visibly darker in shadow; glazing
      casts none; the section-plane downpipe casts none above the cut; the Diff ghost casts none; a
      hidden storey casts none; labels, constraints and a measurement are unchanged and are not
      casters; Transparency keeps the full silhouette. Verify the group passes.
- [ ] 2.7 Extend `tests/viewer-sun.test.ts` with determinism and extent: two loads with the same
      `?sun=` match pixel for pixel; `?snapshot=1&sun=0.75` is reproducible, shows the sun and draws
      no Sun control; a larger revision and a wider rebuild draw complete shadows; a turned model
      (`models/elmstead`, `northAngle` 153) casts its midday shadow on the true-north side. Verify
      the group passes and `window.__elmsteadReady` never fires before `__elmsteadSun` reports the
      rig active.
- [ ] 2.8 Add `window.__elmsteadSun` to `src/shared/viewer-hooks.ts` and implement it in
      `src/frontend/scene/engine.ts`: `{ active, value, bounds, casters, receivers, overlays }` for
      the browser tests. Verify the cases in 2.6 and 2.7 use it and pass.
- [ ] 2.9 Register the new browser group: add `"browser-sun": ["tests/viewer-sun.test.ts"]` to
      `GROUPS` in `vitest.config.ts` and a `- group: browser-sun` row to the matrix in
      `.github/workflows/ci.yml`. Verify `tests/ci-config.test.ts` and `tests/test-scope.test.ts`
      pass; `scripts/test-scope.ts` needs no change.
- [ ] 2.10 Update `docs/architecture.md`'s scene-module list with `scene/sun.ts` and
      `docs/rendering.md`'s viewer section with the sun and shadow look. Verify the described module
      and behaviour match the code.

## 3. Control, store and URL

- [ ] 3.1 Add the **Sun** `ToolSwitch` and the `SE`/`S`/`SW` `Slider` (`min=0`, `max=1`) to
      `src/frontend/components/Toolbar.tsx`, with distinct `sun` and `sun-slider` ids (the handle id
      through `handleHtmlProps`), `aria-label`, an `aria-valuetext` naming the nearest label, a
      disabled slider and a note outside `ifc`. Add an `inSunSlider` fact to
      `src/frontend/lib/shortcuts.ts` and map it from `closest("#sun-slider")` in
      `src/frontend/hooks/useViewerShortcuts.ts`. Verify with `tests/shortcuts.test.ts` cases for
      Left/Right and Up/Down while the slider is focused (`npm run test:unit`), and a DOM assertion
      for the three labels and the absence of clock text.
- [ ] 3.2 Implement the engine's `setSun`/`toggleSun` methods: turning on from `null` uses 0.5;
      turning on from a non-`ifc` style switches to `ifc` and writes `style=ifc`; switching away
      keeps the setting and `?sun=` but deactivates the rig; turning off removes `?sun=` and leaves
      the style. Verify with browser assertions on the store, the query string and
      `__elmsteadSun`.
- [ ] 3.3 Extend `tests/viewer-sun.test.ts` with the control: turning the sun on from a style other
      than `ifc` switches to `ifc` and writes `style=ifc`; dragging the slider moves the lit facade
      and the ground shadow in opposite directions; turning it off restores the no-sun picture
      exactly; `?style=ifc&sun=0.75` hydrates the slider; each other style with the sun on matches
      its no-sun picture pixel for pixel; switching back to `ifc` restores the sunlit picture.
      Verify the group passes.
- [ ] 3.4 Add the `sun` parameter and the Sun control to the URL table and viewer notes in
      `docs/rendering.md`. Verify the documented `?sun=` value opens the documented picture.

## 4. Integration

- [ ] 4.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; fix everything they
      report.
- [ ] 4.2 Run the full `npm test`. Verify every group passes, including `browser-sun`.
- [ ] 4.3 Run `npx openspec validate --all`. Verify the change and every spec validate.
- [ ] 4.4 Take before/after pictures with the `inspect-the-rendered-output` skill (ifc style with the
      sun off, on at 0, 0.5 and 1, a window close-up and a single-storey view) and include them in
      the pull request with their URLs, per `AGENTS.md`.
- [ ] 4.5 Check the no-sun picture against a build of `main` once, by hash or the inspect recipe
      (the precedent in `tests/viewer-styles.test.ts`), and record the query and result in the pull
      request. No committed baseline is added.

## Workflow follow-up

- Create the branch `elm-55-add-viewer-sun-and-shadows` and open a draft pull request titled
  `ELM-55: Add a sun and shadows to the viewer` as soon as the number is taken, so the next change
  sees it.
- Commit at each group boundary after `npm run test:changed`, `npm run typecheck` and
  `npm run format` pass, per `AGENTS.md`.
- Archive the change after the project's review requirements are satisfied.
