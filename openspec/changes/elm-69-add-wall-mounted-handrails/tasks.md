# Tasks

## 1. Railing schema, helper and docs

- [ ] 1.1 Add optional `mounting: "free-standing" | "wall"` to `RailingSchema` in `src/shared/schema/schema.ts`, documenting that omitted means free-standing and a wall-mounted railing has no posts; add schema tests for wall, omitted and unknown values, then run `npm run schema` and verify `schema/building.schema.json` is regenerated.
- [ ] 1.2 Extend `RailingOpts` and `railing()` in `src/backend/model/helpers.ts` to record `mounting` exactly as given and omit it otherwise; verify the helper tests in `tests/model.test.ts` (or the nearest helper suite) pass.
- [ ] 1.3 Update the railing section and element table in `docs/modelling.md` and verify the documented helper call matches the implemented signature.

## 2. Derived geometry and IFC

- [ ] 2.1 Make `src/shared/geometry/railing.ts` mounting-aware: a wall-mounted railing derives no posts and its volume is the rail only; extend `tests/railing.test.ts` with a wall-mounted case and verify `npm run test:unit -- railing` passes.
- [ ] 2.2 Update `src/backend/ifc/writer.ts` to write a rail-only body for wall-mounted railings and `PredefinedType` `HANDRAIL` when wall-mounted or sloped; add IFC tests asserting one body solid, no posts and the type, and verify they pass.
- [ ] 2.3 Update `src/backend/ifc/roundtrip.ts` to expect no post volumes for a wall-mounted railing; verify the round-trip test reports the rail-only volume.
- [ ] 2.4 Update the railing rules in `docs/ifc.md` and verify the documented `PredefinedType` and body description match the writer.

## 3. Plan rendering

- [ ] 3.1 Make `drawRailings` in `src/shared/render/plan.ts` draw no post ticks for a wall-mounted railing while keeping the line, colour, group id and draw order; extend the plan rendering test and verify it passes.
- [ ] 3.2 Update the railing symbol in `docs/rendering.md` and verify the description matches the drawn line and ticks.
- [ ] 3.3 Regenerate the plan snapshots with `npx vitest run -u`, review the diff for only the intended railing change, and verify `npm run test:unit` passes.

## 4. Elmstead main-stair handrail

- [ ] 4.1 Add the provisional handrail height and wall-face offset as named constants beside the stair in `models/elmstead/ground/stair.ts` (or `shared.ts` if the height is shared), with comments saying they await an owner measurement.
- [ ] 4.2 Add the six wall-mounted runs from `design.md`'s table: the lower flight on the ground storey and the landing runs, transition and upper flight on `storey-main-half-landing`; derive the bases from the stair risers and the half-landing elevation, and verify `npm run check models/elmstead` is clean.
- [ ] 4.3 Add Elmstead integration assertions for the handrail's runs and storey ownership in `tests/elmstead.test.ts`, and verify they pass.
- [ ] 4.4 Run `npm run all models/elmstead` and verify the build, IFC checks and renders succeed.

## 5. Integration and output check

- [ ] 5.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`, and verify all pass.
- [ ] 5.2 Inspect the rendered output with the `inspect-the-rendered-output` skill: the ground and main-half-landing plan PNGs, a 3D view and `style=ifc`, and verify the rail is continuous around the landing, sits 100 mm off the wall and has no posts.
- [ ] 5.3 Verify a model without `mounting` (the example cottage and `tests/fixtures/every-kind.ts`) is unchanged in IFC and plan snapshots.

## Workflow follow-up

- Take plan and 3D pictures for the pull request description as `AGENTS.md` requires, and publish them on the `pr-evidence` branch.
- Archive the change after review and verify the archived specs contain the wall-mounted railing behaviour.
