# Tasks

## 1. Schema, helper and checks

- [x] 1.1 Add the optional `group` (a non-empty string) to `ContextModelSchema`, a helper that gives a group's identifier, and `group` to `contextModel(...)`; run `npm run schema`. Verify with unit tests for the identifier, an empty `group` failing validation, and a model without groups giving the same JSON as before.
- [x] 1.2 Add the check that two group names with one identifier are an ERROR naming both. Verify with a test for the clash and one for two entries sharing a group.
- [x] 1.3 Document `group` in `docs/modelling.md` (the context section) and verify the example there loads.

## 2. Ground infill per group

- [x] 2.1 Carry each entry's group identifier on `GroundContext` (`placedGround`, `fetchContextGround`), and have the IFC writer write `ground-context-infill:<identifier>` for each group, or the single `ground-context-infill` when no entry has a group. Verify with an IFC test over a two-group model (two pieces, each cut by its group alone) and one over a no-group model (the IFC bytes are unchanged).
- [x] 2.2 Document the pieces in `docs/ifc.md` and verify with `npm run test:unit`.

## 3. Viewer

- [x] 3.1 Record each loaded context model's group in `context-models.ts` and set visibility per group (`setGroupOn`), with `drawn()` listing only what is drawn. Verify with a unit test over two groups.
- [x] 3.2 Add per-group state to the store and engine: `toggleContextGroup`, the master switch derived from the groups, `?contextOff=` read and written, `?context=0` winning. Verify with tests for each scenario in the `ifc-viewer` delta (default, start with a group off, unknown id, last group hidden, master off then on).
- [x] 3.3 Make the ground follow the groups drawn: `activeContext()` filters by group, `storey-motion.ts` shows each infill piece while its group is off, and the sun re-reads its casters. Verify with viewer tests that hide each group in turn and check the ground's holes, the ground line and the casters.
- [x] 3.4 Make hover (`scene/identify.ts`) skip context models whose `object.visible` is false, as measure does. Verify with a viewer test that hovers where a hidden group stood, with the switch off and with one group off, and reads `window.__elmsteadHover` as null or the drawn model behind.
- [x] 3.5 Show the checkboxes under the **Context** switch only for a model with more than one group, and verify with a Toolbar test and a screenshot of both states taken with the `inspect-the-rendered-output` skill.

## 4. Elmstead

- [x] 4.1 Split `models/elmstead/context/pavement/` into `pavement-picton-road/` and `pavement-culver-park/`, cut at the garden's rear wall (`x = gardenOuterX`), with the shared geometry in one module. Verify with `tests/pavement.test.ts` rewritten: the two outlines share the edge on `x = gardenOuterX` exactly, have no overlap, together match the old outline's area to within 0.1 % (rounding the cut's outer point costs about 0.004 %) with no point off it but the cut's two ends, and keep their widths.
- [x] 4.2 Group Elmstead's context as **Picton Road** (Nos 2 to 5, the placeholder No 6 and their pavement) and **Culver Park** (Nos 1 to 6 and their pavement), with the faded `06-pavement` split by street into `06-pavement-picton-road` and `06-pavement-culver-park`, update the context comment in `models/elmstead/index.ts` and `docs/modelling.md`, and verify `npm run all models/elmstead` passes.
- [x] 4.3 Look at the result with the `inspect-the-rendered-output` skill: no seam where the pavements meet, and each group hidden in turn leaves no hole in the ground. Keep the pictures for the PR description.

## 5. Finish

- [x] 5.1 Run `npx openspec validate --all`, `npm run typecheck`, `npm run format` and `npm run test:changed`, and verify all pass; run `npm test` once before the PR leaves draft.

## Workflow follow-up

- Open the draft PR titled `ELM-105: Add context groups` when the number is taken, on a branch named `elm-105-add-context-groups`.
- Archive the change after review.
