# Tasks

## 1. Schema and authoring

- [x] 1.1 Add `GutterSchema` and `DownpipeSchema` and the optional `gutters` and `downpipes` storey arrays to `src/shared/schema/schema.ts`, with an optional `outletId` on each, and export their inferred types; verify `npm run typecheck` passes and schema tests reject unknown fields, a zero `thickness`, a fractional height and a missing `diameter`.
- [x] 1.2 Add the two collections to `STOREY_KINDS` and the `gutter`/`downpipe` kinds to `IdNode`, each walked as one element; verify the ids test lists both kinds and `npm run typecheck` passes.
- [x] 1.3 Give `doorway()` an optional `sillHeight` (default 0) and add `gutter` and `downpipe` helpers to `src/backend/model/helpers.ts`; verify tests cover a doorway at the floor, a doorway above it, a gutter with and without an outlet and a name, and a downpipe reaching below its storey.
- [x] 1.4 Update `docs/modelling.md` with the element table, the gutter, downpipe and raised-doorway sections, the `outletId` link and the helper table, and remove gutters from "not modelled yet"; verify the documented helper calls type-check.
- [x] 1.5 Run `npm run schema` and commit the regenerated `schema/building.schema.json`; verify it includes both new objects and every existing field is unchanged.
- [x] 1.6 Verify a revision can add, replace and remove a gutter and a downpipe and that the diff compares them as elements; add revision and diff tests.

## 2. Geometry

- [x] 2.1 Add `src/shared/geometry/gutter.ts` with the run, the fall, the U section, the frame, the 3D length, the volume (`area × S`) and the top and bottom; verify unit tests for a level gutter and one with a fall, including the volume.
- [x] 2.2 Add `src/shared/geometry/downpipe.ts` with the hollow circle section, the length, the volume, and the top and bottom; verify unit tests for an ordinary pipe and one with a negative `bottom`.

## 3. Checks

- [x] 3.1 Add and wire `checkGutters` and `checkDownpipes` in `src/backend/checks/model.ts` for the plan run, the fall, the wall thickness, the length and the id uniqueness; verify tests cover a zero run, a rising gutter, a level gutter, a wall that leaves no channel, an inverted pipe, a wall that leaves no bore, and gutter/wall and downpipe/gutter id collisions.
- [x] 3.2 Add the gutter outlet and downpipe outlet checks (a doorway on the right storey, the plan span, and the sill height against the gutter's floor and top, or the pipe's top and bottom in absolute elevation); verify tests cover the cases in the specs, including a downpipe on a lower storey naming a hole on the attic, an unknown id, a door that is not a doorway, a hole that has moved, a hole below the gutter's floor, a pipe too short, a pipe inside the wall, and neither element naming an outlet.
- [x] 3.3 Update `docs/modelling.md` (checks) with the new rules; verify the docs name the error cases the tests exercise.

## 4. IFC

- [x] 4.1 Add the `drainage` colour to `STYLES` and verify a colour-distance test shows it at least 0.02 in RGB from every other entry.
- [x] 4.2 Write a gutter as `IfcPipeSegment` `GUTTER` and a downpipe as `IfcPipeSegment` `RIGIDSEGMENT` (an `IfcCircleHollowProfileDef` body), contained in the storey, with `Tag`, derived GlobalIds and the drainage style; verify the IFC tests and IfcOpenShell validation pass and that a raised doorway still voids its wall without a filling.
- [x] 4.3 First measure how web-ifc meshes an `IfcCircleHollowProfileDef` against `VOLUME_TOLERANCE` (1e-3, built for exact box triangulation) and decide: a per-element tolerance for the circle, or a polygon profile with an exact expected volume; record the decision in `design.md`. Then add gutter and downpipe expected volumes to `src/backend/ifc/roundtrip.ts`; verify the round-trip tests cover a level gutter, a gutter with a fall, a downpipe, a wrong wall thickness and a wrong length.
- [x] 4.4 Update `docs/ifc.md` and `docs/ifc-coverage.md` with the new entities, tags, colours, volume rules and the first distribution elements the writer produces; verify "pipes" is no longer listed as missing, and that ports and systems still are.

## 5. Plan

- [x] 5.1 Add the drainage plan colour to `src/shared/render/style.ts`, draw gutters and downpipes in `src/shared/render/plan.ts` after walls and openings and before furnishings, solid when any part is at or below the cut and dashed when wholly above it, one group and `data-id` per element, and add their footprints to the sheet's extent through the option that beams use; verify the render tests and the SVG snapshot, and that the viewer floor overlay's extent is unchanged.
- [x] 5.2 Update `docs/rendering.md` with the draw order, classes, colour, extent and solid/dashed rule; verify the documented classes appear in the test output.

## 6. Viewer

- [x] 6.1 Include gutters and downpipes in `storeyTop`, `shownPlanExtent` and `shownHeightRange` (tops, plan footprints and lowest points), and keep them in the storey unit; verify the storeys and framing tests cover visibility, a tall pipe, a pipe below the floor and an outlying pipe.
- [x] 6.2 Verify Diff mode gives each gutter and downpipe its own status and plan style leaves the drainage colour alone; verify the viewer-presentation and diff tests.
- [x] 6.3 Update `docs/rendering.md` (viewer section) with drainage visibility, colour and diff behaviour; verify the docs match the tests.

## 7. Integration

- [x] 7.1 Add `tests/fixtures/rainwater.ts` with a 700 mm parapet wall on an upper storey, a gutter with a fall along its inner face, a raised doorway hole at its low end, and a downpipe on the ground floor from the hole to the ground, each naming the hole where it can; use it for the IFC round-trip, plan rendering and viewer tests, including a check that the plan-versus-3D comparison skips the drainage colour; verify no output for any existing model changes yet (the example cottage's demo comes in 7.3).
- [x] 7.2 Build the fixture with `npm run all tests/fixtures/rainwater.ts`, inspect its plan PNG and 3D viewer views (storey alone, `style=ifc`, plan style, and a close-up of the hole with `camera=`), and record what was checked; verify the gutter, hole and downpipe are visible, correctly coloured and meet.

  Checked on 2026-12-07 with `npm run all tests/fixtures/rainwater.ts` (build: 0 IfcOpenShell errors; round-trip volumes pass) and the viewer recipe in the `inspect-the-rendered-output` skill:
  - upper-floor plan: the gutter is a teal band along the parapet's north face, ending at the dashed uncut outline of the hole at the east end; the parapet is drawn under it;
  - ground-floor plan: the downpipe is a teal circle just south of the wall, under the hole's x;
  - 3D (`view=se`, IFC colours): the pipe runs from the ground to the parapet's top edge at the hole, in the drainage teal, distinct from the wall colours;
  - close-up from outside (`camera=11.6,3.3,0.9,11.0,3.05,-0.1`): the pipe's top meets the hole's lower edge, and the hole shows as a cut through the parapet with no door in it;
  - close-up from inside (`storeys=storey-upper`): the gutter shows as a teal U channel along the parapet's inner face. I did not get a clear 3D view of the gutter's end meeting the hole from inside, so that meeting rests on the outlet check, the round-trip volume check and the plan.

- [x] 7.3 Add demo eaves gutters and downpipes to the example cottage (a gutter along each of the front and rear eaves falling to one end, each with a downpipe from its low end to the ground floor); verify the checks pass, its plan and IFC show them, and only the example cottage's output changes.
- [x] 7.4 Run `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all`; verify they pass and no generated file is stale.

## Workflow follow-up

- Open a draft pull request titled `ELM-48: Add rainwater goods` as soon as the number is taken, and update it with the implementation summary and screenshots (the fixture's plan PNG, a 3D view and a close-up of the hole), following `AGENTS.md`.
- A follow-up change models Elmstead's own gutter, hole and downpipe once the owner supplies the measurements, recording each as a constraint with a `note` saying where it came from.
- Archive the change after review and merge, and sync its delta specs into `openspec/specs/`.
