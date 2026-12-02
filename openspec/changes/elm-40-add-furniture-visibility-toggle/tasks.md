# Tasks

## 1. Switch and view flag

- [x] 1.1 Add `furniture: boolean` to `ViewerState` and `initialState` (on) in `src/frontend/state/store.ts`, and add the **Show Furniture** switch beside **Show Furniture Labels** in `src/frontend/components/Toolbar.tsx`, verified by `npm run typecheck` and a toolbar render in the viewer test page.
- [x] 1.2 Add `furniture` to the engine's `viewState`, read from `?furnishings=0|1` (on by default and in snapshots), and implement `toggleFurniture` through `applyViewChange` in `src/frontend/scene/engine.ts`, verified by `npm run typecheck` and a viewer test that opens `?furnishings=0` with the switch reading off.

## 2. Hide furnishing geometry with the storeys

- [x] 2.1 In `src/frontend/scene/storey-motion.ts`, cache the local ids of items whose Elmstead id is a furnishing and leave them out of a storey's `items` when the flag is off, verified by unit coverage of the item grouping and by `npm run typecheck`.
- [x] 2.2 Make the toggle finish any sweep and reapply the storey selection instantly so hidden furniture never reappears during a floor change, verified by a `tests/viewer-presentation.test.ts` test that hides furniture, steps storeys, and compares against a stripped model.
- [x] 2.3 Add viewer tests that `?furnishings=0` matches a model with no furnishings in plan and IFC style, and that turning the switch back on restores the furniture, verified by `npm run test:fast` or `npm test` for the presentation file.

## 3. Hide furnishing labels with the furniture

- [x] 3.1 Gate `furnishingGroup.visible` in `updateAnnotationVisibility` (`src/frontend/scene/labels.ts`) on the furniture flag read through `SceneContext`, leaving the **Show Furniture Labels** switch's own state alone, verified by `npm run typecheck`.
- [x] 3.2 Add `tests/viewer-labels.test.ts` coverage that `?furnishings=0` reports no drawn furnishing labels while the label switch still reads on, and that showing furniture restores them, verified by the test passing.

## 4. Hide furnishing Diff dressing

- [x] 4.1 Filter furnishing ids out of `itemsByStatus` in `src/frontend/scene/dress.ts` — from the shown model for added/changed and from the ghost base for removed — while the flag is off, verified by `npm run typecheck`.
- [x] 4.2 Add a Diff viewer test that a hidden added furnishing has no outline and a hidden removed furnishing is absent from `window.__elmsteadGhosts`, and that showing furniture restores both, verified by the test passing.

## 5. Docs and full checks

- [x] 5.1 Document **Furniture** and `?furnishings=0|1`, and its relationship to `?furniture=`, in `docs/rendering.md`, verified by reading the rendered Markdown.
- [x] 5.2 Run `npm test`, `npm run typecheck` and `npm run format` and confirm all pass; regenerate any snapshots the toggle changes.

## 6. Nest the labels switch under the furniture switch

- [x] 6.1 Add a `nested` variant to `ToolSwitch` and draw **Furniture Labels** indented under **Furniture** with a connector in `Toolbar.tsx` and `styles.css`, verified by the switch appearing indented in a viewer screenshot.
- [x] 6.2 Disable the child while furniture is hidden without changing its checked state, and re-enable it when furniture returns, verified by `tests/viewer-labels.test.ts` asserting the disabled flag and `isChecked` across a toggle.
- [x] 6.3 Shorten the three switch labels to **Room Labels**, **Furniture** and **Furniture Labels**, and use those names in the docs and delta spec, verified by the labels fitting on one line in the viewer screenshot.
- [x] 6.4 Update `docs/rendering.md`, then run `npm test`, `npm run typecheck` and `npm run format` and confirm all pass.

## 7. Ready after first-person mode starts

- [x] 7.1 Await `walk.enter` in `start()` so `window.__elmsteadReady` follows the label hiding and the camera handover, verified by the `tests/viewer-labels.test.ts` walk test passing in a full-file run.
