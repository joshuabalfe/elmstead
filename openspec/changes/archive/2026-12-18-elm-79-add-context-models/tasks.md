# Tasks

## 1. Schema, ids and the helper

- [x] 1.1 Add `ContextModelSchema` (`id`, `name`, `model`, `at`, `rotation`, optional `elevation`) and an optional `context` array on `BuildingModelSchema` in `src/shared/schema/schema.ts`. Verify with unit tests for each `context-models` schema scenario: no context, a reference, an unknown field.
- [x] 1.2 Add the `context model` node kind to `src/shared/schema/ids.ts`, walked after the components with no storey and no `IdPlace`, and let the unique-id check and `revise()` treat it as ELM-73 treated its context kinds. Verify with the _Context and wall share an id_ and _A revision removes a context model_ scenarios.
- [x] 1.3 Add `contextModel()` to `src/backend/model/helpers.ts`. Verify with the _A neighbour_ authoring scenario.
- [x] 1.4 Run `npm run schema` and verify `schema/building.schema.json` gains `context` and the schema test passes.

## 2. Placement, resolving and building

- [x] 2.1 Add `src/shared/geometry/placement.ts`: place a point, a footprint and a height by a reference's `at`, `rotation` and `elevation`. Verify with unit tests for _Offset and elevation_ and _Rotation_.
- [x] 2.2 Resolve a reference's `model` to one folder under `models/`, with its revision, and report none or several as ERRORs against the reference. Verify with unit tests for _Missing model_ and an ambiguous name.
- [x] 2.3 Make `build` and `all` build each referenced model first, with a stack that reports a cycle. Verify with CLI tests for _Referenced model built first_ and _A cycle_.
- [ ] 2.4 Make `watch` rebuild a referencing model when a referenced model changes. Verify with a test for _Watching a neighbour_. _Moved to ELM-81._

## 3. Checks

- [ ] 3.1 Add the overlap check: the placed wall footprints of a context model against the referencing model's walls, on storeys whose height ranges overlap, over 1 mm². Verify with unit tests for _Neighbour against the party wall_ and _Neighbour drawn into the party wall_. _Moved to ELM-81._
- [ ] 3.2 Keep context out of the diff, the constraints and the model's own checks. Verify with a test that a revision of a model with a reference diffs and checks as without. _Moved to ELM-81._

## 4. Ground

- [x] 4.1 Give `groundSurface` an optional list of placed footprints (context walls and sunken slabs) to cut as holes, and give the IFC writer's terrain element and the viewer's horizon and sun decal the same. Verify with _Lightwell_ as a unit test, and that a model without context has an unchanged ground.
- [x] 4.2 Hide a context model's own terrain element in the viewer. Verify with _Neighbour's own ground_ as a browser test.

## 5. Plan

- [ ] 5.1 Add the context option to `renderPlan` and its band, clipping and break line, with the CLI supplying the loaded models and the viewer's overlay and the plan-versus-3D comparison supplying none. Verify with plan unit tests for _Neighbour cut on the ground floor_, _Neighbour's basement_ and _A long terrace_. _Moved to ELM-81._
- [ ] 5.2 Verify _Comparison unchanged_: the plan-versus-3D test draws the plan without context and the top view with `?context=0`. _Moved to ELM-81._

## 6. Viewer

- [ ] 6.1 Spike: load a second IFC beside the shown one in every style, with the sun on and the sweep running, and record in design.md what needs the fallback. _Moved to ELM-81._
- [x] 6.2 Add `src/frontend/scene/context-models.ts`: load each context model with `loadResident`, place it, give it one pale grey with `highlight`, hide its ground. Verify with a browser test that reads the drawn context ids through a `window.__elmstead…` hook, and with snapshots of _Neighbour beside the house_ inspected with the `inspect-the-rendered-output` skill.
- [x] 6.3 Add the **Context** switch and `?context=`, and the status-line note for an unbuilt context model. Verify with browser tests for _Default_, _Context off_ and _Context not built_.
- [ ] 6.4 Clip context with the section sweep and leave it alone for storey choices and the Roof notch. Verify with _Ground floor shown alone_. _Moved to ELM-81._
- [x] 6.5 Hover: pick context against the shown model and label it "<name> (context)". Verify with _Hovering the neighbour_ and _Building in front of context_.
- [x] 6.6 Sun: context casts and receives shadows, does not cast while off, and still casts where cut. Verify with _Neighbour shades the garden_ and _Context off_.
- [ ] 6.7 Verify that framing, the view buttons, Diff and Transparency ignore context. (Transparency checked by eye: context stays as it is, with no fade or hidden lines; framing, the view buttons and Diff are not checked yet.) _Moved to ELM-81._

## 7. Elmstead's neighbour

- [ ] 7.1 Ask the owner what they know of the attached neighbour: its rear extension's depth and height, its dormers' sizes and positions, whether its ridge lines up with Elmstead's, and the lightwell's size, steps and railing. Record the answers, or that there were none, in the neighbour model's header comment. _Moved to ELM-81._
- [x] 7.2 Write `models/elmstead-neighbour/`: the main house (basement, ground, first floor and attic), the rear extension and flat-roofed box dormers, the lightwell with its steps and railing, and its constraints file left empty. Verify that `npm run all models/elmstead-neighbour` passes.
- [x] 7.3 Add `context: [contextModel(...)]` to `models/elmstead/index.ts` and verify that `npm run all models/elmstead` builds the neighbour first and reports no overlap against the party wall. (The overlap check is 3.1 and is not done, so the building step is verified and the overlap is not.)
- [x] 7.4 Inspect Elmstead's ground and first-floor plans, the `sw` and `ne` 3D views and a sun view with the `inspect-the-rendered-output` skill, and verify that the neighbour and its lightwell read as grey context beside the party wall.

## 8. Docs and integration

- [x] 8.1 (the build order in `docs/development.md` moved to ELM-81) Document context models in `docs/modelling.md`, the **Context** switch and `?context=` in `docs/rendering.md` and the viewer's URL comment in `engine.ts`, and the build order in `docs/development.md`. _Moved to ELM-81._
- [x] 8.2 (CI ran every group) Run `npm test`, `npm run typecheck` and `npm run format:check`, and verify all pass, with generated files regenerated and no other model's output changed.
- [x] 8.3 Run `npx openspec validate elm-79-add-context-models --strict` and verify it passes.
- [x] 8.4 Put Elmstead's plan, its 3D view with `context=0` against the default, and a sun view in the PR description, published on the `pr-evidence` branch as AGENTS.md describes.

## 9. Solid stair flights

- [x] 9.1 Add the optional `solid` field to a stair flight and `flightProfile`'s filled variant, used by the writer and the round-trip volume. Verify with the _Solid flight_ and _Flight without the flag_ unit tests, and that the basement stairs build and validate.
- [x] 9.2 Set `solid` on Elmstead's and the neighbour's basement external flights, and give their top landings the depth of their height above the basement floor. Verify in the viewer that no void shows under either stair.
- [x] 9.3 Document `solid` in `docs/modelling.md` and `docs/ifc.md`.

## 10. Added while building the proof of concept

- [x] 10.1 Fill the ground's context holes while Context is off: a second `IfcGeographicElement` (`ground-context-infill`) the viewer shows only then, and drop the neighbour's holes from the ground line, the horizon and the sun's ground. Verify with the infill unit test and the Context-off view.
- [x] 10.2 Draw context by kind of element in the viewer (`scene/context-tones.ts`), semi-transparent at 60%, and in the Drawing styles flat in the paper's tone with its grain, class outlines, no pigment pooling and no highlights. Verify with the context-greys unit tests, `viewer-context` and `style-effects`.
- [x] 10.3 Detail Sevenoaks as Elmstead's front and as the owner's photos show its rear: bay and front windows, rear windows, rear extension with a lantern and bifold window, sunken patio and garden with steps, boundary wall and fence, dormers with a divider.
- [x] 10.4 Close the voids under Elmstead's basement steps (split out as #262, already merged).

## Workflow follow-up

- ELM-73's draft PR (#239) is closed; its branch is kept.
- Sync the delta specs and archive the change after the PR is reviewed, on a branch named `elm-79-add-context-models-archive`.
