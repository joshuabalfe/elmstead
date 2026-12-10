# Tasks

## 1. Schema

- [x] 1.1 Add an optional `material` of `wood` or `pvc` to `DoorComponentSchema` in `src/shared/schema/schema.ts`, with the comment that it selects presentation only; verify a new `tests/schema.test.ts` case accepts `"pvc"`, rejects an unknown value such as `"metal"`, and parses a component that omits it
- [x] 1.2 Regenerate `schema/building.schema.json` with `npm run schema`; verify the diff adds the `material` enum to `DoorComponent` and `npm run test:unit -- tests/schema.test.ts` passes

## 2. Presentation and IFC

- [x] 2.1 Append `doorPvc` (sRGB `[0.93, 0.93, 0.92]`) and `doorPvcPanel` (sRGB `[0.86, 0.86, 0.85]`) to `STYLES` in `src/shared/ifc/styles.ts`, after `grass`, with comments giving their nearest neighbours; verify `tests/ifc.test.ts` gains separation cases for both (each ≥ 0.02 from every other entry and from each other) and a `styleOfColour` recognition case for each
- [x] 2.2 Add `DOOR_MATERIAL_STYLES` (wood → `door`/`doorPanel`, pvc → `doorPvc`/`doorPvcPanel`, omitted read as wood) and pass its framing and panel names to `piece()` in the writer's `door()`; verify a fixture IFC test shows a pvc glazed door's members styled `doorPvc`, a pvc internal door's panels styled `doorPvcPanel`, and a wood or omitted door's bytes identical to before
- [x] 2.3 Add `doorPvc` and `doorPvcPanel` fills to `FILLS` in `src/frontend/scene/effects/blueprint-palette.ts`; verify `npm run typecheck` passes (the `Record<MaterialKind | "other", Fill>` type demands the entries) and the blueprint viewer test still draws the model

## 3. Model and docs

- [x] 3.1 Set `material: "pvc"` on `basementFrontDoor`, `glazedBackDoor` and `patioDoor` in `models/elmstead/components/doors.ts`; verify `tests/elmstead.test.ts` asserts the three components are pvc and the ground front and internal doors are wood
- [x] 3.2 Regenerate Elmstead with `npm run all models/elmstead/index.ts`; verify its IFC shows `doorPvc` on the three basement external doors and no `doorPvc` on the ground front or internal doors, the plan PNG is unchanged, and 3D close-ups show the PVC doors in white against the wooden doors
- [x] 3.3 Document the door component's `material` in `docs/modelling.md` and the `doorPvc`/`doorPvcPanel` colours in `docs/ifc.md`; verify `npm run format:check` passes and the documented helper call builds as written

## 4. Integration

- [x] 4.1 Run `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all`; verify all pass with no snapshot updated except the regenerated Elmstead output

## Workflow follow-up

- Put before/after viewer pictures of the PVC and wooden doors in the pull request, with the `camera=` query beside the plan PNG that should be unchanged.
- Archive the change once the PR is reviewed and merged.
