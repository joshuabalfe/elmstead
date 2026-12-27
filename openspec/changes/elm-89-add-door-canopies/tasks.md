# Tasks

## 1. Schema and element-kind table

- [x] 1.1 Add `CanopySchema` (strict object, `.meta({ id: "Canopy" })`) and the optional `canopies`
      array on `Storey` in `src/shared/schema/schema.ts`, per the Canopy shape requirement; export
      the inferred type. Verify: `npm run typecheck` passes once the table entries below exist.
- [x] 1.2 Add `canopies` to `STOREY_KINDS` (kind `canopy`, no children) and `canopy` to the `IdNode`
      union in `src/shared/schema/ids.ts`. Verify: `npm run typecheck` passes (the stage tables
      still fail until their groups land — fix each as reached).
- [x] 1.3 Regenerate `schema/building.schema.json` with `npm run schema` and commit it. Verify:
      `npm run schema` leaves no diff; schema tests cover a valid canopy, corbels, and the failure
      cases (zero projection, negative inset, fractional width, missing face).

## 2. Fixture and shared geometry

- [x] 2.1 Write `tests/fixtures/canopy.ts`: a small valid model carrying a canopy with corbels over
      a door on an outside face, one without corbels, and one on the other face of another wall, as
      `tests/fixtures/chimney.ts` is valid; the failing cases the checks need (internal face, past
      the wall's end, over an opening's head, a corbel over glass, board top at the wall top,
      corbels wider than the board, corbels projecting past the board) are mutations of it in
      `tests/checks.test.ts`, as the chimney cases are. Verify:
      `npm run check tests/fixtures/canopy.ts` passes, and the check tests report exactly the
      intended errors on the mutations.
- [x] 2.2 Write `src/shared/geometry/canopy.ts`: the board box (run × (projection + 20 mm embed) ×
      depth), the console side profile and its extrusion, the plan footprint, top and bottom
      (corbel underside), and the expected volume, all in the wall's frame. Verify:
      `tests/canopy.test.ts` (as `tests/railing.test.ts` is) checks each against hand-computed
      values, with and without corbels.

## 3. Checks

- [x] 3.1 Add the canopy rules to `src/backend/checks/` and the `CHECKS_BY_COLLECTION` entry: wall
      on its storey, fits the span, outside face, silhouette clears openings and recesses, board top
      below the wall's top edge over its run, corbels fit and do not project past the board. Verify:
      check tests against the fixture's failing cases each report an ERROR against the canopy, and
      the good cases report none.

## 4. Authoring helper

- [x] 4.1 Add `canopy(id, wall, compassFace, offsetAlongWall, { … })` to
      `src/backend/model/helpers.ts`, working out left/right as `recess()` does and omitting `name`
      and `corbels` when not given. Verify: helper tests assert the returned object, the compass
      faces and the omissions.

## 5. IFC writer, colour and round-trip

- [x] 5.1 Add `STYLES.canopy` (`[0.16, 0.25, 0.19]`) in `src/shared/ifc/styles.ts`, appended last.
      Verify: a test asserts it is at least 0.02 away in RGB distance from every other entry.
- [x] 5.2 Write the canopy in `src/backend/ifc/writer.ts` (`STOREY_WRITES` entry): one
      `IfcCovering` ROOFING, contained in its storey, `IfcRelCoversBldgElements` to its wall, Tag
      and Name its id/name, board and console solids in the canopy colour, 20 mm embed. Verify:
      writer tests assert the entity, type, Tag, GlobalId, containment, relation and solid count
      on the fixture; IfcOpenShell validation passes.
- [x] 5.3 Add the canopy to `IFC_TREATMENT` and `EXPECTED_VOLUMES` in
      `src/backend/ifc/roundtrip.ts` using the shared geometry. Verify: round-trip tests pass on
      the fixture, and a writer perturbed 50 mm in projection or depth is reported.

## 6. Plan

- [x] 6.1 Draw canopies in `src/shared/render/plan.ts` after drainage and before furnishings: one
      group `class="canopy"` `data-id`, footprint with `atCutAttrs`, id label with `--ids`; add the
      `PLAN_COLLECTIONS` entry and the `canopies` makeView flag (plan sheet sets it, overlay does
      not). Add `C.canopy` (`#3d6b4a`) in `src/shared/render/style.ts`. Verify: plan tests assert
      the group, the dashed outline above the cut, the extent with the flag and unchanged overlay
      extent; a test asserts the colour is clear of wall, room, paper, structure, drainage,
      railing and chimney; SVG snapshot updated with `npx vitest run -u` after reviewing the diff.

## 7. Viewer

- [x] 7.1 Recognise the canopy colour in `src/frontend/scene/style-of.ts`; add the
      `STOREY_EXTENTS` entry (footprint/top/bottom) and `ROOF_PARTS: none` with its reason; no
      plan-style recolour and no overlay drawing. Verify: `tests/viewer-presentation.test.ts`
      covers recognition, plan style leaving it alone, storey hiding, framing with corbels, and
      roof selection not touching it.

## 8. Pipeline coverage

- [x] 8.1 Add a canopy to `tests/fixtures/every-kind.ts` and its `PLAN_DRAWS` row. Verify:
      `tests/every-kind.test.ts` passes (IFC geometry, expected volume, plan).
- [x] 8.2 Cover the canopy in `tests/ids.test.ts`, `tests/revise.test.ts` and `tests/diff.test.ts`
      (walked once, no corbel nodes; a revision adds, changes and removes it; Diff statuses).
      Verify: those tests pass.

## 9. Elmstead

- [x] 9.1 Add the canopy over the front door to `models/elmstead/ground/` with the design's
      provisional photo-estimated dimensions, marked provisional in a comment; no constraints.
      Verify: `npm run all models/elmstead` builds and renders, checks and constraints pass, and
      models without canopies are byte-identical (the fixture-less cottage build is unchanged).

## 10. Look at the three views

- [x] 10.1 With the `inspect-the-rendered-output` skill, look at Elmstead's plan PNG, the 3D PNGs,
      the ground storey alone (`storeys=`), plan style and `style=ifc`, and a `camera=` close-up of
      the door head: corbels flank the fanlight, no z-fighting, colour reads as painted trim.
      Verify: the pictures show the hood in all three views and the close-up is clean.
- [x] 10.2 Write a scratch revision of the example cottage that adds a canopy, look at its Diff
      picture (added colour, changes panel), then delete it without committing. Verify: the Diff
      picture shows the canopy as added; `git status` is clean of it afterwards.

## 11. Docs

- [x] 11.1 Update `docs/modelling.md` (canopy authoring), `docs/ifc.md` (IfcCovering ROOFING,
      colour, relation) and `docs/rendering.md` (dashed footprint, colour, comparison exemption);
      note the canopy in `docs/ifc-coverage.md` if it lists covered entities. Verify: the docs
      match the built behaviour and `npm run format` is clean.

## 12. Verification

- [ ] 12.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; read the test:changed summary for skipped groups. Verify: all
      pass.
- [ ] 12.2 Run the full `npm test`. Verify: every group passes.

## Workflow follow-up

- Attach the plan PNG, a 3D view and the door-head close-up (before/after) to the PR description
  via the `pr-evidence` orphan branch, per AGENTS.md.
- After merge: `openspec-sync-specs` and `openspec-archive-change` for elm-89-add-door-canopies.
