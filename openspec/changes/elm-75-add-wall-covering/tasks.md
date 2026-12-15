# Tasks

## 1. Schema

- [x] 1.1 Add `covering` (`face`, `colour` as `#rrggbb`, optional `thickness` defaulting to 15 mm) to `WallSchema` in `src/shared/schema/schema.ts`; verify `tests/schema.test.ts` accepts a covered wall, defaults the thickness, and rejects a bad colour, an unknown field and a non-positive thickness
- [x] 1.2 Run `npm run schema`; verify `schema/building.schema.json` lists `covering`
- [x] 1.3 Add `covering` to the `wall` helper's options and to `rectWalls` in `src/backend/model/helpers.ts`, the `face` being the outward side of each wall; verify tests show `wall` passes a covering through, all four `rectWalls` covered on the outside, and none when it is not given

## 2. IFC

- [x] 2.1 Add a function in `src/shared/geometry/` that gives a covered wall's outline with its openings and recesses cut out, for a flat and a pitched wall, using each opening's footprint on the covered face (a splayed reveal is wider there); verify unit tests for a wall with no opening, one window and a door, a splayed window, and a pitched wall
- [x] 2.2 Write one `IfcCovering` CLADDING per covered wall in `src/backend/ifc/writer.ts`, related by `IfcRelCoversBldgElements`, with its own Tag (`<wallId>#covering`), a derived GlobalId and an `IfcSurfaceStyle` in the covering's colour; verify `tests/ifc.test.ts` shows the entity, the relationship, the colour and the voids, and a model with no covering has none
- [x] 2.3 Add each covering's expected volume (thickness times the face's area less the openings) to `expectedVolumes` in `src/backend/ifc/roundtrip.ts`; verify `tests/ifc.test.ts` shows the wall's own volume unchanged, the covering's matching, and a covering that covers a window reported
- [x] 2.4 Verify the round-trip check and the IfcOpenShell checks pass for a covered model (`npm run build` on a scratch model, reverted)

## 3. Viewer: recognising the covering

- [x] 3.1 Spike (result: Fragments' materials carry no item category, so a covering is recognised by the colours the model's JSON names; see design decision 6): confirm the fragments model tells the viewer which meshes are `IfcCovering`; verify by logging the category of a covered wall's meshes in a scratch model. If it does not, take the fallback in design decision 6 and update the design before going on
- [x] 3.2 Mark covering meshes in the viewer once, so the sun, the styles and the switch read the mark and a covering is never a material of no kind; verify `tests/viewer-presentation.test.ts` shows a covering in its own colour in the `ifc` style and that a wall's tint is unchanged
- [x] 3.3 Add the `exterior` URL switch (`0` hides coverings, default `1`) beside the other viewer switches and the docs of the URL state; verify a viewer test shows `exterior=0` removes the covering

## 4. Viewer: styles

- [x] 4.1 Fill a covering in the measured style as the wall tint pushed toward its colour, in `src/frontend/scene/effects/measured.ts`; verify `tests/style-effects.test.ts` shows the covered face tinted and an uncovered face unchanged
- [ ] 4.2 Stop the covering's coincident lines doubling the wall's in the measured pen; verify a close-up of a covered window and corner in the viewer
- [x] 4.3 Make the sun treat a covering as part of its wall (it casts and receives as the wall does) using the mark from 3.2; verify `tests/viewer-sun.test.ts` shows a covered wall's shadow is the same as an uncovered one's
- [x] 4.4 Hide coverings in the plan, blueprint and sketch styles; verify `tests/viewer-presentation.test.ts` shows each unchanged for a covered model, with a covered wall beside a dormer showing the dormer is untouched, and check the covering at a near and a far camera for depth fighting

## 5. Model and docs

- [ ] 5.1 List Elmstead's outer walls (about 45 wall definitions over nine storeys, with the bay, the rear extension and the pitched gables) and each one's outward face, and have the owner confirm the list; then cover the street-facing and garden-facing ones in green (`#7b8c4c`, the owner's colour), not the party or garden boundary walls; verify `npm run check models/elmstead.ts` passes and its constraints are unaffected
- [x] 5.2 Update `docs/modelling.md` (wall fields, `rectWalls`), `docs/ifc.md`, `docs/ifc-coverage.md` (`IfcCovering` is now partly covered) and `docs/rendering.md`; verify they name `covering`, the `exterior` switch and the cladding relationship
- [x] 5.3 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify they pass with the generated files regenerated
- [ ] 5.4 Take before and after viewer pictures of Elmstead with `style=measured` and `style=ifc`, and with `exterior=0`, for the PR; verify the working tree has no scratch model left behind

## Workflow follow-up

- Sync the four capability deltas into `openspec/specs/` after the pull request merges.
- Archive the change.
