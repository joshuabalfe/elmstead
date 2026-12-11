# Tasks

## 1. Railing schema, helper and docs

- [x] 1.1 Add optional `mounting: "free-standing" | "wall"` to `RailingSchema` in `src/shared/schema/schema.ts`, documenting that omitted means free-standing and a wall-mounted railing has no posts; add schema tests for wall, omitted and unknown values, then run `npm run schema` and verify `schema/building.schema.json` is regenerated.
- [x] 1.2 Extend `RailingOpts` and `railing()` in `src/backend/model/helpers.ts` to record `mounting` exactly as given and omit it otherwise; verify the helper tests in `tests/model.test.ts` (or the nearest helper suite) pass.
- [x] 1.3 Update the railing section and element table in `docs/modelling.md` and verify the documented helper call matches the implemented signature.

## 2. Derived geometry and IFC

- [x] 2.1 Make `src/shared/geometry/railing.ts` mounting-aware: a wall-mounted railing derives no posts and its volume is the rail only; extend `tests/railing.test.ts` with a wall-mounted case and verify `npm run test:unit -- railing` passes.
- [x] 2.2 Update `src/backend/ifc/writer.ts` to write a rail-only body for wall-mounted railings and `PredefinedType` `HANDRAIL` when wall-mounted or sloped; add IFC tests asserting one body solid, no posts and the type, and verify they pass.
- [x] 2.3 Verify the round-trip picks up a wall-mounted railing's rail-only volume through `railingGeometry`; no `roundtrip.ts` change was needed.
- [x] 2.4 Update the railing rules in `docs/ifc.md` and verify the documented `PredefinedType` and body description match the writer.

## 3. Plan rendering

- [x] 3.1 Make `drawRailings` in `src/shared/render/plan.ts` draw no post ticks for a wall-mounted railing while keeping the line, colour, group id and draw order; extend the plan rendering test and verify it passes.
- [x] 3.2 Update the railing symbol in `docs/rendering.md` and verify the description matches the drawn line and ticks.
- [x] 3.3 Regenerate the plan snapshots with `npx vitest run -u`, review the diff for only the intended railing change, and verify `npm run test:unit` passes.

## 4. Elmstead main-stair handrail

- [x] 4.1 Add the provisional handrail height and wall-face offset as named constants beside the stair in `models/elmstead/ground/stair.ts` (or `shared.ts` if the height is shared), with comments saying they await an owner measurement. Superseded by 6.1 and 7.1: the constants are shared in `shared.ts` and the rail is free-standing.
- [x] 4.2 Add the six wall-mounted runs from `design.md`'s table: the lower flight on the ground storey and the landing runs, transition and upper flight on `storey-main-half-landing`; derive the bases from the stair risers and the half-landing elevation, and verify `npm run check models/elmstead` is clean. Superseded by 7.1: the rail is now a free-standing spindle handrail.
- [x] 4.3 Add Elmstead integration assertions for the handrail's runs and storey ownership in `tests/elmstead.test.ts`, and verify they pass.
- [x] 4.4 Run `npm run all models/elmstead` and verify the build, IFC checks and renders succeed.

## 5. Integration and output check

- [x] 5.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`, and verify all pass.
- [x] 5.2 Inspect the rendered output with the `inspect-the-rendered-output` skill: the ground and main-half-landing plan PNGs, a 3D view and `style=ifc`, and verify the rail is continuous around the landing, sits 100 mm off the wall and has no posts. Superseded by 7.1: the rail now has spindles.
- [x] 5.3 Verify a model without `mounting` (the example cottage and `tests/fixtures/every-kind.ts`) is unchanged in IFC and plan snapshots.

## 6. Attic-stair handrail

- [x] 6.1 Move the provisional handrail height and wall offset to `models/elmstead/shared.ts` so both stairs share them, and use them from `ground/stair.ts`.
- [x] 6.2 Add the six wall-mounted runs in `first/stair.ts`: the lower flight on the first floor, and the landing runs, transition and upper flight on `storey-attic-half-landing`, fixed to the party wall, the landing's back wall and the ensuite wall. Superseded by 7.4/7.5: the attic rail is now free-standing on the open spine side with five runs.
- [x] 6.3 Extend `tests/elmstead.test.ts` with the attic handrail's ids, storey ownership, run coordinates and bases, and update the IFC railing and type counts, then verify the tests pass.
- [x] 6.4 Run `npm run all models/elmstead` and verify the build, IFC checks and renders succeed; inspect the first-floor and attic-half-landing plans and a 3D view to confirm the rail flows from the first floor to the attic landing without posts.

## 7. Correct the handrail to a spindle handrail

- [x] 7.1 Switch the twelve main- and attic-stair railings in `ground/stair.ts` and `first/stair.ts` from `mounting: "wall"` to free-standing so their derived posts (the spindles) stand on the treads and landing; keep the wall-mounted variant as an optional capability.
- [x] 7.2 Update the Elmstead and IFC tests: the stair runs are free-standing, so sloped runs are `HANDRAIL` and level landing runs `GUARDRAIL`; verify `npm run test:changed` passes.
- [x] 7.3 Update the proposal and design to record that Elmstead's handrail is a normal spindle handrail, and verify `npm run all models/elmstead` and the rendered plans and 3D views.
- [x] 7.4 Move the attic-stair runs from the outer walls to the flights' open spine side so they stack above the main stair's rail, and update the tests and design table.
- [x] 7.5 Wrap the attic rail round the end of the gap between the flights at the landing's front edge (100 mm on to the landing) instead of across the landing to its back wall, which blocked the turn.

## Workflow follow-up

- Take plan and 3D pictures for the pull request description as `AGENTS.md` requires, and publish them on the `pr-evidence` branch.
- Archive the change after review and verify the archived specs contain the wall-mounted railing behaviour.
