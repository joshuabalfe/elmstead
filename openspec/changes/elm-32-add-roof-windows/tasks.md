# Tasks

## 1. Narrow wall-hosted code

- [x] 1.1 Add `WallOpening`, `isWallOpening` and `isRoofWindow` to `src/shared/schema/schema.ts`
      (with `RoofWindow` stubbed until 2.1). Route every `wallId` reader through `isWallOpening`:
  - `checks/model.ts`;
  - `ifc/writer.ts` and `ifc/roundtrip.ts`;
  - `render/plan.ts`;
  - `diff/index.ts`;
  - `constraints/resolve.ts`;
  - `frontend/scene/labels.ts`.

  Verify that `npm run typecheck` and `npm run test:fast` pass, with no output change.

## 2. Schema and geometry

- [x] 2.1 Add `RoofWindowSchema` to the `OpeningSchema` union and export `RoofWindow`. Add schema
      tests for:
  - a valid roof window;
  - one carrying a `wallId` or `sillHeight`;
  - a negative offset;
  - a zero `width`;
  - the `skylight` kind still failing.

  Run `npm run schema` and confirm that every existing model validates.

- [x] 2.2 In `kinds.ts`, give roof windows the node kind `roof window`, and add it to the `IdNode`
      union in `ids.ts`. Extend the ids tests so that a roof window is walked as an opening with
      that kind. Verify typecheck.
- [x] 2.3 Add `roofWindowRect`, `framePoint` and `roofWindowFootprint` to
      `src/shared/geometry/roof.ts`. Add tests in `tests/roof.test.ts` for:
  - the spec's 45° example (bottom edge underside ≈ 3207 mm, footprint ≈ 707 mm deep);
  - a flat rooflight;
  - a frame point on a plane whose eaves run along −y.
- [x] 2.4 Add the `roofWindow()` helper to `src/backend/model/helpers.ts` and export it. Add tests
      for both helper scenarios in `tests/helpers.test.ts`.

## 3. Checks

- [x] 3.1 Roof windows name a window component, and the glass-room check applies up the slope. Add
      the two new scenarios to `tests/checks.test.ts`.
- [x] 3.2 Add the host-plane check, with tests for a plane on another storey and for naming the
      roof's own id.
- [x] 3.3 Add the fit check: a rectangle in the polygon at the underside and at the top surface.
      Add tests for:
  - past the ridge;
  - leaving only at the top surface (45°, 200 mm, 20 mm from the downhill edge → 180 mm);
  - well inside;
  - inside the attic rear plane's notch and across it.
- [x] 3.4 Add the overlap check on one plane, with tests for touching windows and overlapping
      windows (ERROR against both).

## 4. IFC and round-trip

- [ ] 4.1 Make `roofPlane()` and `roof()` return the plane entities and placements. Add
      `roofOpening()` (the cut on its own) and write roof windows after the storey's roofs: a
      `SKYLIGHT` `IfcWindow`, placed flush with the top surface, with fills, voids, containment and
      component instances. Add tests in `tests/ifc.test.ts` for:
  - the opening voids the plane's slab;
  - the opening is extruded along the frame normal;
  - the `IfcWindow` is `SKYLIGHT` with its overall sizes;
  - the frame's outer face is at local z = t;
  - the GlobalIds are stable.
- [ ] 4.2 Write the `IfcWindowType` as `SKYLIGHT` when only roof windows use it. Add tests for the
      roof-only and shared-with-a-wall-window cases.
- [ ] 4.3 In the round-trip, subtract `w·h·t` from each plane that has a roof window, and expect a
      window's volume for each roof window. Add tests for the 0.153 m³ cut and for an uncut plane
      reporting an ERROR. Add a roof window to `roofedCottage` (`tests/support/roof.ts`) and check
      that it builds and passes IfcOpenShell validation.

## 5. Plans, diff and constraints

- [ ] 5.1 Add a plan test: a storey's SVG is byte-identical with and without a roof window, with and
      without `--ids`.
- [ ] 5.2 In the diff, a roof window is changed when the roof holding its plane changes. Add tests
      in `tests/diff.test.ts` for a pitch change and for a change to an unrelated roof.
- [ ] 5.3 Add a constraints test: a point naming a roof window fails with an error that names it.

## 6. Viewer

- [ ] 6.1 Add `roofPartIds` to `src/frontend/lib/storeys.ts`, and use it in `unitIndex`,
      `storey-motion.ts`'s `itemsOf` and `flyToChange`. Add unit tests in `tests/storeys.test.ts`.
- [ ] 6.2 Add viewer tests in `tests/viewer-roof.test.ts`:
  - the roof window is hidden on the top storey's notch and shown on the Roof notch, in its glazing
    colour;
  - an added roof window is coloured in Diff;
  - flying to it chooses the Roof notch.

  Verify that the plan-versus-3D tests are unchanged.

## 7. Docs and full verification

- [ ] 7.1 Update the docs:
  - `docs/modelling.md`: roof windows, measuring on the slope, the helper, and dormers still to come;
  - `docs/ifc.md`: the cut, the `SKYLIGHT` window and the type;
  - `docs/rendering.md`: not on plans, and shown with the roof;
  - `docs/ifc-coverage.md`.
- [ ] 7.2 Run `npm test`, `npm run typecheck` and `npm run format`. Build the roofed fixture and
      look at it on the Roof notch, in `?style=ifc`, plan style and Diff
      (`inspect-the-rendered-output`).

## 8. First use: Williamson Street

These tasks need the Williamson Street model on `main`. It is on the unmerged branch
`agents/williamson-street-model-d9fb1a10`, which needs its own PR first.

- [ ] 8.1 Rebase onto `main` with the Williamson Street model. Add a roof over its first storey from
      the listing, with its pitch, thickness and ridge marked as estimates in the module's comment.
      Verify with `npm run all models/williamson-street.ts`.
- [ ] 8.2 Add the bathroom roof window, sized and placed from the listing photos and marked as
      estimates, with a window component for it. Remove "the bathroom skylight" from the model's
      out-of-scope note. Verify with `npm run all` and a look on the Roof notch.

## Workflow follow-up

- Archive ELM-30 before archiving this change, then update this change's _Fixed set of element
  types_ delta to ELM-30's archived wording (furnishings) plus roof windows, and confirm it with a
  trial archive and `npx openspec validate --all --strict`.
- Dormers (ELM-33) reuse `roofOpening()` with no filling.
