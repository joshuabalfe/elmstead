# Tasks

## 1. Schema and colour table

- [x] 1.1 Add `grass` to `SlabSchema`'s `material` enum and update its comment; extend `tests/schema.test.ts` so a grass slab is accepted and an unknown material is still rejected
- [x] 1.2 Append `STYLES.grass` (`rgb: [0.51, 0.65, 0.35]`, `#82a659`) to `src/shared/ifc/styles.ts` with a comment saying it is appended last because the blueprint style numbers classes by index; verify `tests/ifc.test.ts` shows it at least 0.02 in linear RGB from every entry and that `styleOfColour` recognises it
- [x] 1.3 Run `npm run schema` and verify `schema/building.schema.json` lists `grass`
- [x] 1.4 Update the slab row in `docs/modelling.md` and the colour list in `docs/ifc.md`; verify the docs name `grass` and its colour

## 2. Plan fill

- [x] 2.1 Add `C.grass` (`#a8c68c`) to `src/shared/render/style.ts` and the grass case to `slabFill` in `src/shared/render/plan.ts`; verify `tests/render.test.ts` shows a grass slab filled with `C.grass` in `renderPlan` and `renderFloor`, and concrete still filled with `C.room`
- [x] 2.2 Verify the grass fill is skipped by the plan-versus-3D classifier (`isIgnoredColour(C.grass)` in `tests/plan-vs-3d-colours.test.ts`), so the comparison treats it like ground pixels
- [x] 2.3 Update the plan fills in `docs/rendering.md`; verify the docs describe the grass fill and where it sits

## 3. IFC export

- [x] 3.1 Add `grass: "grass"` to `SLAB_STYLES` in `src/backend/ifc/writer.ts`; verify `tests/ifc.test.ts` shows a grass slab carries `IFCSURFACESTYLE('grass'`, concrete, ground and paving are unchanged, and the model round-trips
- [x] 3.2 Verify the grass style name and colour are documented in `docs/ifc.md`

## 4. Viewer presentation

- [x] 4.1 Add `grass` to `PLAN_TOPS` with `topsPatch(2)` in `src/frontend/scene/style.ts` so plan style discards a grass slab's upward faces; verify `tests/viewer-presentation.test.ts` shows the grass fill in plan style and the grass colour in IFC style, distinct from concrete
- [x] 4.2 Add `grass: { colour: 0x2f6bb5, hatch: "slab" }` to `FILLS` in `src/frontend/scene/effects/blueprint-palette.ts`; verify `tests/style-effects.test.ts` shows grass in the floor-slab class
- [x] 4.3 Update the viewer style notes in `docs/rendering.md`; verify they say grass is discarded like a slab in plan style and drawn in the grass colour in IFC style

## 5. Model and output

- [x] 5.1 Set the Elmstead garden's `material` to `grass` and update `models/elmstead/garden.ts`'s comment; verify `npm run check models/elmstead/index.ts` passes and the plan draws the garden in the grass fill
- [x] 5.2 Run `npm run all models/elmstead/index.ts` and verify the build, round-trip and IfcOpenShell checks pass, the IFC carries the grass style, and the regenerated plan and 3D pictures show the grass
- [x] 5.3 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify they pass with the generated files regenerated

## Workflow follow-up

- Sync the four capability deltas into `openspec/specs/` after the pull request merges.
- Archive the change.
