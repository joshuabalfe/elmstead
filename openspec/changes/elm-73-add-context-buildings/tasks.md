# Tasks

## 1. Schema and ids

- [ ] 1.1 Add `ContextMassSchema`, `ContextDormerSchema` (`DormerSchema.pick()` of the placement and `roof` fields) and `ContextBuildingSchema` (`masses` min 1, `roofs` as `RoofSchema`, `dormers`, optional `note`) to `src/shared/schema/schema.ts`, and an optional `context` array on `BuildingModelSchema`. Verify with unit tests for each `context-buildings` schema scenario: no context, an empty `masses`, an unknown field, `top` not above `base`.
- [ ] 1.2 Add the `context building`, `context mass`, `context roof`, `context roof plane` and `context dormer` node kinds to `src/shared/schema/ids.ts`, walked after the components with no storey and no `IdPlace`. Verify with the _Walk order_ scenario as a unit test.
- [ ] 1.3 Extend the unique-id check's kind names to the context kinds. Verify with the _Context mass and wall share an id_ unit test.
- [ ] 1.4 Run `npm run schema` and verify `schema/building.schema.json` gains `context` and the schema test passes.

## 2. Context geometry and checks

- [ ] 2.1 Add `src/shared/geometry/context-building.ts`, with the mass prism (from `prism.ts`), the roof plane solid (eaves level to top surface, and the plane's slab where it overhangs) and the solid dormer, each with its volume, reusing `roof.ts` and `dormer.ts`. Verify with unit tests: the 240 m³ mass, a gabled roof closed down to the eaves, and a `shed` dormer at pitch 0 as a level-topped box with a back face at `depth` up the slope.
- [ ] 2.2 Run the outline, roof-eaves, shared-edge, dormer-fit and dormer-meets-roof checks on context parts, with host planes looked up within their own context building, and add the _roof plane not on its own context building_ ERROR. Verify with unit tests for _Self-intersecting footprint_, _Dormer off its plane_ and _Dormer on another building's roof_.
- [ ] 2.3 Add the context-overlaps-a-wall check: `polygon-clipping` against `wallSegmentFootprint`, area over 1 mm², on storeys whose height range overlaps the mass's. Verify with unit tests for _Neighbour against the party wall_ (no issue) and _Neighbour drawn into the party wall_ (ERROR naming the wall).

## 3. Authoring, revisions and diff

- [ ] 3.1 Add `contextBuilding()`, `contextMass()` and `contextDormer()` to `src/backend/model/helpers.ts`, and export them from the authoring API (`defineBuilding` already accepts `context`). Verify with the `model-authoring` scenarios as unit tests.
- [ ] 3.2 Add a case for the `context ` kinds to `editable` in `revise.ts`, beside the stair parts' case, so an edit naming a context id fails saying context is not edited by revisions. The base's `context` is already carried by its `structuredClone`. Verify with the two _Revisions inherit context_ scenarios.
- [ ] 3.3 Keep context out of the diff. Verify with the _Diff of a revision_ unit test: no context id in the diff file or summary.
- [ ] 3.4 Add a context building with a mass, a roof and a dormer to the one-of-every-kind fixture. Verify that the fixture's coverage test and the model checks on it pass.
- [ ] 3.5 Document context buildings in `docs/modelling.md`: what they are, the helpers, that heights are on the storey datum, that every context building needs a `note`, and that revisions do not edit context. Verify the example in the docs typechecks when pasted into a scratch model.

## 4. IFC export and verification

- [ ] 4.1 Write each context building as an `IfcBuilding` aggregated under the `IfcSite` after the building, moving the site's `IfcRelAggregates` to after the context buildings are created, with its proxies contained in it, `ObjectType`s, `Tag`s, bodies from `context-building.ts`, and one context grey surface style. Verify with writer unit tests for _Model with a context building_, _Neighbour with a dormer_ and _Context colour_.
- [ ] 4.2 Verify _Building unchanged_: build the every-kind fixture with and without its context building, and compare the building's entities and GlobalIds in a test.
- [ ] 4.3 Classify the context kinds in the round-trip's IFC-treatment table and add their expected volumes. Verify with _Context bodies are checked_ and _A mass's volume_, and with `npm run build` on the fixture passing the IfcOpenShell validation.
- [ ] 4.4 Update `docs/ifc.md` and `docs/ifc-coverage.md` with the context `IfcBuilding` and proxies, and verify `npm run format:check` passes on them.

## 5. Viewer

- [ ] 5.1 Spike: load the fixture's IFC and confirm that Fragments returns geometry for the storey-less context proxies (the ground, contained in the site, suggests it will), and that a two-pass (depth, then colour) group draws correctly in every style with its effects. Record the outcome in design.md, and switch to the fallbacks named there if either fails.
- [ ] 5.2 Add `src/frontend/scene/context-buildings.ts` (`scene/context.ts` is the existing `SceneContext`): hide the context items in Fragments, rebuild them from `getItemsGeometry` as one group, two-pass tinted in each style's context colour, drawn after the building. Verify with a browser test that reads the drawn context ids through a `window.__elmstead…` hook, and with snapshots of _Neighbour beside the house_ and _Overlapping parts_ inspected with the `inspect-the-rendered-output` skill.
- [ ] 5.3 Add the **Context** switch and `?context=0|1`, on by default and disabled on models with no context, following the `ground` and `furnishings` switches. Verify with browser tests for _Default_, _Context off_ and _Snapshot without context_.
- [ ] 5.4 Clip context with the section sweep's planes, and leave it alone for storey choices and the Roof notch. Verify with browser tests for _Ground floor shown alone_ and _Every storey shown_.
- [ ] 5.5 Hover: pick context against the building and label it "<name> (context)". Verify with browser tests for _Hovering the neighbour_ and _Building in front of context_.
- [ ] 5.6 Sun: context casts and does not receive, does not cast while switched off, and still casts where the sweep cuts it. Verify with browser tests for _Neighbour shades the garden_ and _Context off_.
- [ ] 5.7 Verify that Diff, Transparency, framing and the ground ignore context: a browser test for _Diff of a revision_, and a test that the framing and ground extent of the fixture are equal with and without its context building.
- [ ] 5.8 Document the **Context** switch and `?context=` in `docs/rendering.md` and the viewer's URL comment in `engine.ts`.

## 6. Plan drawing

- [ ] 6.1 Add a `context` option to `makeView` that grows the sheet, not the extent, by a 2000 mm band on each side where a cut mass lies beyond the extent, and pass it from `renderPlan` only. Draw the cut masses first: a grey fill with a lighter outline, `data-id` per mass, clipped to the extent plus the band with a break line at the clip, and one name label per context building. Verify with plan unit tests for _Neighbour cut on the ground floor_, _Neighbour's rear extension below the first floor_, _A long terrace_ and _No context on a storey_.
- [ ] 6.2 Keep context out of `renderFloor`, `renderWallTops` and `renderPlanAnnotations`, and make the plan-versus-3D test draw and view without context. Verify with _Overlay unchanged_ and _Comparison unchanged_.
- [ ] 6.3 Mark context masses as drawn in the plan's per-kind table, and context roof planes, roofs and dormers as not drawn. Verify with the cross-stage _Every kind reaches every stage_ test.

## 7. Elmstead's neighbour

- [ ] 7.1 Ask the owner what they know of the attached neighbour: its rear extension's depth and height, its dormers' sizes and positions, and whether its ridge lines up with Elmstead's. Record the answers, or that there were none, in the `note`.
- [ ] 7.2 Write `models/elmstead/context.ts`: the neighbour's main mass, starting from Elmstead's core mirrored across the party line, its rear extension, a gabled roof matching Elmstead's ridge and eaves, and its flat-roofed box dormers. Add it to `index.ts`. Verify that `npm run all models/elmstead/index.ts` passes, with no overlap reported against the party wall.
- [ ] 7.3 Inspect Elmstead's ground and first-floor plans, the `sw` and `ne` 3D views, and a sun view with the `inspect-the-rendered-output` skill, and verify that the neighbour reads as grey context beside the party wall.

## 8. Integration

- [ ] 8.1 Run `npm test`, `npm run typecheck` and `npm run format:check`, and verify all pass, with generated files regenerated and no other model's output changed.
- [ ] 8.2 If ELM-72 (trees) has merged, rebase this change's MODIFIED requirements on the specs it left, keeping its scenarios. Run `npx openspec validate elm-73-add-context-buildings --strict` and verify it passes.
- [ ] 8.3 Put Elmstead's plan, its 3D view before and after with `context=0` against the default, and a sun view in the PR description, published on the `pr-evidence` branch as AGENTS.md describes.

## Workflow follow-up

- Sync the delta specs and archive the change after the PR is reviewed, on a branch named `elm-73-add-context-buildings-archive`.
