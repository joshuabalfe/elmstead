# Tasks

## 1. Plan

- [x] 1.1 Add the context option to `renderPlan` and its band, clipping and break line, with the CLI supplying the loaded models and the viewer's overlay and the plan-versus-3D comparison supplying none. Verify with plan unit tests for _Neighbour cut on the ground floor_, _Neighbour's basement_ and _A long terrace_.
- [x] 1.2 Verify _Comparison unchanged_: the plan-versus-3D test draws the plan without context and the top view with `?context=0`.

## 2. Checks

- [ ] 2.1 Keep context out of the diff, the constraints and the model's own checks. Verify with a test that a revision of a model with a reference diffs and checks as without.

## 3. CLI

- [x] 3.1 Make `watch` rebuild a referencing model when a referenced model changes. Verify with a test for _Watching a neighbour_.
- [ ] 3.2 Support `model@revision` references: resolve, build and draw them. Verify with a reference to a revision.

## 4. Viewer and integration

- [ ] 4.1 Verify that the section sweep clips context, and that framing, the view buttons and Diff ignore it (Transparency is checked).
- [ ] 4.2 Spike notes: record in the ELM-79 design what needed a fallback when loading a second IFC beside the shown one in every style.
- [ ] 4.3 Add the build order for referenced models to `docs/development.md`.
- [ ] 4.4 Run `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate elm-81-finish-context-models --strict`, and verify all pass.
- [ ] 4.5 Put the plan with its context band and a sun view in the PR description, published on the `pr-evidence` branch. (The plan band's own PR has its plans.)

## 5. Owner

- [ ] 5.1 Ask the owner for Sevenoaks' measurements (rear extension depth and height, dormers, lightwell and the windows) and replace each guess in `models/elmstead-neighbour` with a measurement.
