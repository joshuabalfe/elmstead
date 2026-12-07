# Tasks

## 1. Schema, authoring and model docs

- [ ] 1.1 Add `externalSill: z.boolean().optional()` to `WindowSchema` and `DormerWindowSchema`; verify schema tests accept `false`, reject a non-boolean, and reject the field on a roof window.
- [ ] 1.2 Make `window()` record `externalSill` from its size and `dormer()` record it from its window option, omitting it when not given; verify helper tests cover both.
- [ ] 1.3 Run `npm run schema` and verify the committed `schema/building.schema.json` matches a fresh export.
- [ ] 1.4 Document the field, its default and the `externalSill: false` override in `docs/modelling.md`; verify the commands and examples read as written.

## 2. Shared sill geometry

- [ ] 2.1 Add `src/shared/geometry/sill.ts` with `SILL_PROUD`, `SILL_THICKNESS`, `SILL_EMBED`, `outsideFace`, `wallSill` and `dormerSill`; verify unit tests for one room, no room, rooms on both sides, a reveal splaying to the outside face, and the board's volume.
- [ ] 2.2 Use `outsideFace`/`wallSill` in the writer and round-trip rather than repeating the probe or the dimensions; verify a unit test proves the drawn width and expected volume come from the same result.

## 3. IFC export and verification

- [ ] 3.1 Write the wall window's board into its `IfcWindow` `Body` with the `sill` style; verify `npm run build models/examples/example-cottage/index.ts` passes the round-trip and the IFC validation.
- [ ] 3.2 Write the dormer window's board into its `IfcWindow` `Body` in the front wall's frame, outward at Z = 0 and negative; verify the dormer round-trip volume includes it and a test reads the board's extent outside the front wall's outer face, 40 mm proud and 20 mm in.
- [ ] 3.3 Write the writer's first property sets: one shared `Pset_WindowCommon` with `HasSillExternal` per value (TRUE, FALSE), each linked to its windows by one `IfcRelDefinesByProperties` and written only when used; verify IfcOpenShell validation passes and a test reads TRUE for a board, FALSE for `externalSill: false`, no property set on a roof window, two sets for a mixed model and one for a uniform one, and the same GlobalIds across two exports.
- [ ] 3.4 Add the `sill` entry to `STYLES` and verify it is at least 0.02 from every other entry in linear RGB.
- [ ] 3.5 Extend the expected volumes in `src/backend/ifc/roundtrip.ts` and `dormerVolume`; verify a test reports a deliberately wrong board volume and that `externalSill: false` expects none.
- [ ] 3.6 Document the board, its side inference, the property set and the `sill` colour in `docs/ifc.md`; verify the mapping table and colour rule match the writer.

## 4. Viewer presentation

- [ ] 4.1 Verify `styleOf` recognises the `sill` colour and plan style leaves the board in that colour rather than charcoal; add a viewer test for both.
- [ ] 4.2 Verify the board hides with its window's storey and follows a changed window in Diff mode; add a viewer test.
- [ ] 4.3 Verify the plan-versus-3D comparison skips the sill: add a test that `isIgnoredColour` is true for the sill colour, and run the plan-versus-3D tests on the example cottage and Elmstead, whose lit top view shades the board, so the extra board outside the wall does not fail a storey.
- [ ] 4.4 Document the sill presentation and the unchanged plan overlay in `docs/rendering.md`; verify the text matches the viewer's behaviour.

## 5. Integration and visual check

- [ ] 5.1 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify all pass.
- [ ] 5.2 Build and render the example cottage and Elmstead, then use the `inspect-the-rendered-output` skill to check the 3D views and plan style: the board reads on the outside silhouette, the top view does not crop it, and the plan PNGs are unchanged.
- [ ] 5.3 If the top view crops the board, widen `shownPlanExtent` by the sill projection and re-run the plan-versus-3D tests.

## Workflow follow-up

- Archive the change with `openspec-archive-change` after review.
- Open or update the draft pull request for ELM-45, with before-and-after 3D and close-up pictures as `AGENTS.md` requires for a visible change.
