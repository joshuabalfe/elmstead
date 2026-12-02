# Tasks

## 1. Schema and model plumbing

- [x] 1.1 Add `DormerWindowSchema`, `DormerRoofSchema` and `DormerSchema` to `src/shared/schema/schema.ts`, add `dormers` to `StoreySchema`, and export `Dormer`, `DormerRoof` and `DormerWindow`; verify `npm run typecheck` lists every place that must handle the new collection
- [x] 1.2 Run `npm run schema` and verify `schema/building.schema.json` carries the dormer shape; do not edit it by hand
- [x] 1.3 Add `dormers` to `STOREY_KINDS` and `dormer` to the `IdNode` union in `src/shared/schema/ids.ts`; verify `npm run typecheck` passes and `tests/ids.test.ts` walks a dormer once
- [x] 1.4 Add `dormer(id, plane, …)` to `src/backend/model/helpers.ts` and export it; verify `tests/helpers.test.ts` covers shed, gabled, no component and no name
- [x] 1.5 Add schema tests for the dormer shape: shed, gabled, unknown roof kind, vertical pitch, stored outline, dormer window with a wall and a negative sill; verify `npx vitest run tests/schema.test.ts` passes

## 2. Shared dormer geometry

- [x] 2.1 Add `src/shared/geometry/dormer.ts` with the opening rectangle, derived heights (`h0`, `hEave`, `hRidge`/`hBack`, `hHostBack`), front wall, cheeks, back wall, roof, window placement, part ids, volume and top; verify `npm run typecheck` and a new `tests/dormer.test.ts` cover both roof kinds on a 45° plane with round numbers
- [x] 2.2 Test the top-surface offset and the plan-to-slope wall thickness conversion (100 mm on a 45° plane is 141 mm up the slope); verify the test fails if `offsetUpSlope` is read at the underside, if `h0` uses `t / cos p` instead of `t·cos p`, or if `wallThickness` is not divided by `cos pitch`
- [x] 2.3 Test the shared part ids (including `#back`), the volume sum, `dormerTop` at the roof's top surface, and the front wall's level top for a shed roof; verify the tests match the spec's derived-id and volume scenarios

## 3. Checks and constraints

- [x] 3.1 Add the dormer checks to `src/backend/checks/model.ts`: host plane, fit at both faces, room between the front and back walls (`depth·cos p > 2·wallThickness`), back wall at or above the host roof, window fit, and overlap with dormers and roof windows; verify `tests/checks.test.ts` covers every scenario in the `model-checks` delta
- [x] 3.2 Make a constraint point naming a dormer fail with "dormers are not constraint points yet"; verify `tests/constraints.test.ts` covers it
- [x] 3.3 Confirm a check failure writes nothing: `npm run check` on a fixture that breaks one dormer rule exits 1 and names the dormer; verify the output has no `out/` writes

## 4. IFC export

- [x] 4.1 Add the dormer writer: the host opening via `roofOpening()`, the `IfcBuildingElementProxy`, the front wall with its window opening and `IfcWindow` `WINDOW`, the two cheeks, the back wall and the dormer roof, aggregated under the proxy, with the derived GlobalIds and the dormer's `Tag` on every part; verify `tests/ifc.test.ts` checks the entities, aggregate, Tags and GlobalIds
- [x] 4.2 Treat a dormer window's component instance as a wall window in the `IfcWindowType` rule; verify a component shared by a roof window and a dormer window is `WINDOW`
- [x] 4.3 Verify the IFC with IfcOpenShell as `npm test` does, and by building the example cottage with `npm run build`; no validation error may name the dormer

## 5. Round-trip

- [x] 5.1 Accumulate `ifcGeometry()` volume and triangles per Tag, and report `COMPOUND` and a part count when more than one mesh shares a Tag; verify existing elements' entries are unchanged
- [x] 5.2 Subtract `width × depth × thickness` per dormer from the host plane's expected volume; verify the plane scenario in `tests/roundtrip.test.ts`
- [x] 5.3 Add the dormer's expected volume from `dormerVolume()`, including the back wall; verify a too-thick dormer roof and a missing cheek both fail the round-trip in a test

## 6. Plan

- [x] 6.1 Draw each dormer's opening, front wall and window on the storey plan, with the `--ids` label and the same indication in the viewer's plan floor layer, without widening the extent; verify `tests/render.test.ts` and the attic-notch viewer test cover it

## 7. Viewer and diff

- [x] 7.1 Add dormer ids to `roofPartIds` so the dormer and its parts belong to `roof:<storey>`; verify `tests/storeys.test.ts` covers show/hide with the roof
- [x] 7.2 Include `dormerTop` (the roof slab's top surface) in `roofTop`; verify the front view on the Roof notch frames a dormer taller than the host roof
- [x] 7.3 Verify hover/identify shows the dormer id for every part, because the parts share its `Tag`; verify Diff highlights all parts and flying to a dormer chooses the Roof notch (`tests/viewer-*.test.ts`)
- [x] 7.4 Add the diff rule: a dormer is changed when its host roof is changed or its window component changes; verify `tests/diff.test.ts` covers both, and that another roof's change does not list it

## 8. Fixture, docs and looking at the output

- [x] 8.1 Add an attic to the example cottage, with a pitched roof and a matching gabled dormer over each front room; verify `npm run check`, `npm run build` and `npm run render` succeed
- [x] 8.2 Look at the plan PNG, the 3D PNGs, the dormer's storey alone, plan style, `style=ifc` and the Diff picture with the `inspect-the-rendered-output` skill; verify the front wall, cheeks, back wall, roof and window agree in all three views
- [x] 8.3 Update `docs/modelling.md` (the dormer value, placement, derived parts including the back wall, the helper), `docs/ifc.md` (the proxy, parts, opening and window type) and `docs/rendering.md` (dormers go with the roof and stay off plans); verify each documented command or value runs as written
- [x] 8.4 Remove dormers from `docs/ifc-coverage.md`'s "can't express" table and update its "Where to start" list; verify no stale "dormers" line remains

## 9. Integration

- [x] 9.1 Run `npm run test:fast`, `npm test`, `npm run typecheck` and `npm run format`; verify all pass and `npm run format:check` passes
- [x] 9.2 Verify a model without dormers is byte-identical to its output before this change, and the regenerated JSON Schema is committed

## Workflow follow-up

- Open the draft pull request for `elm-41-add-dormer-windows` with the plan and 3D pictures, as AGENTS.md asks.
- Archive the change with `openspec-archive-change` after review.
