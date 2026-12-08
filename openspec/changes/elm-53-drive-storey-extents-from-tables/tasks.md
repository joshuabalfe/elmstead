# Tasks

## 1. Baseline

- [x] 1.1 Build every model and revision on `origin/main` into a scratch `ELMSTEAD_OUT_DIR` and record the hashes of every `building.json`, `constraints.json`, `diff.json` and `.ifc`

## 2. The shared table

- [x] 2.1 Write the table-driven tests in `tests/extent.test.ts` over the every-kind fixture (each collection alone: ground and camera extents are its footprint's bounds, its top is the larger of its floor and its tops), the ground-and-camera agreement test over every model and revision and the fixture, and the beam-at-the-edge test; verify the beam test fails on `main`'s code (the agreement test passes on `main` too: no beam or truss in the fixture or a model reaches a bound)
- [x] 2.2 Add `STOREY_EXTENTS` in `src/shared/geometry/extent.ts` with the rows in design.md, using today's expressions
- [x] 2.3 Make `storeyTopMm` and `buildingPlanExtent` iterate it and remove `GROUND_EXTENTS`; verify `npx vitest run --project unit tests/extent.test.ts tests/ground.test.ts tests/ground-surface.test.ts` passes
- [x] 2.4 Make `shownPlanExtent` and `shownHeightRange` iterate it, skipping the `roofs` row while a storey's roofs are not drawn, and remove `FRAMING` and its string test in `tests/framing.test.ts`; update `tests/ground-surface.test.ts`'s beam-and-truss extent to the truss's footprint; verify `tests/framing.test.ts`, `tests/rainwater.test.ts` and `tests/structural.test.ts` pass unchanged

## 3. Roof parts

- [x] 3.1 Make `ROOF_PARTS` a table of functions and `roofPartIds` iterate it; add a test that each collection alone yields its row's ids (none for a `none` row); verify `tests/storeys.test.ts` passes unchanged

## 4. Docs

- [x] 4.1 Update `docs/development.md`'s new-element-type checklist: a new collection needs a `STOREY_EXTENTS` row (footprint, top, underside) and a `ROOF_PARTS` row, both code; verify `npm run format:check`

## 5. Integration

- [x] 5.1 Verify `npm run typecheck` fails when a row is removed from `STOREY_EXTENTS` or `ROOF_PARTS`, then restore it
- [ ] 5.2 Verify byte-identical output: `tests/snapshot.test.ts` passes with no snapshot update, and every model's and revision's build outputs hash as in 1.1
- [ ] 5.3 `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all` pass
