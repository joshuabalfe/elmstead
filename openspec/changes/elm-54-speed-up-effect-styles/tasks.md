# Tasks

## 1. Lower resolution while moving

- [ ] 1.1 In `StyledRenderer`, detect camera motion (position, rotation, zoom, projection) and fit the composer at `min(display ratio, MOVING_PIXEL_RATIO)` until 150 ms after the last change, then at the display ratio. Give effects the effect's ratio, width and height. Draw the overlay stage at the display's ratio.
- [ ] 1.2 Report the effect's pixel ratio and whether it is moving in `describe()` and `__elmsteadRenderInfo` (`src/shared/viewer-hooks.ts`).
- [ ] 1.3 Make a snapshot always draw at the full ratio.

## 2. Half-resolution cleanup

- [ ] 2.1 Run the sketch's eight morphology passes on half-size buffers, with a downsample first, and the despeckle at full size, correcting its slope term for the buffer's scale.
- [ ] 2.2 Compare pictures of the old and the new look (cottage and elmstead, pixel ratios 1 and 2) and judge by looking that ink lines, hatching and cracks are as before.

## 3. Tests and docs

- [ ] 3.1 A step of `tests/viewer-styles.test.ts`: the effect is at a reduced ratio while the camera moves, and back at the display's ratio at rest. Run the style group, `npm run test:changed`, typecheck, format and `npx openspec validate --all`.
- [ ] 3.2 Update `docs/rendering.md` (cost, the moving state, the cleanup's resolution).

## 4. Measure

- [ ] 4.1 Measure GPU CPU time per frame before and after, in software GL, for `blueprint` and `sketch`, at pixel ratios 1 and 2, moving and at rest, and put the table in the pull request.
- [ ] 4.2 Open: a frame time on real hardware (the viewer has no on-screen frame counter; a later change can add `?perf=1`).
