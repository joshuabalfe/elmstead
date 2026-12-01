# Tasks

## 1. Billboards

- [ ] 1.1 Draw room labels and furnishing labels as `billboard()` sprites, depth testing off, at their current render order and anchors in `src/frontend/scene/labels.ts`, and delete `flatLabel`, `FLAT_LABEL_BASE`, `labelYaw`, `flatLabels` and `updateOrientation`; `npm run typecheck` passes.
- [ ] 1.2 Remove `Labels.updateOrientation`, `ctx.updateLabelOrientation`, their calls in `engine.ts` and `walk.ts`, the camera "update" listener that fed them, `labelHeading` in `src/frontend/lib/view.ts` and its `describe` in `tests/viewer.test.ts`; `npm run typecheck` and `npx vitest run tests/viewer.test.ts` pass.
- [ ] 1.3 Add `sprite` and `depthTest` to the rows of `__elmsteadFurnishingLabels` and add the same hook for room labels in `context.ts`; viewer tests in `tests/viewer-presentation.test.ts` assert every room and furnishing label is a sprite with depth testing off, in a low oblique view and a top view; `npx vitest run tests/viewer-presentation.test.ts` passes.

## 2. Hiding

- [ ] 2.1 Hide the room and furnishing label groups while the roof over their storey is drawn, and recompute on a Roof-notch change; a viewer test on a roofed model covers the Roof notch, its top floor and an unroofed model; `npx vitest run tests/viewer-roof.test.ts tests/viewer-presentation.test.ts` passes.
- [ ] 2.2 Hide the labels in first-person mode and show them again on exit; a viewer test covers both, following `tests/viewer-storey-selection.test.ts`'s walk-mode pattern; the test file passes.

## 3. Look and docs

- [ ] 3.1 Take before and after pictures of an oblique corner view and the Roof notch with labels on, for the example cottage furnished revision and one roofed model, with the `inspect-the-rendered-output` skill (before from `main`); check the labels are readable and none draws over the roof, and keep the pictures out of the branch for the PR description.
- [ ] 3.2 Reword `docs/rendering.md` (the room label and furnishing label bullets, which describe flat planes that yaw) and the header comment in `engine.ts`; `npm run format:check` passes.
- [ ] 3.3 `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.
