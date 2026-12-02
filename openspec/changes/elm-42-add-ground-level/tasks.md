# Tasks

## 1. Prove the IFC can say "partly above ground"

- [x] 1.1 Spike: write one `Pset_BuildingStoreyCommon` with an `AboveGround` `IfcLogical` of `TRUE`, `FALSE` and `UNKNOWN` through the writer's library, and confirm IfcOpenShell reads all three back. Verify with a throwaway script in the scratchpad that prints the three values. If `UNKNOWN` cannot be written, stop and revisit design decision 5 with the user.

## 2. Schema

- [x] 2.1 Give the building its own schema with an optional `groundLevel` (`MmSchema`, may be negative) in `src/shared/schema/schema.ts`, keeping `project` on `NamedSchema`. Verify the four scenarios in `specs/building-schema/spec.md` as cases in `tests/schema.test.ts`.
- [x] 2.2 Add one helper that resolves a building's ground level, 0 when omitted, so no consumer hard-codes the default. Verify with a test that an omitted level gives 0 and a set level is returned as is.
- [x] 2.3 Run `npm run schema` and verify `schema/building.schema.json` changes only by the new optional field.
- [x] 2.4 Add `groundLevel` to `docs/modelling.md`: what it is, the datum shared with `elevation`, the default of 0, one level for the whole plot, and "set it whenever the model has external storeys". Link it from the External works section. Verify the docs example matches the schema.

## 3. Shared storey top and status

- [x] 3.1 Move the storey-top rule from `src/frontend/lib/storeys.ts` to `src/shared`, returning mm, and have the frontend divide by 1000. Verify `tests/storeys.test.ts` and the viewer tests pass unchanged, and add a test of the mm value for a storey with walls, one without walls (the street level) and one with a stair.
- [x] 3.2 Add the above/below/partly status of a storey, per design decision 5, beside it. Verify with a test for each scenario in `specs/ifc-export/spec.md`: floor at ground, fully below, partly above, above the ground floor, and a model that omits `groundLevel`.

## 4. IFC output

- [x] 4.1 Write the ground level as `IfcBuilding.ElevationOfTerrain`. Verify with a test that reads back -450 for a model that sets it and 0 for one that omits it.
- [x] 4.2 Add a small property-set helper to the writer and write `AboveGround` in `Pset_BuildingStoreyCommon` per storey from the shared status, with GlobalIds from `<storey>#common` and `<storey>#common-rel`. Verify with a test that reads each storey's property back, and that building the same model twice is byte-identical.
- [x] 4.3 Verify the web-ifc round-trip and IfcOpenShell validation (`npm test`) accept the new entities for every model in `models/`.
- [x] 4.4 Document the new output in `docs/ifc.md` (spatial structure, the property set, and its derived GlobalId keys) and update `docs/ifc-coverage.md`: tick off `ElevationOfTerrain` and `AboveGround`, and leave the remaining `Pset_*Common` values as the gap. Verify no row in the coverage page contradicts the writer.

## 5. Plan drawings

- [x] 5.1 State the ground level and the storey's status in the plan title block, from the shared status, per `specs/plan-rendering/spec.md`. Verify with tests that the title block text is right for a storey that is above, below and partly above ground, and for a model that omits `groundLevel`.
- [x] 5.2 Verify the geometry is untouched: a plan with the new title block differs from before only in that text, and the plan-versus-3D comparison tests pass unchanged. If the line is too long for the sheet, wrap it onto a second line and check by eye with the `inspect-the-rendered-output` skill.
- [x] 5.3 Review and update the example cottage's ground-floor SVG snapshot with `npx vitest run -u`. Verify the snapshot diff is the title block line and nothing else.
- [x] 5.4 Document the title block text in `docs/rendering.md`. Verify the documented wording matches the three phrases the renderer draws.

## 6. Viewer ground mesh

- [x] 6.1 Add `ground: boolean` to `ViewerState` (on) and the **Ground** switch to `src/frontend/components/Toolbar.tsx`, and read `?ground=0|1` into the engine's view state (on by default and in snapshots). Verify with `npm run typecheck` and a viewer test that opens `?ground=0` with the switch reading off.
- [x] 6.2 Add a scene module that builds the thin translucent mesh from the shared ground-level resolver and the building's plan extent plus a 2 m margin, in the ground colour at 25% opacity, depth-tested and not writing depth, a few mm below the level; add it beside the grid in `src/frontend/scene/engine.ts` and dispose it on model change. Verify with a viewer test that the mesh is at the level (0 for a model that omits it, the street level for elmstead) and wider than the building.
- [x] 6.3 Draw the mesh in both styles, and show or hide it with the switch through the engine's view-change path. Verify with tests that the mesh is present in plan and ifc styles by default, that `?ground=0` has none, and that turning the switch off and on restores it without changing anything else.
- [x] 6.4 Pin down that the mesh is inert (design decision 10): it is not part of the fragments model, so picking and measuring should pass through it already. Verify with tests that picking and measuring through the mesh hit the element below, that framing is identical with the mesh on and off, that a storey change leaves the mesh in place unfaded, and that the section sweep does not clip it while the ground level is at or below the lowest shown storey's top. Fix whatever a test shows leaking.
- [x] 6.5 Verify the mesh does not flicker against a slab at the same level: render the elmstead street level and a default-0 model from a low angle with the `inspect-the-rendered-output` skill and look at the slab and mesh.
- [x] 6.6 Make snapshot and plan-versus-3D tests that compare pictures take `?ground=0`, and regenerate any other snapshot the mesh changes. Verify `npm test` passes and the plan-versus-3D comparison is unchanged.
- [x] 6.7 Document **Ground** and `?ground=0|1` in `docs/rendering.md` beside the furniture switch. Verify the documented query and wording match the toolbar.

- [x] 6.8 Split the mesh into an opaque outside and a faint inside the building's footprint (the union of every storey's walls, rooms and non-ground slabs, by `polygon-clipping`), per design decision 9, so a basement shows through. Verify with unit tests of the footprint and of the shapes (the two parts fill the mesh and do not overlap, the footprint is cut out of the outside, a ground slab is left out and a courtyard is outside), a viewer test that the hook reports the footprint and both opacities, and a look at elmstead's basement view with `inspect-the-rendered-output`.

## 7. The models

- [x] 7.1 Set the elmstead building's `groundLevel` to `streetFloor.elevation` (the owner's decision: the street elevation is the ground level), with a comment saying so and that the street level, four assumed 150 mm risers, is still provisional. Verify with `npm run all models/elmstead` that the build passes and the constraints still hold.
- [x] 7.2 Verify the example cottage and williamson-street need no edit: their ground floors are at 0 mm, so the default is right. Run `npm run all` on each and check the plan title blocks and IFC show a ground level of 0.
- [x] 7.3 Read the IFC's `AboveGround` for each elmstead storey and check each against the building. Verify the street level, ground floor and upper floors are above ground (`TRUE`) and the basement is partly above ground (`UNKNOWN`): its floor is at -2550 mm and its walls stop at -150 mm, above the street at -600 mm. If anything else comes out, report it rather than moving the level to fix it.

- [x] 7.4 Remove elmstead's external ground slab (`slab-external-ground`) and keep the street level as a storey of its own, with its steps and railings, since the **Ground** mesh now shows the ground. Verify with `tests/elmstead.test.ts` that the street storey has no slab, keeps its railings and stair, and that the building's `groundLevel` is its elevation, and with `npm run all models/elmstead` that the build and constraints pass. Update `docs/modelling.md` (External works) to say a ground slab is optional, and that the IFC then holds no ground surface.

## 8. Integration

- [x] 8.1 Run `npm run format`, `npm run typecheck` and `npm test`, and `npx openspec validate --all`. Verify all pass and that `git status` shows no hand-edited generated files.
- [x] 8.2 Render every model's plans and 3D views, take PNGs of elmstead's basement and ground-floor plans (a below or partly-above storey and an above-ground one) and of a 3D view with the ground mesh, with `&ground=0` as the before, and put them in the PR description as `AGENTS.md` asks, saying which view each is. Verify the title block and the mesh read correctly in each.
