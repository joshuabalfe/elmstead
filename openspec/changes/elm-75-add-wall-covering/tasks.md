# Tasks

## 1. Schema

- [ ] 1.1 Add `covering` (`face`, `colour` as `#rrggbb`, optional `thickness` defaulting to 15 mm) to `WallSchema` in `src/shared/schema/schema.ts`; verify `tests/schema.test.ts` accepts a covered wall, defaults the thickness, and rejects a bad colour, an unknown field and a non-positive thickness
- [ ] 1.2 Run `npm run schema`; verify `schema/building.schema.json` lists `covering`
- [ ] 1.3 Add `covering` to `rectWalls` in `src/backend/model/helpers.ts`, the `face` being the outward side of each wall; verify a test shows all four walls covered on the outside, and none when it is not given

## 2. IFC

- [ ] 2.1 Add a function in `src/shared/geometry/` that gives a covered wall's outline with its openings and recesses cut out, for a flat and a pitched wall; verify unit tests for a wall with no opening, one window and a door, and a pitched wall
- [ ] 2.2 Write one `IfcCovering` CLADDING per covered wall in `src/backend/ifc/writer.ts`, related by `IfcRelCoversBldgElements`, with a derived GlobalId and an `IfcSurfaceStyle` in the covering's colour; verify `tests/ifc.test.ts` shows the entity, the relationship, the colour and the voids, and a model with no covering has none
- [ ] 2.3 Verify the round-trip check and the IfcOpenShell checks pass for a covered model (`npm run build` on a scratch model, reverted)

## 3. Viewer: recognising the covering

- [ ] 3.1 Spike: confirm the fragments model tells the viewer which meshes are `IfcCovering`; verify by logging the category of a covered wall's meshes in a scratch model. If it does not, take the fallback in design decision 6 and update the design before going on
- [ ] 3.2 Mark covering meshes in the viewer and keep them out of `styleOfColour`; verify `tests/viewer-presentation.test.ts` shows a covering in its own colour in the `ifc` style and that a wall's tint is unchanged
- [ ] 3.3 Add the `exterior` URL switch (`0` hides coverings, default `1`) beside the other viewer switches and the docs of the URL state; verify a viewer test shows `exterior=0` removes the covering

## 4. Viewer: styles

- [ ] 4.1 Fill a covering in the measured style as the wall tint pushed toward its colour, in `src/frontend/scene/effects/measured.ts`; verify `tests/style-effects.test.ts` shows the covered face tinted and an uncovered face unchanged
- [ ] 4.2 Stop the covering's coincident lines doubling the wall's in the measured pen; verify a close-up of a covered window and corner in the viewer
- [ ] 4.3 Make the sun treat a covering as part of its wall (it casts as the wall does); verify `tests/viewer-sun.test.ts` shows a covered wall's shadow is the same as an uncovered one's
- [ ] 4.4 Verify the plan, blueprint and sketch styles are unchanged for a covered model, and check the covering at a near and a far camera for depth fighting

## 5. Model and docs

- [ ] 5.1 Cover Elmstead's street-facing and garden-facing outer walls in green (`#7c8764`, from the owner's photo), not the party or garden boundary walls; verify `npm run check models/elmstead.ts` passes and its constraints are unaffected
- [ ] 5.2 Update `docs/modelling.md` (wall fields, `rectWalls`), `docs/ifc.md`, `docs/ifc-coverage.md` (`IfcCovering` is now partly covered) and `docs/rendering.md`; verify they name `covering`, the `exterior` switch and the cladding relationship
- [ ] 5.3 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify they pass with the generated files regenerated
- [ ] 5.4 Take before and after viewer pictures of Elmstead with `style=measured` and `style=ifc`, and with `exterior=0`, for the PR; verify the working tree has no scratch model left behind

## Workflow follow-up

- Sync the four capability deltas into `openspec/specs/` after the pull request merges.
- Archive the change.
