# Tasks

## 1. Every model and revision

- [x] 1.1 Add `tests/models.test.ts`: discover every model under `models/` and every revision under it, at any depth, using `src/backend/paths.ts`; for each assert `loadModel` ok, `checkModel` clean, constraints met === total from the report, and `writeIfc` + `roundTripChecks` clean; verify with `npx vitest run tests/models.test.ts` that it lists all three models and their revisions
- [x] 1.2 Delete the hand lists it supersedes (the `["models/elmstead", 32]` counts in `tests/constraints.test.ts`, "accepts every example model" in `tests/checks.test.ts`, the per-model positive-volume loop in `tests/roundtrip.test.ts`); verify `npm run test:unit` passes

## 2. One-of-every-kind fixture

- [x] 2.1 Add `tests/fixtures/every-kind.ts` with an element of every storey and component collection and every node kind, passing `checkModel`; add `tests/every-kind.test.ts` asserting its `idNodes` kinds equal the keys of a `Record<IdNode["kind"], …>` and every collection is non-empty; verify the test passes
- [x] 2.2 Re-point the tests that claim every kind (`tests/diff.test.ts` coverage, `tests/ids.test.ts` placed/unplaced kinds, `tests/roundtrip.test.ts` covers-every-element) at the fixture; verify `npm run test:unit` passes

## 3. Round-trip coverage

- [x] 3.1 Write a failing test that a model whose furnishing has no IFC geometry and no expected volume gets "round-trip: the writer wrote no geometry for this furnishing"
- [x] 3.2 Add the typed `IFC_TREATMENT` table over `IdNode` kinds and the coverage pass in `src/backend/ifc/roundtrip.ts`; verify the new tests pass and the existing round-trip tests are unchanged

## 4. Cross-stage coverage

- [x] 4.1 Add a cross-stage test over the every-kind fixture: every body id is an IFC product with geometry and in `expectedVolumes`, and every id of a kind the plan draws (a typed per-kind table) is a `data-id` in its storey's plan; verify it passes

## 5. Compile-time exhaustiveness

- [x] 5.1 Add tables typed `satisfies Record<StoreyArrayKey, …>` to the writer's storey dispatch, `expectedVolumes` (iterated), `checkModel` (with a test that its per-collection checks are all run), `makeView`/`renderPlan`, `storeyTopMm`/`buildingPlanExtent`, `shownPlanExtent`/`shownHeightRange` (openings, stairs, railings and furnishings marked `none` in the height range, as today, pinned by the FRAMING test in `tests/framing.test.ts`) and `roofPartIds`; verify `npm run typecheck` passes and fails when a key is removed from one table
- [x] 5.2 Verify output is unchanged: `npx vitest run tests/snapshot.test.ts` (IFC and SVG snapshots) passes with no snapshot update
- [x] 5.3 Update `docs/development.md`'s new-element-type checklist to say the tables enforce the stages and the every-kind fixture must gain the new kind; verify `npm run format:check`

## 6. Integration

- [x] 6.1 `npm run typecheck`, `npm run test:unit`, `npm run format:check` and `npx openspec validate --all` pass
