# Tasks

## 1. Failing tests first

- [x] 1.1 In `tests/diff.test.ts`, add tests that moving a wall's start marks its canopy and surround changed, sliding its end does not, and a changed canopy does not mark its wall; see them fail on main (`npx vitest run tests/diff.test.ts`).
- [x] 1.2 In `tests/patch.test.ts`, add tests that a changed canopy puts no wall in `geometryChanged`, and that a recess from one layer and a door from a later one make the wall merged; see the second fail on main.

- [x] 1.3 In `tests/patch.test.ts` and `tests/diff-parts.test.ts`, add tests that a dormer and a roof window are merged when one layer tilts their plane and a later one changes them (and not when the last layer holds both), and that a recess removed or widened on a slid wall leaves the wall whole; see them fail with the roof lookups, or the removed-side and changed-side of the recess rule, taken out.

## 2. The host table

- [x] 2.1 Add `Host` and a required `host` to `KindEntry` in `src/shared/schema/kinds.ts`, fill it for every storey and component kind, and add `hostOf(node)`; `npm run typecheck` passes.

## 3. Derive the diff modules from it

- [x] 3.1 Replace `propagateToOpenings` and `propagateRecesses` in `src/shared/diff/index.ts` with one pass over hosted elements and one for `body` hosts, keeping the slid-wall exemption and the plane-frame rule; `tests/diff.test.ts` passes, old and new tests.
- [x] 3.2 Derive `hostOf` in `src/shared/diff/patch.ts` from the table (`cut` and `body`); `tests/patch.test.ts` passes.
- [x] 3.3 Derive the recess rule in `src/shared/diff/parts.ts` from `body` hosts; `tests/diff-parts.test.ts` passes.
- [x] 3.4 In `composeRevisions`, count a hosted element's host in its picture, so a canopy or window changed by one layer on a wall moved by another is merged; a test in `tests/patch.test.ts` fails without it.

## 4. Docs and checks

- [x] 4.1 Update `docs/modelling.md` (what the diff counts as changed), `docs/development.md` (the kind table's `host`), `docs/rendering.md` (what a stack draws from the composed model) and the `add-support-for-new-element-types` skill (the `host` question).
- [x] 4.2 Rebuild the Elmstead revisions and compare their diff files with main's; take a before and after Diff picture of a wall with a canopy moved (from a revision or a test fixture) and attach it to the PR.
- [x] 4.3 `npx openspec validate --all`, `npm run test:changed`, `npm run typecheck` and `npm run format` pass.
