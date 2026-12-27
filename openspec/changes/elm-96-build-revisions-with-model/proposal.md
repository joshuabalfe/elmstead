# Proposal

## Why

`npm run build models/elmstead` builds Elmstead and the context models it refers to, but not its
revisions. The viewer lists every built revision as a child row under its model, so after a fresh build
(or `npm ci` and a clean `out/`) Elmstead shows no revisions until each is built by hand, one command per
revision and one per nested revision. Building a model should leave the viewer showing the model and
everything proposed against it.

## What Changes

- **CLI:** `build` and `all` also build the model's revisions, after the model itself: the revisions in
  its `revisions/` folder, and the revisions of those, to any depth. `render` and `check` are unchanged,
  and `all` renders only the model it was given, as it does for context models today.
- A revision that fails does not stop its siblings: each is built and reported, and the run exits 1 if
  any failed.
- A model that fails to build builds none of its revisions.
- `--no-revisions` builds the model alone.
- A context model's revisions are not built with it.
- **Watch:** it runs `build`, so a save in a model also builds its revisions and a save in a revision builds
  its nested ones; a shared helper under `revisions/` still builds nothing.
- Not in this change: `render` of
  revisions, and a way to build one revision's siblings without its parent.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cli`: `build` and `all` build a model's revisions.

## Impact

- `src/backend/cli/run.ts` and a small discovery helper beside `src/backend/paths.ts`.
- `tests/cli-run-revisions.test.ts`, with a fixture model that has a nested revision.
- `docs/development.md` and `docs/modelling.md` (the revisions section) say what `build` writes.
- `npm run build models/elmstead` takes longer: each revision has its own IFC round-trip and IfcOpenShell
  validation.
- No schema change.
