# Tasks

## 1. Billboards

- [ ] 1.1 Draw room labels and furnishing labels as `billboard()` sprites (depth testing is its default off), at their current render order and anchors in `src/frontend/scene/labels.ts`, with the room sprites in their own sub-group of the storey's label group; delete `flatLabel`, `FLAT_LABEL_BASE`, `labelYaw`, `flatLabels` and `updateOrientation`; `npm run typecheck` passes.
- [ ] 1.2 Remove `Labels.updateOrientation`, `ctx.updateLabelOrientation`, their calls in `engine.ts` and `walk.ts`, the camera "update" listener that fed them, `labelHeading` in `src/frontend/lib/view.ts` and its `describe` in `tests/viewer.test.ts`; `npm run typecheck` and `npx vitest run tests/viewer.test.ts` pass.
- [ ] 1.3 Add `sprite` and `depthTest` to the rows of `__elmsteadFurnishingLabels` and add the same hook for room labels in `context.ts`; tests in `tests/viewer-presentation.test.ts` assert every room and furnishing label is a sprite with depth testing off and that the dimension lines are still drawn; `npx vitest run tests/viewer-presentation.test.ts` passes.

## 2. Hiding

- [ ] 2.1 Add a `roofNotch()` accessor to the scene context and hide the room sub-group and the furnishing group, not the label group, while a roofed storey's roof is drawn, in `updateAnnotationVisibility`; a viewer test on a roofed model covers the Roof notch, the top floor below it and an unroofed model, and checks the dimension lines are not hidden by it; `npx vitest run tests/viewer-roof.test.ts tests/viewer-presentation.test.ts` passes.
- [ ] 2.2 Hide the same two groups while `ctx.isWalking()`, calling `updateAnnotationVisibility` on walk entry and exit (in `walk.ts` and `onWalkExit`); a viewer test covers entering and leaving first-person mode, following the walk pattern in `tests/viewer-storey-selection.test.ts`; the test file passes.

## 3. Look and docs

- [ ] 3.1 Take before and after pictures of an oblique corner view and the Roof notch with labels on, for the example cottage furnished revision and one roofed model, with the `inspect-the-rendered-output` skill (before from `main`); check the labels are readable and none draws over the roof, and keep the pictures out of the branch for the PR description.
- [ ] 3.2 Reword `docs/rendering.md` (the room label and furnishing label bullets, which describe flat planes that yaw) and the header comment in `engine.ts`; `npm run format:check` passes.
- [ ] 3.3 `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.
