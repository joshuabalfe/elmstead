# Tasks

## 1. Schema and derived geometry

- [x] 1.1 Update `src/shared/schema/schema.ts`:
  - Add `RoofPlaneSchema`: id, outline, `eaves: { start, end }`, integer-mm `eavesHeight`, a `pitch`
    with 0 ≤ pitch < 90 (a JSON-Schema-carriable range), and a positive `thickness`.
  - Add `RoofSchema`: id, optional name, and `planes` with at least one plane.
  - Add `roofs: z.array(RoofSchema).optional()` to `StoreySchema`, and export the types.

  Add schema tests for:
  - a valid gable roof;
  - a roof with no planes;
  - pitch 0 and pitch 90;
  - zero thickness;
  - a stray `ridgeHeight` field;
  - a storey with no `roofs`.

  Run `npm run schema`, confirm the exported schema carries the pitch range, and check that every
  existing model still validates.

- [x] 1.2 Add `roofs` to `STOREY_KINDS` in `src/shared/schema/kinds.ts`, with plane children, and add
      the `roof` and `roof plane` node kinds to `src/shared/schema/ids.ts`. Extend the "every kind
      walked" test and add a test that a roof's planes follow it. Verify `npm run typecheck` and the
      ids tests pass.
- [x] 1.3 Add `src/shared/geometry/roof.ts`, covering:
  - the signed perpendicular distance from the eaves line;
  - the underside height at a plan point;
  - the local frame (origin, X, Y, normal);
  - the outline mapped into the frame;
  - the extrusion direction and depth;
  - plan area and volume;
  - the shared edges within one roof.

  Add unit tests for:
  - the ridge height (3200 mm at x = 4512);
  - an overhang (−300 mm at 45° from 2500 gives 2200);
  - a flat plane;
  - the frame axes for eaves along +y;
  - a volume of about 6.64 m³ for 4512 × 6000 × 200 mm;
  - shared-edge detection in either point order.

## 2. Helpers and checks

- [x] 2.1 Add `roofPlane(id, outline, { eaves, eavesHeight, pitch, thickness })` and
      `roof(id, planes, { name? })` to `src/backend/model/helpers.ts`, and export them from the model
      index. Add tests that the helpers return exactly the given values, in order. Verify the helpers
      tests pass.
- [x] 2.2 Update `src/backend/checks/model.ts`:
  - roof and plane ids join the unique-id walk;
  - plane outlines join the simple-polygon rule;
  - add a zero-length-eaves ERROR;
  - add the shared-edge ERROR (1 mm tolerance, against the later plane, naming the other plane and
    the difference, within one roof only).

  Add checks tests for:
  - a plane sharing an id with a slab;
  - a roof sharing an id with its plane;
  - a self-intersecting plane;
  - zero-length eaves;
  - a ridge that meets;
  - a mistyped 100 mm ridge mismatch;
  - two roofs with mismatched heights, which are not compared.

  Verify `npx vitest run tests/checks.test.ts` passes.

## 3. IFC export and verification

- [x] 3.1 Add `STYLES.roof` to `src/shared/ifc/styles.ts`, at least 0.02 in RGB distance from every
      other entry. Extend the style-distinctness test.
- [x] 3.2 Update `src/backend/ifc/writer.ts`:
  - write each roof as an `IfcRoof` contained in its storey, with `Tag` and `Name`, no
    `Representation`, and a `PredefinedType` of `FLAT_ROOF`, `SHED_ROOF` or `NOTDEFINED`;
  - write each plane as an `IfcSlab` `ROOF`, aggregated by one `IfcRelAggregates` per roof;
  - give each plane an oblique `IfcExtrudedAreaSolid`, using the frame, profile, direction and
    depth from `roof.ts`, with the `roof` style.

  web-ifc's meshing of the oblique extrusion was probed during review and is correct (see
  design.md). Before going further, open a single pitched plane in the viewer to confirm Fragments
  agrees. If it does not, use the faceted-brep fallback and record it in design.md.

  Add IFC tests for:
  - the entities, the aggregate and the predefined types;
  - tags and names;
  - styling;
  - the solid's axes, extrusion direction and depth. A volume-only test cannot catch a solid
    extruded square to the slope, so this needs its own assertion.

- [x] 3.3 Add the roof-plane volumes to `roundTripChecks` in `src/backend/ifc/roundtrip.ts`,
      computed with `roof.ts`. Add round-trip tests for a pitched gable and a flat plane, and verify
      `npx vitest run tests/ifc.test.ts` passes.
- [x] 3.4 Build `models/examples/example-cottage` before and after the change,
      and diff the IFC bytes to confirm that a model without roofs is byte-identical.

## 4. Plans and viewer

- [x] 4.1 Add a plan test that a storey with a roof overhanging everything renders byte-identically
      to the same storey without it, with and without `--ids`, and with no `roof` group. The plan code
      should need no change. If it does, keep `roofs` out of `renderPlan` and the shared overlay
      renderers.
- [x] 4.2 Update the viewer:
  - `styleOf` recognises `roof` once `STYLES.roof` exists. Confirm that the plan-style patch in
    `src/frontend/scene/style.ts` (which patches only `wall`, `slab` and `ground`) leaves it alone;
  - storey ownership comes from `idNodes` through `storeyIndex` in `engine.ts`, with no new code.
    Cover it with the hidden-storey browser test in 4.3;
  - roof outline points join `shownBox` in `engine.ts`;
  - `storeyTop` in `src/frontend/lib/storeys.ts` includes each plane's highest point.
  - In `statusById` (`src/frontend/lib/diff.ts`), each roof plane takes its roof's status, using the
    kind table's children. Add a browser test with a revision that changes a roof's pitch, checking
    that its planes are drawn in the changed colour, and one that removes a roof, checking that
    its planes are drawn as ghosts.
- [x] 4.3 Add the **Roof** notch to the storey selector, replacing the Show Roof switch:
  - a `@roof` option above the topmost storey for a model with a roof, enabling the slider for a
    single storey with a roof;
  - choosing it shows every storey and roof and writes `?roof=1` with no `storeys`; choosing a
    storey clears `roof`; Arrow Up from the topmost storey chooses it and Arrow Down leaves it;
  - a roof on storey S is drawn when S is shown and the Roof notch is chosen or a storey above S is
    shown, each storey's roofs sweeping as a unit of their own, with the section plane clearing a
    drawn roof (`roofTop`, with `storeyTop` leaving roofs out);
  - the default: the topmost storey interactively, the Roof notch in snapshots without
    `?storeys=`, `?roof=0|1` overriding either;
  - remove the switch, its store fields and its counter.

  Add browser tests for:
  - the interactive default (topmost storey, no roof) and choosing Roof (roof drawn, `roof=1`, no
    `storeys`, camera unchanged), then back to the topmost storey (the first picture exactly);
  - Arrow Up to Roof and Arrow Down back;
  - the snapshot default (roof drawn), `?snapshot=1&roof=0`, and a `?storeys=` snapshot naming the
    roofed storey alone (roof not drawn);
  - an outrigger-style roof on a lower storey, drawn once the storey above is chosen;
  - a model without roofs, which has no Roof notch;
  - an overhang in the shown bounds, and the Diff colouring tests kept.

  Confirm that the plan-versus-3D test, including the gable-roofed fixture, is unchanged.

- [x] 4.4 Fix the review's viewer findings, each with a test:
  - Diff outlines and ghosts keyed by unit (`roof:<storey>` for roof planes), so they follow the roof
    rule instead of their storey;
  - fly-to-change frames a roof's planes and chooses the Roof notch when the roof is not drawn;
  - the front and side views' height includes drawn roofs;
  - `?roof=1` with a `?storeys=` list shows a custom selection;
  - a plane a changed roof lost is marked removed and drawn as a ghost;
  - the framing counts only drawn roofs, so a hidden overhang does not widen it;
  - the pitch range uses a `degFrom` helper beside `degBetween`.

## 5. Elmstead attic roof

- [x] 5.1 In `models/elmstead/shared.ts`:
  - derive the front pitch, `atan(atticRidgeHeight / atticRidgeX)`, and the rear pitch,
    `atan(atticRidgeHeight / (coreW − atticRidgeX))`, in degrees;
  - record a provisional 200 mm `atticRoofThickness`, with a note that it awaits the owner's
    measurement.
- [x] 5.2 In `models/elmstead/attic/`, add `roof-attic` with front and rear planes:
  - eaves along x = 0 and x = `coreW`, as in the design, both at `eavesHeight` 0;
  - outlines spanning the gable walls' outer faces in y and sharing the ridge edge at
    `atticRidgeX`.

  Verify that `npm run check models/elmstead` passes, including the shared-edge check, and that
  `npm run all models/elmstead` passes.

- [x] 5.3 Add Elmstead integration assertions:
  - the IFC has an `IfcRoof` with two `IfcSlab` `ROOF` planes;
  - the round-trip includes their volumes;
  - the attic plan is unchanged;
  - hiding the attic storey hides the roof.

  Eye-check in the viewer (`npm run view`):
  - on the Roof notch, the roof's underside sits on the gable tops;
  - the ridge closes with no gap;
  - the parapet interaction at the front is acceptable;
  - the snapshots show the roof.

  Regenerate the snapshots that changed and review them.

## 6. Documentation

- [x] 6.1 Update `docs/modelling.md`:
  - add `roofs`, `Roof` and `RoofPlane` to the element table, and `roof` and `roofPlane` to the
    helpers table;
  - add a roofs section covering the underside datum, left-of-eaves uphill, thickness square to the
    slope, ridges from shared edges, and gable and flat examples;
  - remove roofs from the not-modelled list.

  Note the roof entities in `docs/ifc.md`, and the Roof notch wherever the viewer docs describe the
  storey selector. Verify that the documented examples type-check against the helpers.

## 7. Integration

- [x] 7.1 Finish with these checks, and confirm each one passes:
  - run `npm test`, `npm run typecheck` and `npm run format`;
  - regenerate `schema/building.schema.json` and any snapshot that changed, and review the diffs;
  - run `npx openspec validate --all` and `npx openspec validate elm-31-add-roofs --strict`.

## Workflow follow-up

- Open the draft pull request `ELM-31: Add roofs` from branch `elm-31-add-roofs` when asked, to
  reserve the number.
- ELM-32 (roof windows) builds on the plane frame from task 1.3.
- Archive this change after review and merge, syncing its deltas into `openspec/specs/`.
