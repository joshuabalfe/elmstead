# Tasks

## 1. The schema and the ground

- [x] 1.1 Add the optional `fade: { from, to }` to the `ContextModel` schema and to the `contextModel` helper, and run `npm run schema`; verify with a schema test that a fade validates, an unknown key in it fails, and a model without one is unchanged
- [x] 1.2 Report an ERROR against the entry's id when `from` equals `to` (a schema refinement, as the checks are keyed by storey collection); verify with a test
- [x] 1.3 Leave a fading reference out of the ground's holes and infill (`placedGround`, `groundInfill`) while its extent is still covered; verify with unit tests that the ground is whole under a fading house and still cut for another reference in the same model
- [x] 1.4 Document `fade` in `docs/modelling.md#context-models`, and verify `npm run format:check` passes on it

## 2. The viewer

- [x] 2.1 Add a pure function for the eased factor along a fade line (1 at `from`, 0 at `to`, clamped, smoothstep) and verify its values at both ends, the middle and past either end in unit tests
- [x] 2.2 Spike first, then build: prove the fade reaches the Drawing styles' ink by carrying the factor into the G-buffer pass (`measured-pass.ts`, and `blueprint-pass.ts`) and scaling line weight and fill by it, on the Wash style, and verify with a close-up that no outline is left at the far end; if it cannot be made smooth, stop and say so before going on
- [x] 2.3 Patch the context materials to multiply alpha by that factor from the fragment's world position, with the line and span written per draw (checking first whether two context models share a material), and verify by unit test that a reference with no fade compiles the same shader as before
- [x] 2.4 Make a fading context model cast a shadow that fades along its fade line, scale the shadowed-colour factor it receives by its remaining fade so a shadow on the fading surface keeps about its solid-context weight as the house fades, and draw no shadow where a third or less remains; verify with the sun on that the ground under the far end has no shadow of it
- [x] 2.5 Check the fade in every style (`ifc`, `plan`, `blueprint` and each Drawing style) and in a close-up of the near end beside No 5, and fix any hard edge, banding or mismatch of the near end's opacity with No 5's; verify with the `inspect-the-rendered-output` recipe and keep the pictures for the PR
- [x] 2.6 Document the fade in `docs/rendering.md` (the Context bullet), and verify the plan snapshot of Elmstead is unchanged

## 3. The terrace

- [x] 3.1 Add `models/elmstead/context/06-next-house`, a massing of the next house (the terrace's outline, eaves, ridge and roof pitch, no openings, from the street level up), with its guesses named in its header comment; verify with `npm run check` and `npm run build` on it
- [ ] 3.2 Refer to it from `models/elmstead/index.ts` one frontage past No 5 with a fade over `houseDepth`, and update the file's header comment and the Context section of `docs/modelling.md`; verify `npm run all models/elmstead` passes and that the only change to Elmstead's IFC is its ground slab, larger to cover the placeholder and the pavement, with no hole for the placeholder
- [x] 3.3 Extend the pavement along that frontage and give its reference the same fade; verify the pavement dissolves with the house in a 3D view from the street
- [x] 3.4 Look at the whole terrace in 3D from the street and from above (`inspect-the-rendered-output`) and confirm the terrace reads as continuing, with no hard edge at the far end
- [x] 3.5 Carry the fade onto the street behind: add `models/elmstead/context/06-culver-park` (house 5 again on `terracePlot(6)`), extend `06-pavement` along the street behind's frontage, and refer to the house with the terrace's fade; verify `npm run all models/elmstead` passes and Culver Park fades out beside the terrace in `ifc`, Wash and `blueprint` from behind

## 4. Finish

- [ ] 4.1 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; open the draft PR titled `ELM-103: …` on branch `elm-103-fade-out-terrace` with the 3D pictures (before and after, and a close-up of the fade) in the description, as AGENTS.md asks

## Workflow follow-up

- Archive the change after the PR is merged.
