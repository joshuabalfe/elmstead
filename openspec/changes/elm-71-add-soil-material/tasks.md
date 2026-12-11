# Tasks

## 1. Schema and colour table

- [x] 1.1 Add `soil` to `SlabSchema`'s `material` enum and update its comment; extend `tests/schema.test.ts` so a soil slab is accepted, soil is listed with the other materials, and an unknown material is still rejected
- [x] 1.2 Append `STYLES.soil` (`rgb: [0.48, 0.38, 0.29]`, `#7a604a`) to `src/shared/ifc/styles.ts` with a comment saying it is appended last because the blueprint style numbers classes by index; verify `tests/ifc.test.ts` shows it at least 0.02 in linear RGB from every entry, its nearest neighbour is `doorPanel`, and `styleOfColour` recognises it
- [x] 1.3 Run `npm run schema` and verify `schema/building.schema.json` lists `soil`
- [x] 1.4 Update the slab row in `docs/modelling.md` and the colour list in `docs/ifc.md`; verify the docs name `soil` and its colour

## 2. Plan fill

- [x] 2.1 Add `C.soil` (`#b59d85`) to `src/shared/render/style.ts` and the soil case to `slabFill` in `src/shared/render/plan.ts`; verify `tests/render.test.ts` shows a soil slab filled with `C.soil` in `renderPlan` and `renderFloor`, and concrete still filled with `C.room`
- [x] 2.2 Verify the soil fill is skipped by the plan-versus-3D classifier (`isIgnoredColour(C.soil)` in `tests/plan-vs-3d-colours.test.ts`), so the comparison treats it like ground pixels
- [x] 2.3 Update the plan fills in `docs/rendering.md`; verify the docs describe the soil fill and where it sits

## 3. IFC export

- [x] 3.1 Add `soil: "soil"` to `SLAB_STYLES` in `src/backend/ifc/writer.ts`; verify `tests/ifc.test.ts` shows a soil slab carries `IFCSURFACESTYLE('soil'`, concrete, ground, paving and grass are unchanged, and the model round-trips
- [x] 3.2 Verify the soil style name and colour are documented in `docs/ifc.md`

## 4. Viewer presentation

- [x] 4.1 Add `soil` to `PLAN_TOPS` with `topsPatch(2)` in `src/frontend/scene/style.ts` so plan style discards a soil slab's upward faces; verify `tests/viewer-presentation.test.ts` shows the soil fill in plan style and the soil colour in IFC style, distinct from concrete
- [x] 4.2 Add `soil: { colour: 0x2f6bb5, hatch: "slab" }` to `FILLS` in `src/frontend/scene/effects/blueprint-palette.ts`; verify `tests/style-effects.test.ts` shows soil in the floor-slab class
- [x] 4.3 Treat a soil slab as external ground for the sun: exclude `soil` from casting in `src/frontend/scene/sun.ts`, add soil shell counters to `SunInfo`, and verify a new `tests/viewer-sun.test.ts` case shows a soil slab receives but does not cast
- [x] 4.4 Update the viewer style notes in `docs/rendering.md`; verify they say soil is discarded like a slab in plan style, drawn in the soil colour in IFC style, given the floor-slab fill in blueprint, and receives but does not cast with the sun

## 5. Integration and evidence

- [ ] 5.1 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify they pass with the generated files regenerated
- [x] 5.2 Render a scratch model with a soil slab (a temporary edit, reverted) in plan and 3D, and take the before/after pictures for the PR; verify the working tree has no model change left behind

## Workflow follow-up

- Sync the four capability deltas into `openspec/specs/` after the pull request merges.
- Archive the change.
