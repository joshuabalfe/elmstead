# Tasks

## 1. Closing winder levels and checks

- [x] 1.1 Mark a winder as closing in `stairLevels` when it is the stair's last segment, and derive its treads at `base + (k − 1) × riser` (opening winders keep `base + k × riser`), verified by extending `tests/winder.test.ts` with a closing-winder level case and running `npx vitest run --project unit tests/winder.test.ts`
- [x] 1.2 Relax `checkWinders` and `checkStairs` so a winder may be first, last or both, never in the middle; a first winder still needs a flight after and a last winder a flight before, verified by the new accept/reject cases in `tests/winder.test.ts`
- [x] 1.3 Add the mirror check for the flight before a closing winder: it ends on the winder's entry edge, fits its width and runs into the outline, verified by its accept/reject cases in `tests/winder.test.ts`
- [x] 1.4 Update the schema comments and the `stairWinder` helper comment to say a winder may open or close; run `npm run schema` and confirm `schema/building.schema.json` is unchanged or regenerated, then `npm run typecheck`
- [x] 1.5 Let the stair check accept any storey at the next elevation, so two storeys may share a level, verified by a tie case in `tests/stair.test.ts` and by the Elmstead check

## 2. IFC and round-trip

- [x] 2.1 Write a closing winder's tread solids from one riser below its base, keeping the opening winder's output byte-identical, verified by the IFC tests on the winder fixture
- [x] 2.2 Extend the winding stair type to one winder at either end (`QUARTER_WINDING_STAIR`) and two winders around one flight (`TWO_QUARTER_WINDING_STAIR`), with `NOTDEFINED` otherwise, verified by the IFC type tests
- [x] 2.3 Update the round-trip's expected winder volume to the walking-index rule and verify the build's geometry check on a model with both winder positions
- [x] 2.4 Add a closing winder and a winder–flight–winder stair to `tests/fixtures/winder-stair/index.ts` (or a sibling fixture), and make `tests/winder.test.ts`, `tests/stair.test.ts` and `tests/ifc.test.ts` cover schema, checks, IFC, round-trip and plan for both positions

## 3. Plan and docs

- [x] 3.1 Confirm and test the closing winder's plan arrow ends on the middle of its exit edge, with a case in the plan tests
- [x] 3.2 Update `docs/modelling.md`'s winder section for a winder at either end, its levels and the both-ends stair; remove it from the not-modelled list
- [x] 3.3 Update `docs/ifc.md`'s stair types and winder solids for `TWO_QUARTER_WINDING_STAIR` and the closing solids, and `docs/rendering.md` for the closing arrow
- [x] 3.4 Run `npm run format`, `npm run typecheck` and `npm run test:changed`, and read the summary

## 4. Elmstead rear hall

- [x] 4.1 Add `rearHallFloor` to `models/elmstead/shared.ts` at `streetFloor.elevation` with its ceiling at the main half landing's underside, and add the storey to `models/elmstead/index.ts` before the street storey, verified by `npm run check models/elmstead`
- [x] 4.2 Move the extension's ground-floor walls, the party-extension wall and the rear-hall window to `storey-rear-hall`, and stop the basement's extension walls and extension party wall at −600, verified by the check and by the plan showing the walls at the right storey
- [x] 4.3 Add the rear-hall room and its floor slab under the main half landing, less the top-winder notch, plus the lower hall, and cut the ground slab under the four steps and the rear hall/half-landing stairwell, verified by the plan and 3D views
- [x] 4.4 Add the four-step straight flight on the rear-hall storey from the lower hall up to the ground floor, under the main stair's upper flight, verified by the 4 risers over 600 mm and the plan
- [x] 4.5 Add the ten-step basement stair as `winder (3) → flight (4) → winder (3)` on the basement storey, pushed into the landing's north-east corner beneath the main half landing, landing on the rear-hall floor and rising from the basement, verified by the check, the IFC and the plan
- [x] 4.6 Keep the rear-hall depth constraint at 2 m, add the owner's 2.65 m landing width, and keep the existing basement constraints passing, and update `tests/elmstead.test.ts` for the new storey, stairs and slab deliberately, saying why
- [x] 4.7 Build and render with `npm run all models/elmstead` and inspect the basement, rear-hall and ground plans and the 3D views; fix what does not match the description

## 5. Integration

- [x] 5.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`, and confirm the generated schema and snapshots are regenerated rather than edited
- [x] 5.2 Build every model with `npm run build models/elmstead`, `npm run build models/williamson-street` and `npm run build models/examples/example-cottage` (or `npm test`) and confirm the existing models produce unchanged output

## Workflow follow-up

- Review the change and its rendered output, open the draft pull request, and archive the change once it merges.
- Add a screenshot of the basement and rear-hall plans to the pull request, with before and after where useful.
