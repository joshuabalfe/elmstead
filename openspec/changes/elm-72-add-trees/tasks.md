# Tasks

## 1. Measure, then schema and authoring

- [ ] 1.1 Measure how web-ifc and IfcOpenShell mesh an extruded `IfcCircleProfileDef` trunk and each canopy candidate (a revolved polygonal half-ellipse, a triangulated face set) against `VOLUME_TOLERANCE`, using the downpipe's `hollowCircleMeshed` as the model for the trunk; record the chosen canopy body, the allowance and the measured error in `design.md` decision 5; verify the note states the numbers.
- [ ] 1.2 Add `TreeSchema` (every length except `elevationOffset` a `PositiveMmSchema`) and the optional `trees` storey array to `src/shared/schema/schema.ts` and export the inferred type; verify `npm run typecheck` passes and schema tests reject unknown fields, a missing `canopyDiameter`, a fractional length and a zero or negative length.
- [ ] 1.3 Add `trees` to `STOREY_KINDS` in `src/shared/schema/kinds.ts` and the `tree` kind to `IdNode` in `src/shared/schema/ids.ts`, walked as one element; verify the ids test lists it and `npm run typecheck` fails on each stage table until tasks 2 to 5 fill it.
- [ ] 1.4 Add a `tree` helper to `src/backend/model/helpers.ts` with every length required; verify tests cover a tree with and without a name and an `elevationOffset`, and a type test that fails when a length is missing.
- [ ] 1.5 Update `docs/modelling.md`: the element table, a Trees section (the four lengths, the foot at the storey's elevation, the trunk running into an ellipsoid canopy, that a tree is not part of the storey's fabric), the helper table, and the "things the schema does not have yet" list; verify the documented helper calls type-check.
- [ ] 1.6 Run `npm run schema` and commit the regenerated `schema/building.schema.json`; verify it adds `trees` and changes nothing else.
- [ ] 1.7 Verify a revision can add, replace and remove a tree and that the diff compares it as an element; add revision and diff tests.

## 2. Geometry, extent and checks

- [ ] 2.1 Add `src/shared/geometry/tree.ts` with the trunk (foot to the canopy's centre), the canopy, the foot and top elevations, the plan footprint and the summed volume; verify unit tests for a tree on a plain storey, one with an `elevationOffset`, one with a trunk as wide as its canopy, and that the trunk's top is never below the canopy's underside at the trunk's edge.
- [ ] 2.2 Add `trees` to `STOREY_EXTENTS` in `src/shared/geometry/extent.ts` (footprint, top and underside), and give `storeyTopMm` a way to leave trees out as it does downpipes; make `groundStatus` and the viewer's `storeySectionTop` leave them out, and leave `buildingTopMm` and the framing counting them; verify tests for a sunken storey with a tall tree whose `AboveGround` stays `FALSE`, a section plane that does not rise with it, and a ground whose shadow reach covers it.
- [ ] 2.3 Add `trees` to `CHECKS_BY_COLLECTION` with `checkTrees` in `src/backend/checks/model.ts`, and tree ids to the unique-id check; verify tests cover a stem as tall as the tree, a trunk wider than its canopy, a canopy over a wall (no report) and a tree and slab sharing an id.
- [ ] 2.4 Update `docs/modelling.md` (checks, and the ground status and section plane rules) with the new rules; verify the docs name the error cases the tests exercise.

## 3. IFC

- [ ] 3.1 Add the `bark` and `foliage` colours to `STYLES` in `src/shared/ifc/styles.ts` and their fills to `FILLS` in `src/frontend/scene/effects/blueprint-palette.ts`; verify a colour-distance test shows each at least 0.02 in RGB from every other entry, `foliage` clear of `stair`, `grass` and `soil`, and `npm run typecheck` passes.
- [ ] 3.2 Add `trees` to `STOREY_WRITES` and write a tree as one `IfcGeographicElement` (`USERDEFINED`, `ObjectType` `Tree`; IFC4 has no `VEGETATION`) contained in its storey, with `Tag`, `Name`, a derived `GlobalId`, the trunk and the canopy and their two styles; verify the IFC tests and IfcOpenShell validation pass and that a model without trees writes the same IFC as before.
- [ ] 3.3 Add `trees` to `EXPECTED_VOLUMES` and `tree` to `IFC_TREATMENT` in `src/backend/ifc/roundtrip.ts`, with one summed volume and the allowance from task 1.1; verify the round-trip tests cover a tree, a wrong canopy, a wrong trunk and a missing tree.
- [ ] 3.4 Update `docs/ifc.md` and `docs/ifc-coverage.md`: the entity, the containment, the tag, the two colours, the bodies, the `AboveGround` exclusion, and that a tree is written as `USERDEFINED` with `ObjectType` `Tree`; verify the entity diagram in `docs/ifc.md` lists it.

## 4. Plan

- [ ] 4.1 Add the tree plan colour to `C` in `src/shared/render/style.ts`, add `trees` to `PLAN_COLLECTIONS` as `widens, with its flag`, and draw trees in `src/shared/render/plan.ts` after furnishings, one group and `data-id` per tree, a filled trunk and a dashed unfilled canopy, with a `trees` flag on `makeView` that `renderPlan` sets; verify the render tests, that the SVG snapshot of every existing model is unchanged, that the sheet widens to an outlying canopy, and that the viewer overlay's extent does not.
- [ ] 4.2 Make the plan-versus-3D comparison ignore the tree colour (`isIgnoredColour` in `tests/support/plan-vs-3d.ts`) and record the exemption and its reason; verify `tests/plan-vs-3d*.test.ts` pass on the fixture from task 6.1.
- [ ] 4.3 Update `docs/rendering.md` with the draw order, classes, colour, extent flag and dashed rule; verify the documented classes appear in the test output.

## 5. Viewer

- [ ] 5.1 Add `trees` to `ROOF_PARTS` in `src/frontend/lib/storeys.ts` as `none: goes with its storey`; verify a hidden storey hides its trees, and that framing, which reads `STOREY_EXTENTS`, frames a 12 m tree and an outlying canopy without any edit to `storeyTop`, `shownPlanExtent` or `shownHeightRange`.
- [ ] 5.2 Verify plan style recognises both tree colours as trees rather than a wall or a slab and keeps them, Diff mode gives each tree its own status, and a tree casts a sun shadow; verify the viewer-presentation, diff and sun tests, adding a test where none covers it.
- [ ] 5.3 Update `docs/rendering.md` (viewer section) with tree visibility, colours, shadows, framing, the section plane and diff behaviour; verify the docs match the tests.

## 6. Integration

- [ ] 6.1 Add `tests/fixtures/trees.ts` with a tree on a wall-less garden storey, one with an `elevationOffset`, a tall one, one with a thick trunk and one beside a wall, and add a tree to `tests/fixtures/every-kind.ts`; verify `tests/every-kind.test.ts` passes and every stage table typechecks.
- [ ] 6.2 Build the fixture with `npm run all tests/fixtures/trees.ts`, inspect its plan PNG and 3D viewer views (the storey alone, `style=ifc`, plan style, a close-up of the thick trunk and canopy with `camera=`, and a scratch revision in Diff mode) with the `inspect-the-rendered-output` skill, and record what was checked; verify the trunk, canopy and dashed outline are visible, correctly coloured and joined.
- [ ] 6.3 Rebase on `main` and, if PR #227 has merged, add `bark` and `foliage` to `measured-palette.ts`; if this change merges first, note in #227's description that it needs them; verify `npm run typecheck` passes either way.
- [ ] 6.4 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`; verify all pass and `git status` shows no hand-edited generated files.

## Workflow follow-up

- Open the pull request as `ELM-72: Add trees`, with the plan PNG and a 3D view from 6.2 in the description.
- Sync the delta specs and archive the change after review (`openspec-sync-specs`, `openspec-archive-change`).
- Follow-up change: trees in Elmstead's rear garden, once the owner gives measured positions.
