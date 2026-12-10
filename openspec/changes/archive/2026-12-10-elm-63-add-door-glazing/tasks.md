# Tasks

## 1. Schema and geometry

- [x] 1.1 Add `ratios`, `GlazingSchema` and a new `DoorGlazingSchema` (`columns`, `rows`, `barWidth`, optional `solidHeight`) before `DoorComponentSchema`, then add the optional `glazing` field to it — the order matters, because the current schema defines `DoorComponentSchema` before the constants it would need; regenerate `schema/building.schema.json` with `npm run schema` and verify a schema test rejects empty `columns`/`rows` and accepts a door component with `frame` and `glazing`
- [x] 1.2 Export `spans` from `src/shared/geometry/window.ts` and give `doorDivision` a glazed division (100 mm stiles and head rail, solid lower leaf to `solidHeight` defaulting to `RAIL_WIDTH`, panes between bars); verify the new tests in `tests/door.test.ts` show the pieces tile the leaf, panes tile the glass area, and a leaf too small falls back to plain
- [x] 1.3 Document door glazing in `docs/modelling.md`'s components section, including the `solidHeight` default, the two paragraphs that now say door panels are not part of a design (`docs/modelling.md:318-320, 345-348`) and that the plan does not draw the glass; add the documented `doorComponent` example to `tests/door.test.ts` so the schema parses it, and verify `npm run test:unit` passes

## 2. IFC, round-trip and checks

- [x] 2.1 Add `tests/fixtures/glazed-doors.ts` with a half-glazed door and a fully glazed door; verify it builds with `npm run build tests/fixtures/glazed-doors.ts` and exercises both divisions
- [x] 2.2 Emit glazed leaves in the IFC writer's `door()` (panes at `INSET_PANEL_THICKNESS` with the `glazing` style, framing with the `door` style); verify a test on the fixture finds the panes' styled items and that a door without glazing is unchanged
- [x] 2.3 Include glazed panes in the round-trip expected volume (framing at 50 mm plus panes at 20 mm, per the `ifc-verification` delta); verify `roundTripChecks` on the fixture returns no issues and an unglazed model's output is byte-identical
- [x] 2.4 Extend `checkComponents` with the glazed-door glass check, skipping it when the frame leaves no leaf and resolving an omitted `solidHeight` to `RAIL_WIDTH`; verify tests report ERRORs for a too-narrow and a too-short glazed leaf, no issue for a door with room, and one error for a frame that leaves no leaf
- [x] 2.5 Update `docs/ifc.md`'s door mapping row, its Internal doors section and its round-trip volume bullet for glazed leaves; verify the wording matches the writer and the `ifc-verification` delta

## 3. Elmstead basement doors

- [x] 3.1 Add the front, back and patio door components in `models/elmstead/components/doors.ts` (exports `basementFrontDoor`, `glazedBackDoor`, `patioDoor`) and name them from `door-hallway-basement`, `door-back-basement`, `door-garden-left-basement` and `door-garden-right-basement`; verify `npm run check models/elmstead` and `npm run build models/elmstead` pass
- [x] 3.2 Add Elmstead assertions for the four doors' component ids and the three designs' glazing; verify `npm run test:changed` passes (updating the internal-door count only if the change alters it)
- [x] 3.3 Render the basement and inspect the front, back and patio doors in the 3D output and the viewer, per `inspect-the-rendered-output`; verify the glass is visible in the correct places and the plan is unchanged

## 4. Integration

- [x] 4.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and the working tree is formatted
- [x] 4.2 Verify the plan SVG snapshot is unchanged; regenerate any other changed snapshot (`npx vitest run -u`) only after reviewing the diff
- [x] 4.3 Take before and after pictures of the basement doors for the PR and verify each picture shows the intended change

## Workflow follow-up

- Sync the specs and archive the change with `openspec-sync-specs` and `openspec-archive-change` after review.
- Open the draft PR when the number was taken and mark it ready after the checks and pictures are in place.
