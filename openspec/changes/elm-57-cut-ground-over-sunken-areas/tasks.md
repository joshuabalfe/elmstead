# Tasks

## 1. Derived ground

- [x] 1.1 In `src/shared/geometry/ground.ts`, let `groundFootprint` take the building's ground level and include a slab whose top (`storey.elevation + slab.elevationOffset`) is below it, whatever its material; update the `groundFootprint` and `GroundSurface.polygons` comments to the new rule; verify `npm run test:unit -- tests/ground-surface.test.ts` passes.
- [x] 1.2 Add the sunken and at-ground cases to `tests/ground-surface.test.ts`: a ground-material slab below the ground level makes a hole, and a ground-material slab at or above it makes none; verify the focused test passes.
- [x] 1.3 Add a `tests/ground-ifc.test.ts` case: a ground-material slab below the ground level gives the written `TERRAIN` profile a void over it, and an at-ground ground slab gives none; verify `npm run test:unit -- tests/ground-ifc.test.ts` passes.
- [x] 1.4 Extend `tests/viewer-ground.test.ts` with a model whose ground slab is below the ground level, and assert the viewer shows the hole (a top-view pixel check over the slab, or extend `__elmsteadGround` to report whether a point is covered); verify the focused test passes.
- [x] 1.5 Update the old rule wherever it is stated: `docs/ifc.md`'s ground paragraph (the footprint "less any slab with material: ground") and known-limit note (drop the external-stair example, which is already inside the basement slab's hole), `docs/modelling.md`'s external-works note, `docs/rendering.md`'s Ground bullet, the Ground tooltip in `src/frontend/components/Toolbar.tsx`, and the writer's ground comment; verify a grep for the old wording finds only the qualified rule.

## 2. Elmstead's rear patio

- [x] 2.1 Change the patio slab in `models/elmstead/basement/patio.ts` to `material: "concrete"`, with a comment that paving slabs are its eventual surface; verify `npm run check models/elmstead` and `npm run build models/elmstead` pass.
- [x] 2.2 Update `tests/ifc.test.ts` for the material change: Elmstead writes no ground surface style, and the `Rear patio` slab is still written; verify the focused test passes and `npm run test:unit -- tests/ifc.test.ts` passes.
- [x] 2.3 Run `npm run all models/elmstead`, inspect the basement plan and the 3D views with Ground on and off, and confirm the patio is concrete paving and the ground is cut over it; say which pictures were checked.

## 3. Integration

- [x] 3.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and the change is numbered as ELM-57.
- [x] 3.2 Run `npm test`; verify the full suite passes.
- [x] 3.3 Run `npx openspec validate --all`; verify every spec and change validates.
- [x] 3.4 Regenerate Elmstead's outputs with `npm run all models/elmstead`; verify `out/` is current (it stays git-ignored).

## Workflow follow-up

- Archive the change with `openspec-archive-change` after review and merge.
- Put the basement plan and 3D pictures in the PR description before marking it ready, saying which view is which and giving the viewer query; publish them on the `pr-evidence` orphan branch per AGENTS.md. For the ground cut, before/after changes only `&ground=0`.
