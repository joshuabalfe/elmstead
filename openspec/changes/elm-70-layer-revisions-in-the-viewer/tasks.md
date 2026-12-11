# Tasks

## 1. Patches and composing

- [ ] 1.1 Add `applyDiff` and `composeRevisions` (with clash detection) to `src/shared/diff/`; unit tests cover each `model-diff` scenario, including a nested revision, run against `models/examples/example-cottage` and its revisions (`npm run test:unit`).
- [ ] 1.2 Add a pure stack module in `src/frontend/lib/` (check, uncheck with nested rules, step, URL parse and write, legacy `?model=a@b`); unit tests cover each stack, URL and step scenario.

## 2. Viewer state and URL

- [ ] 2.1 Replace the single `revision` in `store.ts` and `model-session.ts` with the stack, step and clashes; `?revisions=` and `?step=` round-trip in a unit test of the session.
- [ ] 2.2 Make the Existing row clear the stack and choosing a model reset it; covered by session tests.

## 3. Scene layers

- [ ] 3.1 Keep every applied layer's resident model in the scene, and hide the items each does not win, by `Tag`; a browser test shows two non-overlapping revisions together and one element drawn once.
- [ ] 3.2 Feed plan overlays, labels, hover and Diff from the composed JSON; a browser test shows a room added by an applied revision in the plan overlay.
- [ ] 3.3 Colour Diff per layer and draw ghosts for ids whose winner is a removal; a browser test with one revision matches today's Diff picture.
- [ ] 3.4 Take storey motion, sun casters, measure, horizon and constraint labels from the last applied layer; a browser test stacks two revisions and checks each still works.

## 4. Tree, shortcuts and clashes

- [ ] 4.1 Turn the revision rows into checkboxes with clash and not-applied marks in `Toolbar.tsx`; a component test covers each tree scenario.
- [ ] 4.2 Make Arrow Left and Right move the step in `useViewerShortcuts.ts`, keeping the scope rules; tests cover each step scenario.
- [ ] 4.3 Show clashes in the status line; a browser test with two revisions that change one wall names it.

## 5. Docs and finish

- [ ] 5.1 Update `docs/rendering.md` and the `inspect-the-rendered-output` skill for `?revisions=` and `?step=`, and `docs/modelling.md` where it says the viewer shows one revision.
- [ ] 5.2 Sync the delta specs into `openspec/specs/` and archive the change (`npx openspec validate --all` passes).
- [ ] 5.3 `npm run test:changed`, `npm run typecheck` and `npm run format` pass; the PR description has before and after pictures for a stack of two revisions.
