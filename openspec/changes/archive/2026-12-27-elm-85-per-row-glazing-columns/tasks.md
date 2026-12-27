# Tasks

## 1. The schema and the division

- [x] 1.1 Delta spec written (`specs/building-schema/spec.md`); `npx openspec validate
elm-85-per-row-glazing-columns` passes. Shape approved by the owner before code.
- [x] 1.2 Failing unit tests: `windowDivision` with `rowColumns` (per-row pane counts and
      sizes, verticals spanning their own row, boundary bars segmented by the lower row,
      pieces tiling the inner rect); the same window with equal-column `rowColumns` divides
      rect-for-rect as without the field; schema rejects a `rowColumns` length mismatch and
      an empty entry; `glassIssues` counts the widest row across.
- [x] 1.3 Implement: `GlazingSchema.rowColumns` (+ refine), `windowDivision` per-row path
      with the legacy path untouched, `glassIssues` widest-row count; `npm run schema`.
- [x] 1.4 The dining picture window: rows [1400, 300, 300], `rowColumns` [[1,1,1,1], 8×1,
      8×1]; update `tests/elmstead-dining-extension.test.ts` pins (16 top panes exactly
      300 × 300, first bar top at glass head − 640, second at − 300, bottom four panes
      640 × 1400, slider and lantern glazing untouched).
- [x] 1.5 Review fixes (wf_807d61dc-d46, 22 Dec 2026): the glass-across check counts the
      rows' own columns when `rowColumns` is present (narrower rows no longer false-positive;
      unit case added), `windowPartitioning` labels per-row splits truthfully ("4/8/8 panes
      per row"; unit case added), and deltas added for `model-checks` and `ifc-export`.

## 2. Verify, look, commit

- [x] 2.1 `npx vitest run` on the new unit file and the dining file; `npm run check` on both
      revision paths (38/38, diffs 14/6/0 and 4/1/0); `npm run all` on both (round-trip and
      IfcOpenShell volume checks).
- [x] 2.2 Look per `inspect-the-rendered-output`: ground plan (16 transom panes), rear
      elevation close-ups in ifc and drawing-wash, interior view; the lantern views
      unchanged.
- [x] 2.3 `npm run test:changed`, `npm run typecheck`, `npm run format`; read the summary.
      (22 Dec 2026: 2214 tests passed across every group the diff can affect; typecheck 0
      errors; prettier clean.)
- [x] 2.4 Commit on `elm-85-per-row-glazing-columns`; note in elm-83's tasks that the
      transom squares land here. Draft PR held with the stack until the owner says push.
      (22 Dec 2026: efd701f the schema and the transom, 74837cb the review fixes, e1bc853
      prettier; elm-83's task 2.17 carries the pointer.)
- [x] 2.5 Independent multi-reviewer review (ultracode) of the pipeline change and the
      dining use; fix confirmed findings. (22 Dec 2026: wf_807d61dc-d46, 3 reviewers +
      4 verifiers, 4 findings all confirmed and fixed — the check's false positive, the IFC
      partitioning label, elm-84's tautological span pins and its stale transom prose.)
- [x] 2.6 After merge: `openspec-sync-specs` then `openspec-archive-change`; record the
      owner's decisions in project memory.
      (27 Dec 2026: synced the per-row `rowColumns` deltas into building-schema, ifc-export and
      model-checks; archived to `archive/2026-12-27-elm-85-per-row-glazing-columns`. The owner's
      glazing decisions — 300 mm leaded squares, per-row columns, the transom bar — are recorded
      in project memory with the merged dining stack.)

> Note (26 Dec 2026): elm-84 merged the lantern into the dining revision (owner), so the "both
> revision paths" and diffs 14/6/0 + 4/1/0 above are the two-path state at writing time. Now one
> path, `elmstead@stairwell-extension@dining-extension`, diff 18/6/0; viewer queries drop
> `@roof-lantern`.
