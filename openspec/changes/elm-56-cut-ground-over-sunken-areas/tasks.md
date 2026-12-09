# Tasks

## 1. Derived ground

- [ ] 1.1 In `src/shared/geometry/ground.ts`, let `groundFootprint` take the building's ground level and include a slab whose top (`storey.elevation + slab.elevationOffset`) is below it, whatever its material; verify `npm run test:unit -- tests/ground-surface.test.ts` passes.
- [ ] 1.2 Add the sunken and at-ground cases to `tests/ground-surface.test.ts`: a ground-material slab below the ground level makes a hole, and a ground-material slab at or above it makes none; verify the focused test passes.
- [ ] 1.3 Update `docs/ifc.md`'s ground known-limit note so a sunken slab is cut out, while stairs, railings and at-ground paving keep their stated behaviour; verify the note names the new rule.

## 2. Elmstead's rear patio

- [ ] 2.1 Change the patio slab in `models/elmstead/basement/patio.ts` to `material: "concrete"`, with a comment that paving slabs are its eventual surface; verify `npm run check models/elmstead` and `npm run build models/elmstead` pass.
- [ ] 2.2 Update `tests/ifc.test.ts` for the material change: Elmstead writes no ground surface style, and the `Rear patio` slab is still written; verify the focused test passes and `npm run test:unit -- tests/ifc.test.ts` passes.
- [ ] 2.3 Run `npm run all models/elmstead`, inspect the basement plan and the 3D views with Ground on and off, and confirm the patio is concrete paving and the ground is cut over it; say which pictures were checked.

## 3. Integration

- [ ] 3.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and the change is numbered as ELM-56.
- [ ] 3.2 Run `npm test`; verify the full suite passes.
- [ ] 3.3 Run `npx openspec validate --all`; verify every spec and change validates.
- [ ] 3.4 Regenerate Elmstead's outputs with `npm run all models/elmstead`; verify `out/` is current (it stays git-ignored).

## Workflow follow-up

- Archive the change with `openspec-archive-change` after review and merge.
- Put the basement plan and 3D pictures in the PR description, saying which view is which.