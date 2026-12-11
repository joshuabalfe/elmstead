# Tasks

## 1. Camera parameter

- [x] 1.1 In `src/frontend/lib/view.ts`, extend `parseCameraSpec` to accept six or seven numbers (zoom is the optional seventh), add `formatCameraSpec` (micrometres, four significant figures for zoom) and `parseProjection` (`ortho` or perspective), with unit tests for the accepted forms, rounding and rejection of other lengths.
- [x] 1.2 Capture `camera` and `proj` from the URL at start in `createViewer`, apply them only on the first open, and drop a `proj` that has no `camera`.

## 2. Orthographic restore and conversion

- [x] 2.1 Make `setCamera` restore an orthographic camera (switch projection, `setLookAt`, `zoomTo`) or a perspective one, from the parsed spec.
- [x] 2.2 Add `toggleOrthographic()` to the engine API, converting with the height at the target held fixed in both directions, and refusing in first-person mode.
- [x] 2.3 Add `orthographic` to the store, kept in step with the projection manager's `onChanged` and set after the first view.

## 3. URL follows the camera

- [x] 3.1 Add the debounced writer on the controls' `update` event, armed after the first model is ready, writing `camera` and `proj`, dropping `view`, skipping snapshot and first-person mode and unchanged values, and cleaned up on dispose.
- [x] 3.2 Check a model change frames the new model and that revision switches and rebuilds keep the camera.

## 4. Orthographic switch

- [x] 4.1 Add the Orthographic `ToolSwitch` to the Camera group in `Toolbar.tsx`, beside First Person, disabled and Off in first-person mode.

## 5. Tests

- [x] 5.1 Viewer test: move the camera, read `camera` and `proj` from the URL, open that URL in a fresh page, and compare position, target, zoom and projection from `__elmsteadRenderInfo`, for both projections.
- [x] 5.2 Viewer test: the switch converts orthographic to perspective and back, the height at the target holds, a snap flips the switch, first-person mode disables it, and snapshot mode writes nothing.
- [x] 5.3 Viewer test: a model change does not re-apply the previous camera.
- [x] 5.4 Update any existing test that asserts the URL or the camera parameter.
- [x] 5.5 Viewer tests for a resized window, a turned plan's Top view, a truncated camera, a model the URL named that failed to open, and a double-clicked switch.

## 6. Docs and skill

- [x] 6.1 Update `docs/rendering.md`: the `camera` seventh value, `proj`, the live URL, and the Orthographic switch.
- [x] 6.2 Update `.agents/skills/inspect-the-rendered-output/SKILL.md`: a pasted viewer URL's query goes straight into the screenshot recipe; add `proj` and the zoom to the parameter table.

## 7. Finish

- [x] 7.1 Take a screenshot of the Camera section with the switch, and of a perspective and an orthographic view of one URL pose, with the `inspect-the-rendered-output` recipe, for the PR description.
- [x] 7.2 `npm run format`, `npm run typecheck`, `npm run test:changed` and `npx openspec validate --all` pass; no generated file needs regenerating.
