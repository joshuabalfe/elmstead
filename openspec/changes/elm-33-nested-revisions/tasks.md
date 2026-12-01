# Tasks

## 1. Fixture

- [x] 1.1 Turn `tests/fixtures/revised/revisions/lean-to/` into a parent. Add `revisions/bench.ts`, which imports `../index.js` and adds one element. Add `revisions/terrace/index.ts`, which imports `../../index.js` and removes an element `lean-to` added. Add `revisions/terrace/revisions/Bad_Name.ts` for a bad nested name, and `revisions/Bad_Parent/index.ts` with `revisions/Bad_Parent/revisions/child.ts` for a bad parent name. Add a helper folder `revisions/shared/` with no `index.ts`. Verify that `npm run check` on each valid fixture exits 0, and that the existing `cli-revisions` tests still pass.

## 2. Paths and names

- [x] 2.1 Make `revisionOf` in `src/backend/paths.ts` walk up nested `revisions/` folders. It returns the direct parent as `basePath`, the root model as `model`, and the `@`-joined chain as `revision`. `modelName` gives `model@a@b`. Verify with new `tests/paths.test.ts` cases: a nested file revision, a nested folder revision, its `index.ts`, the helper folder (undefined) and a file revision's sibling (not nested).
- [x] 2.2 Check every name in the chain for kebab-case in `src/backend/cli/load.ts`, and name the segment that fails. Verify with a `load.test.ts` case for `terrace/revisions/Bad_Name.ts` and one for `Bad_Parent/revisions/child.ts`, whose ERROR names `Bad_Parent`.

## 3. Loading, CLI and diff

- [x] 3.1 Add `name` to `LoadedModel.base`, set from `modelName(rev.basePath)`. Replace both `split("@")[0]` uses in `src/backend/cli/index.ts` with it. Verify with a `cli-revisions` test: building `lean-to/revisions/bench.ts` writes `out/revised@lean-to@bench.{building.json,ifc,diff.json}`, the diff file names `revised@lean-to` as its base and lists only the added element, and the summary line reads `diff    revised@lean-to@bench: 1 added, 0 changed, 0 removed`.
- [x] 3.2 Verify, with `cli-revisions` tests, the parent-is-base behaviour from the `model-revisions` spec:
  - a nested revision with an extra storey fails against its parent's storeys;
  - a broken parent reports its own issues plus "the revision's base did not validate", and writes nothing;
  - building `lean-to` leaves `out/revised@lean-to@*` untouched.
- [x] 3.3 Verify that `render` on a nested revision writes its Diff snapshots with ghosts from the parent's IFC. When that IFC is missing, the WARNING should name the parent's path. Add a `cli-diff-snapshots.test.ts` case.

## 4. Constraints

- [x] 4.1 Make `loadConstraints` in `src/backend/constraints/load.ts` recurse to the nearest ancestor with a constraints file, keeping `revision.ownPath` as the nested revision's own path. Verify with `constraints.test.ts` cases for the nested scenarios in the `model-revisions` spec:
  - the parent has a constraints file, so the summary names the parent's file;
  - no constraints file between the nested revision and the model, so it is checked against the model's;
  - the nested revision has its own file, and building the parent does not read it.

## 5. Watch

- [x] 5.1 Make `targetFor` in `scripts/watch-targets.ts` descend nested `revisions/` folders. Verify with `tests/watch-targets.test.ts` cases for each scenario in the `dev-loop` delta: nested file, nested folder helper, nested constraints file, a parent change that does not cascade, a nested helper folder that is ignored, and `scopeFor` on a parent folder revision building a nested revision's change.

## 6. Viewer

- [x] 6.1 Rework `src/frontend/lib/revisions.ts` into a tree:
  - `splitName` keeps the model and the revision chain, and a `parentName` helper is added;
  - `groupModels` builds nodes, with `built: false` placeholders for parents that aren't built;
  - `defaultName` and `stepRevision` walk depth-first and skip unbuilt nodes.

  Verify with `tests/viewer-revision-names.test.ts` cases for the tree, the placeholders and the three stepping scenarios in the `ifc-viewer` delta.

- [x] 6.2 Render the revision tree recursively in `src/frontend/components/Toolbar.tsx`:
  - each row shows its own segment;
  - unbuilt parents are disabled;
  - every row above the selection is expanded;
  - choosing a row writes the full name to `?model=`.

  Verify with `tests/viewer-revisions.test.ts` cases for the tree, a shared link to a nested revision, choosing a nested row (the camera doesn't move) and Arrow Right into and out of a nested revision.

- [x] 6.3 Make `src/frontend/scene/diff-mode.ts`, and the ghost loading in the engine, use the parent's name for the base JSON and IFC, and make `reloadModel` in `src/frontend/scene/engine.ts` refresh Diff when the shown revision's parent is rebuilt, not only the root model. When the parent isn't built, the status line names the parent revision. Make the **Revision Diff** tooltip in `Toolbar.tsx` name the parent, or Existing for a top-level revision. Verify with a `tests/viewer-diff-mode.test.ts` case where only the nested step's changes are coloured, and a `tests/viewer-diff-ghosts.test.ts` case with a ghost of an element the parent added, plus a `tests/viewer-hot-reload.test.ts` case where rebuilding the parent refreshes a nested revision's Diff.

## 7. Docs

- [x] 7.1 Add a "Nested revisions" subsection to `docs/modelling.md#revisions`. It covers the layout, importing the parent (`../index.js` from a file revision, `../../index.js` from a folder revision), the `@` names, the base being the parent (diff, storeys, constraints), and rebuilding the parent before Diff. Update the propose-a-model-revision skill (`.agents/skills/propose-a-model-revision/SKILL.md`) to say when to nest a revision and when to make a sibling. Verify that the documented commands run on the fixture as written.

## 8. Integration

- [x] 8.1 Run `npm run format`, `npm run typecheck` and `npm test`, and verify all three pass. Run `npx openspec validate elm-33-nested-revisions --strict` and verify it passes.
- [x] 8.2 Build an example on Williamson Street. Turn `bathroom-into-bedroom-2.ts` into a folder revision (`bathroom-into-bedroom-2/index.ts`), adding a `../` to each relative import (`../../index.js`, `../../first/rooms.js`, `../../first/walls.js`, `../../../../src/...`). Check that its outputs and Diff are unchanged, then add a nested revision under it. Open it in the viewer with `?diff=1`, and verify that the tree nests it and Diff shows only its own changes. Delete the example afterwards unless the user wants it kept.

## Workflow follow-up

- Archive the change after review, in a separate `elm-33-nested-revisions-archive` branch, as with earlier changes.
