# Tasks

## 1. Schema and element-kind table

- [ ] 1.1 Add `SurroundSchema` (strict object, `.meta({ id: "Surround" })`) and the optional
      `surrounds` array on `Storey` in `src/shared/schema/schema.ts`, per the Surround shape
      requirement; export the inferred type. Verify: `npm run typecheck` passes once the table
      entries below exist.
- [ ] 1.2 Add `surrounds` to `STOREY_KINDS` (kind `surround`, no children) and `surround` to the
      `IdNode` union in `src/shared/schema/ids.ts`. Verify: `npm run typecheck` passes (the stage
      tables still fail until their groups land — fix each as reached).
- [ ] 1.3 Regenerate `schema/building.schema.json` with `npm run schema` and commit it. Verify:
      `npm run schema` leaves no diff; schema tests cover a valid surround, the U and ring cases,
      and the failure cases (zero proud, zero band width, fractional band width, missing face).

## 2. Fixture and shared geometry

- [ ] 2.1 Write `tests/fixtures/surround.ts`: a small valid model carrying a door surround (U, at
      the floor) framing a door on an outside face, a window surround (ring, positive sill) on
      another wall, and one on the other schema face; the failing cases the checks need (internal
      face, inner rectangle past the wall's end, a band over an opening) are mutations of it in
      `tests/checks.test.ts`, as the canopy cases are. Verify:
      `npm run check tests/fixtures/surround.ts` passes, and the check tests report exactly the
      intended errors on the mutations.
- [ ] 2.2 Write `src/shared/geometry/surround.ts`: the non-overlapping jamb, head and bottom boxes
      in the wall's frame (20 mm embed), the outer-rectangle footprint, top and bottom, and the
      expected volume, U when `sillHeight` is 0 and ring otherwise. Verify:
      `tests/surround.test.ts` checks each against hand-computed values, U and ring.

## 3. Checks

- [ ] 3.1 Add the surround rules to `src/backend/checks/` and the `CHECKS_BY_COLLECTION` entry: wall
      on its storey, inner rectangle fits the span (band may die into neighbours), outside face,
      strips clear openings and recesses with touching allowed. Verify: check tests against the
      fixture's failing cases each report an ERROR against the surround, and the good cases report
      none.

## 4. Authoring helper

- [ ] 4.1 Add `surround(id, wall, compassFace, offsetAlongWall, { … })` to
      `src/backend/model/helpers.ts`, working out left/right as `recess()` does, defaulting
      `sillHeight` to 0 and omitting `name` when not given. Verify: helper tests assert the returned
      object, the compass faces, the default and the omissions.

## 5. IFC writer, colour and round-trip

- [ ] 5.1 Add `STYLES.surround` (`[0.22, 0.32, 0.24]`) in `src/shared/ifc/styles.ts`, appended last.
      Verify: a test asserts it is at least 0.02 away in linear RGB from every other entry.
- [ ] 5.2 Write the surround in `src/backend/ifc/writer.ts` (`STOREY_WRITES` entry): one
      `IfcCovering` MOLDING, contained in its storey, `IfcRelCoversBldgElements` to its wall, Tag and
      Name its id/name, the band's boxes in the surround colour, 20 mm embed. Verify: writer tests
      assert the entity, type, Tag, GlobalId, containment, relation and solid count (3 for a U, 4
      for a ring) on the fixture; IfcOpenShell validation passes.
- [ ] 5.3 Add the surround to `IFC_TREATMENT` and `EXPECTED_VOLUMES` in
      `src/backend/ifc/roundtrip.ts` using the shared geometry. Verify: round-trip tests pass on the
      fixture, and a writer perturbed in proud or band width is reported.

## 6. Plan

- [ ] 6.1 Draw surrounds in `src/shared/render/plan.ts` after the walls and openings and before
      structure: one group `class="surround"` `data-id`, each strip with `atCutAttrs`, id label with
      `--ids`; add the `PLAN_COLLECTIONS` entry and the `surrounds` makeView flag (plan sheet sets
      it, overlay does not). Add `C.surround` (`#4a7a58`) in `src/shared/render/style.ts`. Verify:
      plan tests assert the group, solid jambs and dashed head at the cut, the extent with the flag
      and unchanged overlay extent; a test asserts the colour is clear of wall, room, paper,
      structure, drainage, railing, chimney and canopy; SVG snapshot updated with
      `npx vitest run -u` after reviewing the diff.

## 7. Viewer

- [ ] 7.1 Recognise the surround colour in `src/frontend/scene/style-of.ts` (table-driven); add the
      `STOREY_EXTENTS` entry (footprint/top/bottom) and `ROOF_PARTS: none` with its reason; no
      plan-style recolour and no overlay drawing. Verify: `tests/viewer-presentation.test.ts`
      covers recognition, plan style leaving it alone, storey hiding, framing, and roof selection
      not touching it; camera queries use the viewer's y-up convention.

## 8. Pipeline coverage

- [ ] 8.1 Add a surround to `tests/fixtures/every-kind.ts` and its `PLAN_DRAWS` row. Verify:
      `tests/every-kind.test.ts` passes (IFC geometry, expected volume, plan).
- [ ] 8.2 Cover the surround in `tests/ids.test.ts`, `tests/revise.test.ts` and `tests/diff.test.ts`
      (walked once, no strip nodes; a revision adds, changes and removes it; Diff statuses), and in
      `tests/extent.test.ts` pins and snapshot (the footprint-alone test excludes surrounds with a
      stated reason: their footprint needs the host wall). Verify: those tests pass.

## 9. Elmstead

- [ ] 9.1 Add the surround around the front door and fanlight to `models/elmstead/ground/` with the
      design's provisional dimensions (inner 150/1000/0/2600, proud 20, band 200), marked
      provisional in a comment with the owner's photo as source; no constraints. Verify:
      `npm run all models/elmstead` builds and renders, checks and constraints pass, and models
      without surrounds are byte-identical.

## 10. Look at the three views

- [ ] 10.1 With the `inspect-the-rendered-output` skill, look at Elmstead's ground plan PNG, the 3D
      PNGs, the ground storey alone (`storeys=`), plan style and `style=ifc`, and a `camera=`
      close-up of the door: the band frames door and fanlight, its left jamb dies into the party
      wall, no z-fighting, colour reads as painted trim distinct from the hood above. Verify: the
      pictures show the band in all three views and the close-up is clean.
- [ ] 10.2 Write a scratch revision of the example cottage that adds a surround, look at its Diff
      picture (added colour, changes panel), then delete it without committing. Verify: the Diff
      picture shows the surround as added; `git status` is clean of it afterwards.

## 11. Docs

- [ ] 11.1 Update `docs/modelling.md` (surround authoring), `docs/ifc.md` (IfcCovering MOLDING,
      colour, relation) and `docs/rendering.md` (strips at the cut, colour, comparison exemption);
      note the surround in `docs/ifc-coverage.md`. Verify: the docs match the built behaviour and
      `npm run format` is clean.

## 12. Verification

- [ ] 12.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; read the test:changed summary for skipped groups. Verify: all
      pass.
- [ ] 12.2 Run the full `npm test` in the foreground and read its summary. Verify: every group
      passes.

## Workflow follow-up

- Attach the plan PNG, a 3D view and the door close-up to the PR description via the `pr-evidence`
  orphan branch, per AGENTS.md.
- Retarget the PR to `main` once ELM-89 merges; after merge: `openspec-sync-specs` and
  `openspec-archive-change` for elm-91-add-door-surrounds.
