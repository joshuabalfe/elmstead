# Tasks

## 1. Schema and geometry

- [ ] 1.1 Add `DoorGlazingSchema` (`columns`, `rows`, `barWidth`, optional `sillHeight`) and the optional `glazing` field on `DoorComponentSchema`; regenerate `schema/building.schema.json` with `npm run schema` and verify a schema test rejects empty `columns`/`rows` and accepts a door component with `frame` and `glazing`
- [ ] 1.2 Export `spans` from `src/shared/geometry/window.ts` and give `doorDivision` a glazed division (100 mm stiles and head rail, solid lower leaf to `sillHeight` defaulting to `RAIL_WIDTH`, panes between bars); verify the new tests in `tests/door.test.ts` show the pieces tile the leaf, panes tile the glass area, and a leaf too small falls back to plain
- [ ] 1.3 Document door glazing in `docs/modelling.md`'s components section, including the `sillHeight` default and what the plan does not draw; verify the documented example parses and `npm run test:unit` passes

## 2. IFC, round-trip and checks

- [ ] 2.1 Add `tests/fixtures/glazed-doors.ts` with a half-glazed door and a fully glazed door; verify it builds with `npm run build tests/fixtures/glazed-doors.ts` and exercises both divisions
- [ ] 2.2 Emit glazed leaves in the IFC writer's `door()` (panes at `INSET_PANEL_THICKNESS` with the `glazing` style, framing with the `door` style); verify a test on the fixture finds the panes' styled items and that a door without glazing is unchanged
- [ ] 2.3 Include glazed panes in the round-trip expected volume; verify `roundTripChecks` on the fixture returns no issues and an unglazed model's output is byte-identical
- [ ] 2.4 Extend `checkComponents` with the glazed-door glass check; verify tests report ERRORs for a too-narrow and a too-short glazed leaf and no issue for a door with room
- [ ] 2.5 Update the door rows in `docs/ifc.md` for glazed leaves; verify the wording matches the writer and the round-trip rule

## 3. Elmstead basement doors

- [ ] 3.1 Add the front, back and patio door components in `models/elmstead/components/doors.ts` and name them from `door-hallway-basement`, `door-back-basement`, `door-garden-left-basement` and `door-garden-right-basement`; verify `npm run check models/elmstead` and `npm run build models/elmstead` pass
- [ ] 3.2 Add Elmstead assertions for the four doors' component ids and the three designs' glazing; verify `npm run test:changed` passes (updating the internal-door count only if the change alters it)
- [ ] 3.3 Render the basement and inspect the front, back and patio doors in the 3D output and the viewer, per `inspect-the-rendered-output`; verify the glass is visible in the correct places and the plan is unchanged

## 4. Integration

- [ ] 4.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and the working tree is formatted
- [ ] 4.2 Regenerate any changed snapshots (`npx vitest run -u`) after reviewing the diff, and verify the plan SVG snapshot is unchanged
- [ ] 4.3 Take before and after pictures of the basement doors for the PR and verify each picture shows the intended change

## Workflow follow-up

- Sync the specs and archive the change with `openspec-sync-specs` and `openspec-archive-change` after review.
- Open the draft PR when the number was taken and mark it ready after the checks and pictures are in place.
