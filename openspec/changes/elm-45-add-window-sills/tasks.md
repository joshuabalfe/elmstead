# Tasks

## 1. Schema, authoring and model docs

- [x] 1.1 Add `externalSill: z.boolean().optional()` to `WindowSchema` and `DormerWindowSchema`; verify schema tests accept `false`, reject a non-boolean, and reject the field on a roof window.
- [x] 1.2 Make `window()` record `externalSill` from its size and `dormer()` record it from its window option, omitting it when not given; verify helper tests cover both.
- [x] 1.3 Run `npm run schema` and verify the committed `schema/building.schema.json` matches a fresh export.
- [x] 1.4 Document the field, its default and the `externalSill: false` override in `docs/modelling.md`; verify the commands and examples read as written.

## 2. Shared sill geometry

- [x] 2.1 Add `src/shared/geometry/sill.ts` with `SILL_PROUD`, `SILL_THICKNESS`, `SILL_EMBED`, `outsideFace`, `wallSill` and `dormerSill`; verify unit tests for one room, no room, rooms on both sides, a reveal splaying to the outside face, and the board's volume.
- [x] 2.2 Use `outsideFace`/`wallSill` in the writer and round-trip rather than repeating the probe or the dimensions; verify a unit test proves the drawn width and expected volume come from the same result.

## 3. IFC export and verification

- [x] 3.1 Write the wall window's board into its `IfcWindow` `Body` with the `sill` style; verify `npm run build models/examples/example-cottage/index.ts` passes the round-trip and the IFC validation.
- [x] 3.2 Write the dormer window's board into its `IfcWindow` `Body` in the front wall's frame, outward at Z = 0 and negative; verify the dormer round-trip volume includes it and a test reads the board's extent outside the front wall's outer face, 40 mm proud and 20 mm in.
- [x] 3.3 Write the writer's first property sets: one shared `Pset_WindowCommon` with `HasSillExternal` per value (TRUE, FALSE), each linked to its windows by one `IfcRelDefinesByProperties` and written only when used; verify IfcOpenShell validation passes and a test reads TRUE for a board, FALSE for `externalSill: false`, no property set on a roof window, two sets for a mixed model and one for a uniform one, and the same GlobalIds across two exports.
- [x] 3.4 Add the `sill` entry to `STYLES` and verify it is at least 0.02 from every other entry in linear RGB.
- [x] 3.5 Extend the expected volumes in `src/backend/ifc/roundtrip.ts` and `dormerVolume`; verify a test reports a deliberately wrong board volume and that `externalSill: false` expects none.
- [x] 3.6 Document the board, its side inference, the property set and the `sill` colour in `docs/ifc.md`; verify the mapping table and colour rule match the writer.

## 4. Viewer presentation

- [x] 4.1 Verify `styleOf` recognises the `sill` colour and plan style paints the board's upward faces charcoal like a wall's, so the board's top joins the wall's own sill face; add a test for both.
- [x] 4.2 Verify the board hides with its window's storey and follows a changed window in Diff mode; add a viewer test.
- [x] 4.3 Keep the sill out of the plan-versus-3D comparison: it publishes the model with `externalSill: false`, because the plan draws no sills and a charcoal board top would widen the 3D wall box; run the comparison on the cottage and Elmstead.
- [x] 4.4 Document the sill presentation and the unchanged plan overlay in `docs/rendering.md`; verify the text matches the viewer's behaviour.

## 5. Integration and visual check

- [x] 5.1 Run `npm test`, `npm run typecheck` and `npm run format:check`; verify all pass.
- [x] 5.2 Build and render the example cottage and Elmstead, then use the `inspect-the-rendered-output` skill to check the 3D views and plan style: the board reads on the outside silhouette, the top view does not crop it, and the plan PNGs are unchanged.
- [x] 5.3 If the top view crops the board, widen `shownPlanExtent` by the sill projection and re-run the plan-versus-3D tests. (Checked: the top views do not crop it and the plan-versus-3D tests pass, so the extent is unchanged.)

## Workflow follow-up

- Archive the change with `openspec-archive-change` after review.
- Open or update the draft pull request for ELM-45, with before-and-after 3D and close-up pictures as `AGENTS.md` requires for a visible change.
