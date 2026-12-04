# Tasks

## 1. Schema and authoring

- [x] 1.1 Add `BeamSchema` and `TrussSchema` and the optional `beams` and `trusses` storey arrays to `src/shared/schema/schema.ts`, and export their inferred types; verify `npm run typecheck` passes and schema tests reject unknown fields.
- [x] 1.2 Add the two collections to `STOREY_KINDS` and the `beam`/`truss` kinds to `IdNode`, walking each element once and no derived truss member; verify the ids test lists both kinds and `npm run typecheck` passes.
- [x] 1.3 Add `beam` and `truss` helpers to `src/backend/model/helpers.ts`; verify tests cover a level beam, a sloped beam, a collar truss, an asymmetric apex and an omitted name.
- [x] 1.4 Update `docs/modelling.md` with the element table, the beam and truss sections, and the helper table; verify the documented helper calls type-check.
- [x] 1.5 Run `npm run schema` and commit the regenerated `schema/building.schema.json`; verify it includes both new objects and the existing fields are unchanged.
- [x] 1.6 Verify a revision can add, replace and remove a beam and a truss and that the diff compares them as elements; add revision and diff tests.

## 2. Geometry

- [x] 2.1 Extract the shared prism type from `DormerSolid` (same fields, neutral name) and its writer frame/body helpers, leaving the dormer output byte-identical; verify existing dormer and IFC tests pass.
- [x] 2.2 Add `src/shared/geometry/beam.ts` with the top-face run, plumb-ended profile, frame, centring, volume and top; verify unit tests for level and sloped beams, including the `S × width × depth` volume.
- [x] 2.3 Add `src/shared/geometry/truss.ts` deriving the two chords and the collar at `collarTop`, with the collar's length between the chord top lines, part ids, volumes and top; verify unit tests for symmetric and asymmetric trusses and the summed volume.

## 3. Checks

- [x] 3.1 Add and wire `checkBeams` and `checkTrusses` in `src/backend/checks/model.ts`; verify tests cover a zero plan run, a zero-span truss, an apex off the line, an apex outside the feet, a flat truss, a collar at or below the feet, a collar above the apex, and a valid truss.
- [x] 3.2 Update `docs/modelling.md` (or its checks section) with the new rules; verify the docs name the error cases the tests exercise.

## 4. IFC

- [x] 4.1 Add the `structure` colour to `STYLES` and verify a colour-distance test shows it at least 0.02 in RGB from every other entry.
- [x] 4.2 Write a beam as `IfcBeam` (`BEAM`) and a truss as an `IfcElementAssembly` (`TRUSS`) with two `RAFTER` and one `COLLAR` `IfcMember`, contained in the storey, with the shared `Tag` and derived GlobalIds; verify the IFC tests and IfcOpenShell validation pass.
- [x] 4.3 Add beam and truss expected volumes to `src/backend/ifc/roundtrip.ts`; verify the round-trip tests cover a beam, a truss and a missing truss member.
- [x] 4.4 Update `docs/ifc.md` and `docs/ifc-coverage.md` with the new entities, tags, colours and volume rules; verify no row still lists beams or members as missing.

## 5. Plan

- [x] 5.1 Add the structural plan colour to `src/shared/render/style.ts`, draw beams and trusses in `src/shared/render/plan.ts` after walls and before furnishings, with solid footprints at or below the cut, dashed above it, one group and `data-id` per element, and add their footprints including width to the sheet's extent through a `structure` `makeView` option; verify the render tests and the SVG snapshot, and that the viewer floor overlay's extent is unchanged.
- [x] 5.2 Update `docs/rendering.md` with the draw order, classes, colour, extent and solid/dashed rule; verify the documented classes appear in the test output.

## 6. Viewer

- [x] 6.1 Include beams and trusses in `storeyTop`, `shownPlanExtent` and `shownHeightRange` (tops, plan footprints including width, and lowest undersides), and keep all their parts in the storey unit; verify the storeys and framing tests cover visibility, height, a low member and an outlying member.
- [x] 6.2 Verify Diff mode gives every part the element's status and plan style leaves the structure colour alone; verify the viewer-presentation and diff tests.
- [x] 6.3 Update `docs/rendering.md` (viewer section) with structural visibility, colour and diff behaviour; verify the docs match the tests.

## 7. Integration

- [x] 7.1 Add `tests/fixtures/structural.ts` with a level beam, a sloped beam and a collar truss, and use it for the IFC round-trip, plan rendering and viewer tests, including a check that the plan-versus-3D comparison skips the structural colour; verify no output for Elmstead changes and the example cottage's changes only by its demo truss.
- [x] 7.2 Build the fixture with `npm run all tests/fixtures/structural.ts`, inspect its plan PNG and 3D viewer views (storey alone, `style=ifc` and plan style), and record what was checked; verify the structural members are visible and correctly coloured.
- [x] 7.3 Add the demo collar truss to the middle of the example cottage's attic, spanning the gable from the front eave to the rear eave with its apex under the ridge and its collar at ceiling height; verify the checks pass and the plan and IFC show it on the attic storey.
- [x] 7.4 Run `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all`; verify they pass and no generated file is stale.

## Workflow follow-up

- Update the draft PR #145 with the implementation summary and any screenshots.
- Archive the change after review and merge, and sync its delta specs into `openspec/specs/`.
