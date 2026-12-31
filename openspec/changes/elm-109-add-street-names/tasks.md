# Tasks

## 1. Schema, helper, checks and docs

- [x] 1.1 Add the optional top-level `streets` array (`StreetSchema`: `id`, `name`, `from`, `to`, `width`, strict, points differ, positive width) to `BuildingModelSchema`, add `street(id, name, from, to, width)` to the authoring helpers, and run `npm run schema`. Verify with tests for a valid street and for zero width, `from == to`, unknown fields and a missing name failing validation, and for the helper's JSON shape.
- [x] 1.2 Add `checkStreets(model)` to the model checks: street ids unique among streets and against every id in the model's id keyspace (ERROR naming both kinds), and the name fits its run at letter height `width × 0.55` with average glyph width `0.68` (bold DejaVu Sans) (ERROR against the street id otherwise). Verify with tests for a valid street, a short run, a duplicate street id and a street id clashing with a wall.
- [x] 1.3 Document street entries and the helper in `docs/modelling.md` and verify the example there loads.

## 2. Shared placement

- [x] 2.1 Add `STREET_LABEL` constants to the plan style module and a shared placement module in `src/shared/render/`: direction chosen to read upright for the given sheet/view turn (including 0° project orientation), plan band from the model-wide `buildingPlanExtent`, near-kerb cross placement, centre-of-run anchor, plan layout (null when not adjacent or too short) and 3D layout (always present, target height). Verify with unit tests for target height, upright direction for both run directions and both turns, a far street returning null on the plan and present in 3D, the text box lying inside the carriageway, the along anchor using the model-wide extent, and `fitShare` shrinking.

## 3. Plan drawings

- [x] 3.1 In `renderPlan` only, draw each street's plan layout on every storey: after context and beneath walls, a `street-name` group with the street's `data-id`, bold `C.street` text at `height × PX_PER_MM` px, rotated to the drawn direction; add the padded text rectangle to the sheet bounds without changing overall dimensions or extent. Keep street names out of `renderFloor`, `renderWallTops` and `renderPlanAnnotations`. Verify with tests for presence on ground and upper storeys, absence for a far street, rotation/uprightness in north and project orientations, the queryable group, `renderPlanAnnotations`/`renderFloor` containing no street names, the sheet holding the label, the growth bound, and unchanged overall dimensions.
- [x] 3.2 Run `npm run render models/elmstead` (or a test model with streets) and inspect the plan PNGs with the `inspect-the-rendered-output` skill: the names are legible, lie along the carriageway centreline, and every storey shows Picton Road and Trafalgar Road while Culver Park is absent. Keep pictures for the PR description.

## 4. Viewer, framing and snapshots

- [x] 4.1 Add the viewer's street-name group: flat `labelTexture` planes on the ground at `building.groundLevel + STREET_LIFT` (30 mm), using the shared 3D layout and plan angle for yaw, unlit, transparent, depth-written off, depth-tested, outside storey groups; owned by the engine's load/clear/dispose path; add a test hook listing each street's placement and whether drawn. Visibility is on by default including snapshots; `?streets=0` hides it; labels, ground, context and storeys do not. Verify with viewer tests for the plane's position/yaw at ground level, visibility in snapshots, `?streets=0`, `?labels=0`, `?ground=0`, `?context=0`, storey selection, and a model with no streets.
- [x] 4.2 Extend `shownPlanExtent` framing to include the padded text rectangle of every street whose plan layout is non-null for the model-wide extent (using `site.northAngle`), leaving far streets and streetless models unchanged. Verify with framing tests and snapshot tests: adjacent street labels are framed and visible in the 3D snapshots; a far street is outside the frame. Inspect every style and the 3D snapshots with the `inspect-the-rendered-output` skill; if a post-processed style washes the flat text out, move it outside that pass. Keep pictures for the PR.
- [x] 4.3 Document street names in the viewer (flat on the road, `?streets=0`, framing, snapshot behaviour, indirect labels) in `docs/rendering.md`.

## 5. Elmstead

- [x] 5.1 Add `models/elmstead/streets.ts` with `street-picton-road` (`Picton Road`, 7000 mm, centre `x = kerbX − 3500`, plan y 0 to `coreD`), `street-culver-park` (`Culver Park`, 5000 mm, centre `x = backKerbX + 2500`, plan y 0 to `coreD`) and `street-trafalgar-road` (`Trafalgar Road`, 5900 mm, centre `y = −3750`, plan x 0 to `coreW`), using the existing context constants (export any that are private), and pass them in `models/elmstead/index.ts`. Verify with an Elmstead test that the three streets parse, names and widths match, every storey plan shows Picton and Trafalgar but not Culver, and the IFC output is unchanged.
- [x] 5.2 Run `npm run all models/elmstead` and inspect the plan PNGs and 3D snapshots with the `inspect-the-rendered-output` skill: Picton Road and Trafalgar Road names are legible and on their roads in the plans and in the standard 3D snapshots; Culver Park lies on its road in the 3D scene and appears with a wider `camera=` view. Keep pictures for the PR.

## 6. Checks and finish

- [x] 6.1 Run `npx openspec validate --all`, `npm run schema` (and check `schema/building.schema.json` is up to date), `npm run typecheck`, `npm run format` and `npm run test:changed`; verify all pass. Run the full `npm test` once with the owner's go-ahead before the PR leaves draft.
- [x] 6.2 Archive the change after review, or state in the PR why it is not archived in the same pull request.

## Workflow follow-up

- Open the draft PR titled `ELM-109: Add street names` when the number is taken, on a branch named `elm-109-add-street-names`.
- Archive the change after review.
