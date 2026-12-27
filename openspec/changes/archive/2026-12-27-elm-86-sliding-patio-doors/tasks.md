# Tasks

## 1. The sliding flag, the symbol and the operation

- [x] 1.1 Delta specs written (`building-schema`, `plan-rendering`, `ifc-export`);
      `npx openspec validate elm-86-sliding-patio-doors` passes. Approach agreed by the owner
      (sliding leaves with the panel, 23 Dec 2026).
- [x] 1.2 Failing unit tests: schema accepts `sliding: true` and rejects it with `swing` or
      `doorway`; the plan draws n leaf lines in tracks and no arc for a sliding door, and a
      swinging door's symbol is unchanged; the IFC writes `DOUBLE_DOOR_SLIDING` (a set of leaves) or `SLIDING_TO_LEFT` (one) on a
      sliding door and on a wholly sliding component's type, and a swinging door's operation is unchanged.
- [x] 1.3 Implement: `DoorSchema.sliding` (+ refine), `drawDoor`'s sliding branch, the writer's
      door and door-type operation; `npm run schema`.
- [x] 1.4 The patio set: `door-patio-room-garden`, sliding, 2800 × 2100 at sill 0, component
      `door-type-patio-slider` (frame 60, glazing columns [1,1,1,1], rows [1,1], bar 40,
      solidHeight 450); update `tests/elmstead-dining-extension.test.ts` pins (door kind,
      sliding, the 450 panel and the built leaf division; the picture window and lantern
      untouched).
- [x] 1.5 Real leaves (owner, 24 Dec 2026: the one-leaf-with-bars build read as a monolith; four
      distinct columns, no horizontal cross bar). Failing tests: `doorDivision` with
      `sliding: true` gives each column its own stiles, head rail, 450 panel and glass (four
      470 × 1490 panes at x 160 + 670i, 200 mm of double stile between neighbours, pieces tile
      2680 × 2040); rows still work within a leaf; a non-sliding door's glazed leaf is unchanged;
      a leaf too small for its stiles leaves the door plain and `checkComponents` errors on the
      narrowest leaf. Dining pins updated to rows [1] and the four-leaf division.
- [x] 1.6 Implement: `doorDivision`'s `slidingLeaves` (spans with no bars between leaves, each a
      single-column `glazedLeaf`, all-or-nothing plain fallback), `glazedDoorIssues`' narrowest
      leaf, the writer's doc comment; the patio component's rows [1,1] → [1]. New `model-checks`
      delta and the `ifc-export` per-leaf scenario; `npx openspec validate` passes.

## 2. Verify, look, commit

- [x] 2.1 `npx vitest run` on the new unit file and the dining file; `npm run check` on both
      revision paths (38/38); `npm run all` on both (round-trip and IfcOpenShell volume checks).
      (24 Dec 2026, both builds: 51/51 on sliding + dining + door files; 38/38 constraints; diffs
      14/6/0 and 4/1/0 unchanged; every element meshes, opening cuts verified by volume — the
      per-leaf pieces tile; IfcOpenShell 0 errors, 0 warnings.)
- [x] 2.2 Look per `inspect-the-rendered-output`: basement plan (four leaf lines, no arc),
      basement elevation close-ups in ifc and drawing-wash (450 panel, glass above), interior;
      the ground plan and lantern views unchanged. (24 Dec 2026: the elevation now reads as four
      distinct leaves with double stiles at the meetings and one pane each, no cross bar; an
      interior view at panel height shows the 450 band under every pane; the basement plan's
      sliding symbol is unchanged; the lantern revision's diff and builds are unchanged.)
- [x] 2.3 `npm run test:changed`, `npm run typecheck`, `npm run format`; read the summary.
      (24 Dec 2026: 115 files / 2223 tests passed — every group the diff can affect; typecheck
      0 errors; prettier clean.)
- [x] 2.4 Commit on `elm-86-sliding-patio-doors`; note in elm-83's tasks that the patio doors
      land here. Draft PR held with the stack until the owner says push. (24 Dec 2026: the
      sliding commit 829434c and the review fix 11c96b8; elm-83's task 2.18 carries the pointer;
      the real-leaves iteration commits on top.)
- [x] 2.5 Independent multi-reviewer review (ultracode) of the pipeline change and the patio
      use; fix confirmed findings. (24 Dec 2026: wf_857971e8-89a, 3 reviewers + 3 verifiers,
      3 findings all confirmed and fixed — the leaf end ticks now clamp to the track's margin
      on thin walls (unit case), and the stale bare-`SLIDING` wording is gone from the two new
      ifc-export scenarios, tasks, design, the schema comment, the writer comment and the test
      header; IFC4 has no bare SLIDING.)
- [x] 2.6 After merge: `openspec-sync-specs` then `openspec-archive-change`; record the
      owner's decisions in project memory.
      (27 Dec 2026: synced the sliding-door deltas into building-schema, ifc-export, ifc-viewer,
      model-checks and plan-rendering — cumulative over elm-85's rowColumns; archived to
      `archive/2026-12-27-elm-86-sliding-patio-doors`. The owner's patio decisions — sliding PVC
      leaves, 50 mm railWidth, per-row columns, the 450 mm bottom panel — are recorded in project
      memory with the merged dining stack.)
- [x] 2.7 Independent multi-reviewer review (ultracode) of the real-leaves iteration (1.5–1.6);
      fix confirmed findings. (24 Dec 2026: wf_d2bcb526-7c9, 3 reviewers + 4 verifiers, 2 findings
      both confirmed and fixed — the narrowest-leaf ERROR now rounds its width to whole mm, and
      the check measures the division's own snapped `slidingLeafSpans` so the two agree at the
      no-glass boundary with fractional ratios; unit pins for both. One wording claim refuted:
      the Checks decision bullet is a dated log entry, now pointing at the Real leaves bullet.)

## 3. The leaf's own 2 × 2 grid (owner, 26 Dec 2026)

- [x] 3.1 Failing tests: a sliding leaf with `rowColumns` `[[1,1],[1,1]]` and rows [1,1] gives four
      215 × 725 panes (16 across the set), one full-height vertical and two horizontals per leaf,
      pieces tiling 2680 × 2040; rows without rowColumns unchanged; a non-sliding door takes
      rowColumns per row like a window (plate pane below, two above, band one segment); the
      schema refine rejects a door rowColumns/rows length mismatch; the check counts the leaf's
      widest-row bars across. Dining pins updated to the 2 × 2 design.
- [x] 3.2 Implement: `DoorGlazingSchema.rowColumns` (+ refine, mirroring the window field — the
      owner's chosen shape), `glazedLeaf`'s per-row path (the window's rule, legacy order kept),
      `glazedDoorIssues`' widest-row across count, the patio component rows [1,1] + rowColumns
      `[[1,1],[1,1]]`; `npm run schema`. Deltas: building-schema (restating elm-85's window text so
      the stacked sync keeps it), model-checks, ifc-export.
- [x] 3.3 Verify and look: `npm run all` on both revisions (38/38, volumes, IfcOpenShell);
      elevation close-ups in ifc and drawing-wash plus an interior view show the cross in every
      leaf; `npm run test:changed`, `npm run typecheck`, `npm run format`. (26 Dec 2026: both
      builds clean, diffs 14/6/0 and 4/1/0 unchanged, volumes verify the 2 × 2 pieces tile,
      IfcOpenShell 0 errors; the wash elevation, an ifc close-up and an interior view each show
      four leaves with a bar each way over the 450 panel; 2228 tests passed, typecheck 0,
      prettier clean.)
- [x] 3.4 Commit on `elm-86-sliding-patio-doors`. Draft PR held with the stack until the owner
      says push. (26 Dec 2026: the grid commit lands on top of 165b13a.)
- [x] 3.5 Independent multi-reviewer review (ultracode) of the grid iteration; fix confirmed
      findings. (26 Dec 2026: wf_9de7555a-5a4, 3 reviewers + 3 verifiers, 3 findings all
      confirmed and fixed. (a) The committed prose broke the CI format gate: Prettier's list
      continuation indent runs away pass after pass when a task item's first line carries a bare
      `[[1,1],[1,1]]` literal (probed: backticked is stable, bare is not) — the literals are now
      backticked in tasks and proposal, 3.3's "prettier clean" claim held only after this fix,
      and `npm run format:check` is green repo-wide. (b) design.md's Goals still described the
      superseded one-pane-per-leaf state; now the 2 × 2 grid in white PVC. (c) No door test
      exercised the per-row band widening with a multi-column lower row (dropping the +b passed
      everything); a pin now asserts the 1260/1220 segments and the tiling for rowColumns
      `[[1,1],[1]]`.)
- [x] 3.6 PVC material (owner, 26 Dec 2026): `material: "pvc"` on `door-type-patio-slider` so the
      set renders white, not wood brown. Pins: the component's material; a sliding door's IFC
      carries `doorPvc` with it and not without. Both revisions rebuilt (38/38, volumes,
      IfcOpenShell 0 errors, diffs unchanged); ifc and wash elevations show white framing with
      the 2 × 2 grid intact; checks run and committed.

## 4. The 50 mm framework (owner, 26 Dec 2026)

- [x] 4.1 Failing tests: `railWidth` 50 on the patio design gives 265 × 750 panes (16), 50 mm
      stiles and head rail, 100 mm meeting verticals, pieces tiling 2680 × 2040; a design without
      `solidHeight` takes the rail width as its bottom rail; the schema accepts a positive
      `railWidth` and rejects 0; the glass check's stiles clause follows `railWidth` (a 600 mm
      sliding door with the patio design errors on its 120 mm leaves). Dining pins updated.
- [x] 4.2 Implement: `DoorGlazingSchema.railWidth` (optional positive mm, the owner's chosen
      whole-leaf shape over sides-only `stileWidth`), `glazedLeaf`'s `r = railWidth ?? RAIL_WIDTH`
      (stiles, head rail, default bottom rail), `glazedDoorIssues`' across/up and messages, the
      patio component `railWidth` 50; `npm run schema`. Deltas: building-schema, model-checks,
      ifc-export. `fourPanels` and every door without the field untouched.
- [x] 4.3 Verify and look: `npm run all` on both revisions; elevation close-ups show the slim
      white framework; `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `format:check`. (26 Dec 2026: both builds clean, 38/38, diffs 14/6/0 and 4/1/0 unchanged,
      volumes verify the slimmer pieces tile, IfcOpenShell 0 errors; an ifc elevation and a
      close-up show 50 mm white stiles and head rail, 100 mm meeting verticals, 265 × 750 panes;
      2231 tests passed, typecheck 0, prettier and the repo format gate clean.)
- [x] 4.4 Commit on `elm-86-sliding-patio-doors`. Draft PR held with the stack until the owner
      says push. (26 Dec 2026: the framework commit lands on top of 7b3eb98.)
- [x] 4.5 Independent multi-reviewer review (ultracode) of the framework iteration; fix
      confirmed findings. (26 Dec 2026: wf_690ff8f5-8f2, 3 reviewers + 9 verifiers, 9 confirmations
      = 5 unique findings, all fixed. (a) The delta's "Door glazing without a solid height"
      scenario promised the 100 mm bottom rail for ANY omission, contradicting the new default;
      its WHEN now omits `railWidth` too. (b) The patio comment's pane size is 265 × 750.
      (c, d) The schema's block and `solidHeight` docs follow `railWidth`. (e) docs/modelling.md,
      docs/ifc.md and docs/rendering.md had never mentioned sliding doors, the per-leaf division,
      door `rowColumns` or `railWidth` and still described a fixed 100 mm framework; all three
      now document them.)

> Note (26 Dec 2026): elm-84 merged the lantern into the dining revision (owner), so the "both
> revision paths" and diffs 14/6/0 + 4/1/0 above are the two-path state at writing time. Now one
> path, `elmstead@stairwell-extension@dining-extension`, diff 18/6/0; viewer queries drop
> `@roof-lantern`.
