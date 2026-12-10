# Tasks

## 1. One source for the sun's floor and the shadow's fade

- [x] 1.1 Add `src/shared/geometry/sun.ts` exporting `SHADOW_MIN_ELEVATION = 20` and
      `SHADOW_FADE_MARGIN_MM = 2000`, and read them from `src/frontend/lib/sun.ts` (the arc's
      floor) and `src/frontend/scene/sun.ts` (the decal's margin). Add a unit test that the arc's
      lowest elevation equals the shared constant.

## 2. Derive the ground's margin from the building

- [x] 2.1 Add `buildingTopMm(model)`: the highest point above the ground level, taking each
      storey's `storeyTopMm` and `storey.elevation + planeTop(plane)` for its roof planes. Unit
      test it on a model with a pitched roof and on one with nothing to measure.
- [x] 2.2 Replace the fixed margin with `groundMargin(model) = max(GROUND_MARGIN,
ceil(height / tan(SHADOW_MIN_ELEVATION)) + SHADOW_FADE_MARGIN_MM)` and use it in
      `groundSurface`. Unit tests: a low building keeps 5 m, a 9 m building gets at least 25 m,
      and the result never shrinks with height.
- [x] 2.3 Keep `GROUND_MARGIN` as the documented floor and re-export nothing else; check every
      caller of `GROUND_MARGIN` uses the derived margin instead.

## 3. Outputs and tests

- [x] 3.1 Update the ground/IFC tests (`ground-surface`, `ground-ifc`, and Elmstead's IFC
      expectations) to the derived margin; regenerate `out/` for the models the tests build and
      confirm Elmstead's terrain extents.
- [x] 3.2 Update `viewer-ground`'s bounds tests to the derived margin, and run `browser-sun`: the
      sunken-area tests must still pass. The ground's fade stays solid out to the shadow reach, the
      sun's shadow camera fits the building rather than the grown ground, and the coverage mask
      scales with the ground's span (its texel about 75 mm), so the cut edge stays sharp.
- [x] 3.3 Confirm the plan pictures are unchanged, because the plan does not draw the derived
      ground.

## 4. Describe the rule

- [x] 4.1 Update `docs/ifc.md`'s ground paragraphs (the fixed 5 m statements) and the Sun/ground
      text in `docs/rendering.md` to the derived margin.

## 5. Checks

- [x] 5.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; confirm all pass.

## 6. Follow-up

- [ ] 6.1 Archive the change and sync its deltas into `openspec/specs/` once merged.
