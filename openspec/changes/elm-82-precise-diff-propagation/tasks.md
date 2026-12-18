# Tasks

## 1. Roof windows and dormers follow their plane

- [x] 1.1 Add failing tests in `tests/diff.test.ts` for the new "Other plane of the roof changed" scenarios (roof window and dormer on an unchanged plane are not listed), and verify they fail with `npm run test:unit -- tests/diff.test.ts`
- [x] 1.2 Make `propagateToOpenings` compare by plane id, so an opening is changed only when its plane is added or changed; verify the new tests and the existing "Pitch changed" and "Other roof changed" scenarios pass

## 2. A wall's end sliding along its line does not reach openings or recesses

- [x] 2.1 Add failing tests in `tests/diff.test.ts` for "Wall lengthened", "Wall shortened", "Wall end turned", "Wall lengthened and thickened" (openings) and "Wall lengthened" (recess); verify they fail
- [x] 2.2 In `propagateToOpenings` and `propagateRecesses`, skip a host wall whose only change is its end moving along its own line; verify the new tests and the existing "Wall start moved" and "Wall thickened" scenarios pass

## 3. A changed roof colours only its changed planes

- [x] 3.1 Add failing tests for `statusById` in `tests/viewer-roof-diff.test.ts` (unchanged plane of a changed roof is not coloured; added and removed roofs still colour every plane; lost plane still a ghost); verify they fail
- [x] 3.2 Change `statusById` in `src/frontend/lib/diff.ts` to give a changed roof's status only to its added or changed planes; verify the tests and `tests/viewer-diff*.test.ts` pass
- [x] 3.3 Add a test that the Elmstead stairwell extension's diff no longer lists `dormer-front-attic`, `window-bedroom` or `window-bedroom-first`, and colours only `roof-attic-rear`; verify with `npm run test:changed`

## 4. Spec, docs and pictures

- [x] 4.1 Update `docs/` wherever it describes which elements a diff lists (grep for "host wall" and "roof window" under `docs/`), and verify no page still says an opening follows any change to its roof or wall
- [x] 4.2 Run `npx openspec validate --all`, `npm run typecheck` and `npm run format`, and verify they pass
- [ ] 4.3 Take the Elmstead stairwell extension's Diff picture before and after with the `inspect-the-rendered-output` skill, and verify the front slope and the front dormer are no longer yellow

## Workflow follow-up

- Archive the change after review with `openspec-archive-change`.
- Follow-up change: highlight only the changed part of an element in Diff mode.
