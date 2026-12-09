# Tasks

## 1. Schema and colour table

- [x] 1.1 Add `paving` to `SlabSchema`'s `material` enum and update its comment; verify `tests/schema.test.ts` covers a paving slab accepted, an omitted material defaulting to concrete, and an unknown material still rejected
- [x] 1.2 Append `STYLES.paving` (`rgb: [0.66, 0.63, 0.57]`) to `src/shared/ifc/styles.ts` with a comment saying it is appended last because the blueprint style numbers classes by index; verify a unit test shows it at least 0.02 in linear RGB from every entry and that `styleOfColour` recognises it
- [x] 1.3 Run `npm run schema` and verify `schema/building.schema.json` lists `paving`
- [x] 1.4 Update the slab row in `docs/modelling.md` and the colour list in `docs/ifc.md`; verify the docs name `paving` and its colour

## 2. Plan fill

- [x] 2.1 Add `C.paving` (`#d8d2c6`) to `src/shared/render/style.ts` and a `slabFill(material)` helper in `src/shared/render/plan.ts` used by both the plan drawing and `renderFloor`; verify `tests/render.test.ts` shows a paving slab filled with `C.paving` in `renderPlan` and `renderFloor`, and concrete still filled with `C.room`
- [x] 2.2 Verify the paving fill is skipped by the plan-versus-3D classifier (`isIgnoredColour(C.paving)` in `tests/support/plan-vs-3d.ts` terms), so the comparison treats it like ground pixels
- [x] 2.3 Update the plan fills in `docs/rendering.md`; verify the docs describe the paving fill and where it sits

## 3. IFC export

- [x] 3.1 Replace the ground/else style ternary in `src/backend/ifc/writer.ts` with a material-to-style lookup (`concrete → slab`, `ground → ground`, `paving → paving`, default `concrete`); verify `tests/ifc.test.ts` shows a paving slab carries `IFCSURFACESTYLE('paving'`, concrete and ground are byte-unchanged, and the model round-trips
- [x] 3.2 Verify the paving style name and colour are documented in `docs/ifc.md`

## 4. Viewer presentation

- [x] 4.1 Add `paving` to `PLAN_TOPS` with `topsPatch(2)` in `src/frontend/scene/style.ts` so plan style discards a paving slab's upward faces; verify `tests/viewer-presentation.test.ts` shows the paving fill in plan style and the paving colour in IFC style, distinct from concrete
- [x] 4.2 Add `paving: { colour: 0x2f6bb5, hatch: "slab" }` to `FILLS` in `src/frontend/scene/effects/blueprint-palette.ts`; verify the blueprint style test passes and paving draws in the floor-slab class
- [x] 4.3 Update the viewer style notes in `docs/rendering.md`; verify they say paving is discarded like a slab in plan style and drawn in the paving colour in IFC style

## 5. Model and output

- [x] 5.1 Set the Elmstead patio's `material` to `paving` and update `models/elmstead/basement/patio.ts`'s comment; verify `npm run check models/elmstead/index.ts` passes and the plan draws the patio in the paving fill
- [x] 5.2 Run `npm run all models/elmstead/index.ts` and verify the build, round-trip and IfcOpenShell checks pass, the IFC carries the paving style, and the regenerated plan and 3D pictures show the paving
- [x] 5.3 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify they pass with the generated files regenerated

## Workflow follow-up

- Sync the four capability deltas into `openspec/specs/` after the pull request merges.
- Archive the change.
