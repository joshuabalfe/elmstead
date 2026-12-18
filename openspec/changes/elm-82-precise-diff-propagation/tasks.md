# Tasks

## 1. Roof windows and dormers follow their plane

- [x] 1.1 Add failing tests in `tests/diff.test.ts` for the new "Other plane of the roof changed" and "Plane outline changed" scenarios (a roof window or dormer on an unchanged plane, or on one whose outline alone changed, is not listed), and verify they fail with `npm run test:unit -- tests/diff.test.ts`
- [x] 1.2 Make `propagateToOpenings` compare by plane id, so an opening is changed only when its plane is added or changed; verify the new tests and the existing "Pitch changed" and "Other roof changed" scenarios pass

## 2. A wall's end sliding along its line does not reach openings or recesses

- [x] 2.1 Add failing tests in `tests/diff.test.ts` for "Wall lengthened", "Wall shortened", "Wall end turned", "Wall lengthened and thickened" (openings) and "Wall lengthened" (recess); verify they fail
- [x] 2.2 In `propagateToOpenings` and `propagateRecesses`, skip a host wall whose only change is its end moving along its own line; verify the new tests and the existing "Wall start moved" and "Wall thickened" scenarios pass

## 3. A changed roof colours only its changed planes

- [x] 3.1 Add failing tests for `statusById` in `tests/viewer-roof-diff.test.ts` (unchanged plane of a changed roof is not coloured; added and removed roofs still colour every plane; lost plane still a ghost); verify they fail
- [x] 3.2 Change `statusById` in `src/frontend/lib/diff.ts` to give a changed roof's status only to its added or changed planes; verify the tests and `tests/viewer-diff*.test.ts` pass
- [x] 3.3 Add a test that the Elmstead stairwell extension's diff no longer lists `dormer-front-attic`, `window-bedroom` or `window-bedroom-first`, and colours only `roof-attic-rear`; verify with `npm run test:changed`

## 4. The gained and lost parts of an element

- [x] 4.1 Add failing tests in `tests/diff-parts.test.ts` for the "A changed element's gained and lost parts" scenarios (wall ends sooner, extended, notch cut from a roof plane, another field changed too, covering only), and verify they fail
- [x] 4.2 Add `changedParts` in `src/shared/diff/parts.ts` for walls, slabs, rooms and roof planes; verify the tests pass
- [x] 4.3 Write `parts` in `diff.json` (`src/backend/cli/run.ts`) and extend its test; verify a rebuild is byte-identical

## 5. Drawing the parts in the viewer

- [x] 5.1 Add the region-to-clip-planes helper (`src/frontend/lib/` with a unit test): a polygon with holes to convex pieces and their vertical clip planes; verify with a unit test on a notch polygon
- [x] 5.2 In the dresser, draw an element's gained part from the revision's mesh and its lost part from the base ghost's mesh, clipped, and leave the element plain; verify with a browser test on the example cottage's wall (lost and gained)
- [x] 5.3 Keep parts with their storey's visibility, solid under Transparency, and cleared on undress; verify in the browser test
- [x] 5.4 Check Elmstead: `wall-rear*` show a red ghost for the stretch they lost and `roof-attic-rear` its notch, and no unchanged part is yellow

## 6. Spec, docs and pictures

- [x] 6.1 Update `docs/` wherever it describes which elements a diff lists (grep for "host wall" and "roof window" under `docs/`), and verify no page still says an opening follows any change to its roof or wall
- [x] 6.2 Run `npx openspec validate --all`, `npm run typecheck` and `npm run format`, and verify they pass
- [ ] 6.3 Take the Elmstead stairwell extension's Diff picture before and after with the `inspect-the-rendered-output` skill, and verify the front slope and the front dormer are no longer yellow

## Workflow follow-up

- Archive the change after review with `openspec-archive-change`.
- Follow-up change: highlight only the changed part of an element in Diff mode.
