# Tasks

## 1. Schema

- [x] 1.1 Add `RecessSchema` and the `recesses` storey collection (`src/shared/schema/schema.ts`, `kinds.ts`, `ids.ts`), with the `Recess` type. Verify with `tests/schema.test.ts` cases: a valid recess passes; a compass `face`, a zero `depth` and a recess in `openings` fail; a storey with no `recesses` passes.
- [x] 1.2 Run `npm run schema` and commit the regenerated `schema/building.schema.json`. Verify `npm run test:unit` has no schema-export drift.

## 2. Checks

- [x] 2.1 Add the host check: `wallId` names a wall on the same storey. Verify with a test for an unknown wall and a wall on another storey.
- [x] 2.2 Add the fit check, sharing the opening fit helper: within the wall's length, below its top edge over the recess's width (`wallTopMin`), `depth` less than `thickness`. Verify with tests for a recess past the end, above a gable's top edge, as deep as the wall, and one that fits.
- [x] 2.3 Add the overlap checks: same face and overlapping height, and recess against opening. Verify with tests for overlapping recesses, recesses on opposite faces, a recess over a window and one beside it.
- [x] 2.4 Add recesses to the id-uniqueness check. Verify with a test where a recess reuses a wall's id.

## 3. Model authoring

- [x] 3.1 Add `recess()` to `src/backend/model/helpers.ts`: a compass face turned into left or right from the wall's direction, `centredOn` and `face()` positions accepted. Verify with tests for north and south faces on an east-running wall, a diagonal wall, a face the wall does not have, and a position derived from another wall's face.
- [x] 3.2 Let revisions `replace`, `addTo` and `remove` recesses (`src/backend/model/revise.ts`) through the registry. Verify with a revision test that adds and replaces a recess and rejects an invalid one.

## 4. IFC

- [x] 4.1 Write each recess as an `IfcOpeningElement` `RECESS` with `IfcRelVoidsElement` and no fill, with a box body, the id as `Tag` and a GlobalId from the id (`src/backend/ifc/writer.ts`). Verify with an IfcOpenShell test that the wall has one void of type `RECESS` and nothing fills it, and a snapshot that a model without recesses is byte-identical.
- [x] 4.2 Subtract each recess's `width × depth × height` from the wall's expected volume (`src/backend/ifc/roundtrip.ts`). Verify with a unit test of the 0.336 m³ case, and that `npm run build` on a recess model reports no volume error and that deleting the void reports one.
- [x] 4.3 Check the recess box does not leave the wall's far face. Verify that a 450 mm wall with a 200 mm recess has material across its full thickness behind the recess in the mesh.

## 5. Plan, viewer and diff

- [x] 5.1 Notch each recess the plan's cut height crosses out of its wall's drawn pieces, beside the existing `wallPieces`, and draw one the cut misses as a dashed outline (`src/shared/render/plan.ts`). Verify with render tests that a floor-to-ceiling recess's drawn wall has the plain wall's area less the recess area, that a recess above the cut leaves the fill whole and is dashed, and that a wall without recesses draws as before.
- [x] 5.2 Give each recess an element group in the plan that carries its id. Verify with a plan test that the group exists and has no door or window symbols.
- [x] 5.3 Mark a recess changed when its host wall is, and a wall changed when a recess on it is added, removed or changed (`src/shared/diff/index.ts`). Verify with the three diff scenarios.
- [x] 5.4 Check the viewer shows the pocket in the wall and, in Diff mode, paints the host wall when a recess changes (a recess has no mesh of its own). Verify by driving the real viewer with the `inspect-the-rendered-output` recipe on a revision that adds a recess. Change the viewer only if this fails.

## 6. Elmstead's end walls

- [x] 6.1 Make `endT` the front wall's thickness in `models/elmstead/shared.ts`, so every storey's end wall is 450 mm and the front and rear walls' runs end at its inner face, and name the breast front (`breastFaceY`, 600 mm) and alcove back (`alcoveBackY`, 250 mm) faces the owner's room sizes fix. Verify with `npm run check models/elmstead`: no overlap, room outlines unchanged.
- [x] 6.2 Add the two living-room alcoves as recesses 200 mm deep in `wall-end`'s inner face, derived from `livingBreast` and `alcoveDepth`, in `models/elmstead/ground/recesses.ts`, and add them to the storey. Verify that `alcove-front` and `alcove-rear` still pass with `constraints.ts` untouched.
- [x] 6.3 Make every breast (ground living and bedroom, first-floor dining and bedroom, basement) `breastProjection` (150 mm) thick, keeping their ids and extent. Verify that the living room, bedroom and hallway outlines and all constraints are unchanged, and that the plan-versus-3D test for the ground floor passes.
- [x] 6.4 Update Elmstead's pinned tests for the end wall's thickness, the breasts and the new element count, saying why in the commit. Verify with `npm test`.
- [x] 6.5 Render and look: `npm run all models/elmstead`, then the ground plan PNG with `--ids`, and a 3D close-up (`camera=`) of the living room's end wall, and the first-floor plan to confirm the step in the inner face. Verify the alcoves read as pockets in a 450 mm wall, with the breast between them.

- [x] 6.6 Add the dining room's two alcoves on the first floor, above the living room's (`models/elmstead/first/recesses.ts`). Verify the dining room is still 4200 × 4550 and every room the owner measured is unchanged, with `npm run all models/elmstead` and a comparison of room outlines against the model before.
- [x] 6.7 Look at the rooms that did move: the first-floor bedroom (3565 → 3365 deep) and the attic's four rooms touching the end wall. Verify with the plans, and update the bedroom's pinned measurement in `tests/elmstead.test.ts`, saying why.

## 7. Docs and finish

- [x] 7.1 Document recesses in `docs/modelling.md` (the elements table, a Recesses section, the `recess()` helper, and "Things the schema does not have yet" if it mentions them), `docs/ifc.md` and `docs/rendering.md`. Verify with `npm run format:check`.
- [x] 7.2 Run `npx openspec validate --all`, `npm run typecheck`, `npm run format` and `npm test`, all passing, with generated files regenerated.
- [x] 7.3 Open the pull request titled `ELM-46: Add wall recesses`, with the plan PNG, a 3D close-up and a before and after of the end wall in the description, taken with the `inspect-the-rendered-output` recipe and published on the `pr-evidence` branch as `AGENTS.md` describes. Verify the pictures render in the description.

## Workflow follow-up

- After merge, sync the delta specs and archive the change with `openspec-archive-change`.
