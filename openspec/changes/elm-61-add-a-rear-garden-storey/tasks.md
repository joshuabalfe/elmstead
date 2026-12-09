# Tasks

## 1. Geometry helpers

- [ ] 1.1 Add `polygonsOverlap` to `src/shared/geometry/polygon.ts`: true when two simple polygons
      share area beyond the tolerance, false when they only touch along an edge or corner. Unit-test
      it with concave outlines, one polygon inside another, crossing shapes and edge-touching
      rectangles, and verify those tests pass.
- [ ] 1.2 Add `stairFootprints` to `src/shared/geometry/stair.ts` (a flight's rectangle, or a
      landing's or winder's outline) and make `stairPoints` in `src/shared/render/plan.ts` use it.
      Verify the plan-rendering unit tests still pass and the rendered plan is unchanged.

## 2. Stair check

- [ ] 2.1 Replace the next-storey rule in `checkStairs` with the spatial rule: a target may be any
      storey above, but a storey strictly between the two elevations whose slab or room floor lies
      beneath the stair's footprint is an ERROR. Keep the shared-elevation allowance. Verify with
      model-check tests: skipping a floor under the stair errors; passing over a storey whose floor
      is elsewhere passes; two storeys at the next level still pass.
- [ ] 2.2 Run `npm run check models/elmstead.ts` and `npm run check` on the example models, and
      verify no stair errors appear for the existing storeys.

## 3. Garden storey

- [ ] 3.1 Create `models/elmstead/garden.ts`: `storey-garden` at −1000 mm with `slab-rear-garden`
      (100 mm, `material: "ground"`, no offset) as its only element, recording that the level and
      the flat plane are provisional. Remove the garden from `models/elmstead/basement/index.ts`,
      list the new storey between the basement and the rear hall in `models/elmstead/index.ts`, and
      update the file-list comment. Verify with `npm run check models/elmstead.ts` and by inspecting
      the built JSON's storey elevations.
- [ ] 3.2 Update `tests/elmstead.test.ts`: the garden is its own storey at −1000 mm, its slab is
      ground, and its outline still runs from the patio's far edge 14 m out to the house width.
      Verify the Elmstead unit tests pass.
- [ ] 3.3 Add `storey-garden` to the viewer storey lists and stepping expectations
      (`tests/viewer-storey-keys.test.ts` and any selection test that enumerates every storey), and
      verify the browser storey-selection and storey-key tests pass.

## 4. Outputs and documentation

- [ ] 4.1 Run `npm run all models/elmstead.ts`, regenerate the committed plan/IFC snapshots with the
      repo's render command, and inspect the basement, garden and 3D pictures: the garden plan sheet
      is at −1000 mm, the basement sheet no longer draws it, the IFC ground is cut over it, and the
      viewer's plan style shows it above the patio. Verify the snapshot and IFC tests pass.
- [ ] 4.2 Update `docs/modelling.md` (and `docs/rendering.md` if its storey wording needs it) so the
      rear outside space is the patio on the basement and the garden as its own level; verify the
      documented commands and file references still exist.
- [ ] 4.3 Run `npx openspec validate --all`, `npm run test:changed`, `npm run typecheck` and
      `npm run format:check`; verify all pass, and take the before/after pictures the pull request
      needs.

## Workflow follow-up

- Open the pull request as a draft when the number is taken, and fill its description with the
  pictures from 4.3.
- Archive ELM-60 (merged, still open) before this change's specs are synced, or re-check the stair
  requirement afterwards.