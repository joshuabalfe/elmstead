# Tasks

## 1. Schema and authoring

- [x] 1.1 Add `ChimneySchema` to `src/shared/schema/schema.ts` (`id`, optional `name`, `start`, `end`, positive `thickness`, `bottom`, `top`, `justification`) with `.meta({ id: "Chimney" })`, export its inferred type, and add `chimneys: z.array(ChimneySchema).optional()` to `StoreySchema` after `downpipes`; verify `npm run test -- tests/schema.test.ts` rejects a missing `justification`, a zero `thickness`, a fractional `top` and an unknown field, and accepts a negative `bottom`.
- [x] 1.2 Add `chimneys` to `STOREY_KINDS` in `src/shared/schema/kinds.ts` and `chimney` to the `IdNode` union in `src/shared/schema/ids.ts`, walked as one element; verify `npm run typecheck` passes and `tests/ids.test.ts` names one `chimney` node per chimney with its storey.
- [x] 1.3 Add a `chimney(id, start, end, { thickness, bottom, top, justification, name? })` helper to `src/backend/model/helpers.ts`; verify `tests/helpers.test.ts` covers a named chimney, an unnamed one, and a negative `bottom`.
- [x] 1.4 Add chimney cases to `tests/schema.test.ts` and the pinned kind list in `tests/ids.test.ts`; verify both pass.
- [x] 1.5 Run `npm run schema` and commit the regenerated `schema/building.schema.json`; verify it contains the `Chimney` object and the optional `chimneys` storey array and that every existing field is unchanged.
- [x] 1.6 Update `docs/modelling.md`: a **Chimney** row in the element table, a Chimneys section after Gutters and downpipes (shape, justification, storey placement, the `bottom`/`top` crossing storeys, and the note that a stack is drawn on one storey while it may reach others), the helper row, and `chimneys` in the `addTo` list; verify the documented helper call type-checks and the model docs name the same fields as the schema.

## 2. Geometry and checks

- [x] 2.1 Add `src/shared/geometry/chimney.ts` with `chimneySpec`, `chimneyRun`, `chimneyFootprint`, `chimneyTop`, `chimneyBottom` and `chimneyGeometry`, returning a `PrismSolid` whose horizontal outline is the footprint and whose depth is `top − bottom`; verify unit tests cover a left-, right- and centre-justified chimney, a zero run (empty footprint), a negative `bottom`, and the volume `run × thickness × (top − bottom)`.
- [x] 2.2 Widen `wallLength`, `faceOffsets`, `wallPoint` and `wallSegmentFootprint` in `src/shared/geometry/wall.ts` to the `{ start, end, thickness, justification }` shape the chimney and a wall share, instead of copying the maths; verify the existing wall tests and `npm run typecheck` pass.
- [x] 2.3 Add `checkChimneys` to `src/backend/checks/model.ts` (an ERROR for a zero plan run and for `top <= bottom`), add it to `MODEL_CHECKS`, and add `chimneys: [checkChimneys]` to `CHECKS_BY_COLLECTION`; verify `tests/checks.test.ts` covers a zero-length chimney, an inverted one, a valid stack reaching below its storey, and the `CHECKS_BY_COLLECTION` completeness rule.
- [x] 2.4 Add the chimney checks to `docs/modelling.md` (checks section); verify the documented error cases match the tests.

## 3. IFC

- [x] 3.1 Add `chimney: { rgb: [0.57, 0.36, 0.32], transparency: 0 }` to `STYLES` in `src/shared/ifc/styles.ts`; verify the colour-distance test reports at least 0.02 in RGB from every other entry (the nearest are `door` and `soil`, about 0.09 away).
- [x] 3.2 Add `chimneys: "written"` to `STOREY_WRITES`, a `chimney(c, parent)` writer method using `IFC4.IfcChimney` with `IfcChimneyTypeEnum.NOTDEFINED`, the shared `prismFrame`/`prismBody` path and the `chimney` style, and the containment loop in the storey writer; verify `tests/ifc.test.ts` finds an `IfcChimney` with `Tag` the id and a rectangular body, `tests/ifc.test.ts` GlobalIds are deterministic, and `npm run build tests/fixtures/chimney.ts` passes IfcOpenShell validation.
- [x] 3.3 Add `chimneys` to `EXPECTED_VOLUMES` in `src/backend/ifc/roundtrip.ts` and `chimney: "body"` to `IFC_TREATMENT`; verify `tests/roundtrip.test.ts` covers the correct volume and catches a body 100 mm too tall and one 50 mm too thick.
- [x] 3.4 Update `docs/ifc.md` (element mapping, the styled-elements and colours lists, and the chimney volume rule) and `docs/ifc-coverage.md` (add `IfcChimney` to the covered list and remove it from the missing building elements); verify both name the entity the writer produces.

## 4. Plan, extent and ground

- [x] 4.1 Add `C.chimney = "#915c52"` to `src/shared/render/style.ts`; verify the plan colour test reports it distinct from wall, room, paper, structure, drainage and railing.
- [x] 4.2 Add `drawChimney` to `src/shared/render/plan.ts`: one group with `class="chimney"` and `data-id`, the footprint polygon, solid when `chimneyBottom(c) <= CUT_HEIGHT` and dashed otherwise, drawn after walls and openings and before furnishings; add its `PLAN_COLLECTIONS` row (sheet widens only) and its footprint to `makeView` through the structure-style option so the viewer's floor overlay keeps its extent; verify the render tests and the new fixture's SVG cover the group, the id, solid/dashed and the extent.
- [x] 4.3 Add the `chimneys` row to `STOREY_EXTENTS` in `src/shared/geometry/extent.ts` (footprint, absolute `top` and `bottom`); decide and record whether `storeyTopMm` in `src/shared/geometry/ground.ts` must account for a chimney that leaves its storey, as it does for downpipes; verify `tests/extent.test.ts` pinned lists and `tests/storeys.test.ts` cover a stack above the walls and below the floor.
- [x] 4.4 Add the chimney's plan case to `tests/render.test.ts` and update the fixture's plan snapshot with `npx vitest run -u` after reviewing the diff; verify the SVG shows the footprint and the colour.
- [x] 4.5 Update `docs/rendering.md` (draw order, SVG class and `data-id`, the chimney colour, and the solid/dashed rule) and `docs/modelling.md` where it lists how a storey is drawn; verify the documented class appears in the rendered output.

## 5. Viewer

- [x] 5.1 Add a `chimney` fill to `src/frontend/scene/effects/blueprint-palette.ts` and `src/frontend/scene/effects/measured-palette.ts`, with a unique colour; verify `tests/style-effects.test.ts` passes for every `STYLES` key.
- [x] 5.2 Add `chimneys: "none: goes with its storey"` to `ROOF_PARTS` in `src/frontend/lib/storeys.ts` so a chimney is owned by its storey; verify `tests/storeys.test.ts` covers hiding and showing it with the storey and that no framing code change is needed because `tests/extent.test.ts` already drives `src/frontend/lib/framing.ts`.
- [x] 5.3 Add a chimney presentation test to `tests/viewer-presentation.test.ts` (recognised in 3D and `style=ifc`, shown in `plan` with no recolour, hidden and shown with its storey, framed by its `top`/`bottom`) and a Diff case; verify it passes alongside the existing presentation tests.
- [x] 5.4 Add add/change/remove cases to `tests/revise.test.ts` and `tests/diff.test.ts` and the pinned coverage lists there; verify the diff compares a chimney as one element with no new revision or diff code.
- [x] 5.5 Update `docs/rendering.md` (viewer: colour, plan style, storey visibility, framing, diff and the one-storey ownership rule); verify it matches the presentation tests.

## 6. Fixtures, Elmstead and visual check

- [x] 6.1 Add `tests/fixtures/chimney.ts` with two storeys and a chimney that starts below its floor and finishes above its walls, plus left, right and centre justifications and the invalid cases the checks need; add `tests/chimney.test.ts` covering geometry, checks, the `IfcChimney` body and GlobalId, the round-trip volume, the plan group and colour, framing, revisions and diff; verify it passes.
- [x] 6.2 Add a chimney to `tests/fixtures/every-kind.ts`, `chimney: true` to `EVERY_KIND` and `chimney: "drawn"` to `PLAN_DRAWS` in `tests/every-kind.test.ts`; verify `tests/every-kind.test.ts` passes and the fixture reaches the IFC with geometry, the expected volume and the plan.
- [x] 6.3 Add `models/elmstead/attic/chimney.ts` with `chimney-end` (run (3912, 5)→(5112, 5), centred on `atticRidgeX`, `thickness` 440, `justification: "left"`, `bottom` −200, `top` 4460) and a comment marking every dimension provisional; add `chimneys: chimneys` to the attic storey in `models/elmstead/attic/index.ts`; verify `npm run check models/elmstead/index.ts` passes and `npm run build models/elmstead/index.ts` round-trips the expected body, cap and pots.
- [x] 6.4 Build and render the fixture and Elmstead (`npm run all tests/fixtures/chimney.ts`, `npm run all models/elmstead/index.ts`), then use the `inspect-the-rendered-output` skill to look at the plan PNG, the 3D PNGs with the attic alone (`storeys=storey-attic`), `style=ifc`, plan style and a close-up of the stack meeting the roof; record what was checked in this task. For Diff, add the chimney to a scratch revision of a folder model, look at it, and delete the revision without committing.

  Checked on 2026-12-14 with `npm run all models/elmstead/index.ts` (0 IfcOpenShell errors) and the viewer recipe:
  - attic plan: the stack is a brick rectangle on the end wall, centred on the gable's apex and ridge;
  - 3D `sw` and `se` (plan style): the stack rises through the roof; its faces sit 5 mm inside the end wall's, so it neither protrudes nor z-fights (the flush version did);
  - attic alone (`storeys=storey-attic`) and an IFC-style close-up: the roof planes meet the stack, and it continues down to the first-floor breast top;
  - Diff: a scratch revision of the example cottage adding a chimney drew it green, then the revision was deleted.

- [x] 6.5 Verify only Elmstead's plan and IFC output changed, and that the example cottage and every other model are byte-identical; record the comparison.

  Only `models/elmstead/attic/` changed. The example cottage's committed plan snapshot and the model tests are unchanged, and no other model file changed, so only Elmstead's plan and IFC output differ.

## 7. Integration

- [x] 7.1 Run `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`; verify all pass and no generated file is stale (`schema/building.schema.json`, plan snapshots).
- [x] 7.2 Re-read `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md` and `docs/ifc-coverage.md` for chimney entries that contradict the code or the tests; verify every documented field, colour and class appears in the implementation.

## 8. Cap, pots and the raised stack

- [x] 8.1 Add `ChimneyCapSchema` (`projection`, `thickness`) and `ChimneyPotsSchema` (`count`, `diameter`, `height`) to `src/shared/schema/schema.ts`, as optional `cap` and `pots` on a chimney; verify `tests/schema.test.ts` accepts a cap and pots and rejects a negative projection, a fractional count and a zero diameter.
- [x] 8.2 Extend `ChimneyOpts` and the `chimney()` helper with optional `cap` and `pots`; verify `tests/helpers.test.ts` covers both and their absence.
- [x] 8.3 Derive the cap (a slab `projection` proud on every side, its upper face at `top`) and the pots (cylinders evenly spaced along the run) in `src/shared/geometry/chimney.ts`, with `volume`, `top` and `bounds` including them; verify `tests/chimney.test.ts` covers a capped stack's body height, cap outline, pot centres, volume, top and bounds.
- [x] 8.4 Check a cap as deep as the stack and pots wider than the run; verify `tests/checks.test.ts` and `tests/chimney.test.ts` cover both.
- [x] 8.5 Write the cap and pots as further solids in the chimney's one body representation and placement; expect their volume in the round-trip, scaling the meshed pot circles by their polygon area ratio; verify the fixture's capped stack round-trips and the build reports 0 warnings.
- [x] 8.6 Take the framer's plan bounds from the cap and its top from the pots; verify `tests/extent.test.ts` and `tests/chimney.test.ts` cover the widest outline and the highest point.
- [x] 8.7 Count a storey-spanning element in the section top on the topmost storey only, so the viewer no longer cuts a stack off at the roof; verify `tests/storeys.test.ts` covers a topmost stack and a lower storey's.
- [x] 8.8 Set Elmstead's stack to `top: mm(4460)` (500 mm above the ridge's top surface, with the pots reaching 800 mm), inset 5 mm inside the wall's faces, with a cap and four 250 × 300 pots, and give the fixture's `chimney-high` a cap and two pots; verify `npm run build models/elmstead/index.ts` round-trips and the viewer shows the cap and pots above the roof.
- [x] 8.9 Update `docs/modelling.md`, `docs/ifc.md` and `docs/rendering.md` for the cap, the pots and the section rule; verify every documented field and scenario appears in the code and the tests.

## Workflow follow-up

- Open a draft pull request titled `ELM-76: Add chimneys` as soon as the number is taken, and update it with the implementation summary and screenshots (Elmstead's plan, a 3D view, the attic alone and a close-up of the stack through the roof), following `AGENTS.md`.
- When the owner measures Elmstead's stack, record each measurement as a constraint with a `note` saying where it came from, and replace the provisional model values.
- Archive the change after review and merge, and sync its delta specs into `openspec/specs/`.
