# Tasks

Every migration task is verified by building every model and revision into a scratch
`ELMSTEAD_OUT_DIR` and comparing the `*.json` hashes with the baseline built on `origin/main`.

## 1. Baseline

- [x] 1.1 Build every model and revision on `origin/main` into a scratch directory and record the hashes of every `building.json`, `constraints.json` and `diff.json`; verify a second build gives the same hashes

## 2. Compass swings and reveals

- [x] 2.1 Add `swing(wall, { opensInto, hingeAt })`, accept that form in `door()` and a compass reveal face in `window()`, with tests in `tests/helpers.test.ts` for each scenario of "Door swings in compass terms" and "Window reveals in compass terms"; verify `npm run test:unit`
- [x] 2.2 Migrate every door swing and window reveal on an axis-aligned wall in `models/` to compass form and delete the "the wall runs plan X, so left is …" comments; verify the hashes match

## 3. Revisions: lookups and update

- [x] 3.1 Add `storeyOf`, `wallOf`, `roomOf`, `slabOf`, `openingOf`, `doorOf`, `windowOf`, `furnishingOf` and the `update(id, fn)` edit, with tests in `tests/revise-update.test.ts` for each scenario of "Typed lookups in revisions", "Update edits fail loudly" and the Update scenario; verify `npm run test:unit`
- [x] 3.2 Add a test that a nested revision's update sees its parent's version of the element; verify it passes
- [x] 3.3 Migrate the revisions' `find(...)!` and `as Door`/`as Window` lookups to the typed lookups and `update`, and make `attic-stair.ts` read its parent through `update` instead of the base model's modules; verify the hashes match

## 4. Roof maths

- [x] 4.1 Add `src/backend/model/roof.ts` (`pitchFrom`, `slopeLength`, `riseOver`, `runFor`, floored `undersideAt`/`topAt`), exported from the model API, with tests in `tests/roof-maths.test.ts`; verify `npm run test:unit`
- [x] 4.2 Migrate the hand-written pitch, slope-length and tangent sites in `models/`; verify the hashes match, and keep any site that would change as it was, noting it in the PR

## 5. Stair and slab helpers

- [x] 5.1 Make `stair()` take a storey or its id and an optional `{ name }`, and add `slab()`, with tests in `tests/helpers.test.ts` and `tests/stair.test.ts`; verify `npm run test:unit`
- [x] 5.2 Migrate Elmstead's hand-written `Stair` literals to `stair()` and the hand-written slab literals to `slab()`; verify the hashes match

## 6. The model API boundary

- [x] 6.1 Add `tests/model-imports.test.ts`, which fails when a file under `models/` imports from `src/` anything but the model API or the constraints API; verify it fails on main's three imports
- [x] 6.2 Export `wallLength` as `Mm` from the model API and move the three imports to it; verify the test passes and the hashes match

## 7. Docs and skills

- [x] 7.1 Teach the new helpers in `docs/modelling.md` (helpers and revisions sections) and the `edit-an-existing-building-model`, `start-a-new-building-model` and `propose-a-model-revision` skills; verify `npm run format:check`

## 8. Integration

- [x] 8.1 `npm run typecheck`, `npm run test:unit` and `npx openspec validate --all` pass, and the final hashes match the baseline

## Workflow follow-up

- `npm test` runs in full in a later serial stage, before the PR is marked ready.
- Archive the change after the PR is merged.
