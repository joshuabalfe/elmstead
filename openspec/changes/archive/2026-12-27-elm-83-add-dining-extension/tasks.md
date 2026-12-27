# Tasks

> Numbers in 1.x and 2.1–2.8 are the first iteration's. 2.9–2.11 record the as-built values:
> flush bare faces 12190 / −15 / 154, gate −3170, flat roof as a roof element (no roof slab),
> no covering, gutter x 12220 (its downpipe removed in 2.12), rooms' north edge 335 / 485,
> basement slab under the full new bare footprint, glazing centre 2698.

## 1. Massing: walls, slabs, rooms, patio and boundary trims

- [x] 1.1 Write `tests/elmstead-dining-extension.test.ts` (failing): import the revision and
      parent defaults; assert both new rear walls' east face = 12175 and both north walls run
      (9025,0) → (12175, plotBoundaryY(12175)); rooms `room-patio-room` "Patio Room" and
      `room-dining` "Dining Room" exist; `slab-dining-roof` top = first-floor sill − 100
      (= 3500) and its outline equals `slab-ground-dining`'s; `slab-basement-patio` min x =
      12175; `wall-garden-boundary` start = (12175,168) and `gate-garden`'s plan position
      (via `wallPoint`) is within 1 mm of the parent's (offsets are whole mm); `stair-patio-garden`, both step cheek walls,
      `wall-patio-steps-riser` and `door-back-basement` still present; exactly one basement
      wall with south face 4925 (`wall-extension-right-basement`); `checkModel` reports no
      issues (match its return shape to `tests/elmstead.test.ts`).
- [x] 1.2 Run `npx vitest run tests/elmstead-dining-extension.test.ts` — expect FAIL (revision
      module does not exist).
- [x] 1.3 Create `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts`:
      module consts for the four walls (`northBasement`, `northGround`, `rearBasement`,
      `rearGround`) per design.md Decisions (t350, h2400/h3350, justifications right/left,
      green covering `#7b8c4c`); `export default revise(parent, [...])` in order: update
      `slab-basement` outline (north edge along the taper, other corners read from parent);
      update `slab-basement-patio` to the trimmed quadrilateral; replace
      `wall-patio-retaining-end` and `wall-garden-boundary` with start moved to (12175,168);
      update `gate-garden` offset −3154; `addTo` basement walls + `room-patio-room`; `addTo`
      ground walls + `slab-ground-dining` (t150 top 0) + `slab-dining-roof` (t150 offset 3500) + `room-dining`. Room outlines per design.md. Read every existing value via lookups on
      `parent`, never from base modules.
- [x] 1.4 Verify: the vitest file passes; `npm run check models/elmstead/revisions/stairwell-extension/revisions/dining-extension`
      shows all constraints passing and prints the diff line; `npm run build` on the same
      path passes round-trip and IfcOpenShell checks.
- [x] 1.5 Commit: `ELM-83: Add the dining extension's massing as a nested revision`.

## 2. Glazing, patio doors and the bedroom door

- [x] 2.1 Append failing tests: `window-patio-room-garden` width 2800, sill 0, height 2100;
      `window-dining-garden` width 2800, sill 450, height 2200; both centred so each return
      (jamb to clear end y 500 / y 4925) is within 750–850; `window-bedroom`,
      `door-garden-right-basement`, `door-garden-left-basement`, `door-back-basement` deep-equal
      the parent's; `door-bedroom-dining` width 768.
- [x] 2.2 Run the vitest file — expect FAIL (missing ids).
- [x] 2.3 Implement in `index.ts`: `addComponents` with `window-type-patio-slider` and
      `window-type-dining-picture` (frame 60, glazing columns [1,1,1,1], rows [1], bar 40);
      `addTo` basement openings: `window("window-patio-room-garden", rearBasement,
centredOn(rearBasement, mm(2713), mm(2800)), slider, {width: mm(2800), height: mm(2100),
sillHeight: mm(0), externalSill: false})` — a window, not a door: the plan draws a default
      swing arc for door elements and sliding leaves have none (neighbour bifold precedent); `addTo` ground openings: `window("window-dining-garden", rearGround,
centredOn(rearGround, mm(2713), mm(2800)), picture, {width: mm(2800), height: mm(2200),
sillHeight: mm(450)})` and `door("door-bedroom-dining", wallOf(parent,"wall-rear"),
centredOn(..., mm(1500), mm(768)), internalDoor, {width: mm(768), height: mm(2100)},
{opensInto: "east", hingeAt: "south"})`.
- [x] 2.4 Verify: vitest passes; `npm run check` shows `patio-depth`, `patio-door-pair-width`,
      `bedroom-window-width` passing; `npm run build` passes.
- [x] 2.5 Commit: `ELM-83: Glaze the dining extension and door it from the bedroom`.
- [x] 2.6 Reroute drainage (user, 18 Dec 2026): `downpipe-rear` bottom = 3500; add
      `gutter-dining-rear` (x 12235, base 3445; the pipe stands on its line) and
      `downpipe-dining-rear` (12235, 250; top 3445, bottom −2550) on storey-ground; test pins
      all three; check, build and render pass.
- [x] 2.7 Remove the green covering from all four new walls (user, 18 Dec 2026): the infill
      reads as bare masonry; also sidesteps the pipeline's diagonal-wall covering limitation.
- [x] 2.8 Make the flat roof a roof element, not a slab (user, 18 Dec 2026): `roof-dining`,
      one pitch-0 plane on storey-ground, underside 3350, t150; the viewer then hides it
      until the Roof notch or a storey above is shown. Test pins top = sill − 100.
- [x] 2.9 Flush finished faces (user report, 18 Dec 2026): offset the new outside faces by
      `COVERING_THICKNESS` (15) so bare meets the neighbours' painted faces flush; rooms'
      south limit 4910; rear wall to 4925; boundary/patio on the plot line at 12190; gate
      offset −3165. Tests pin the flush faces; check, build, render and both pasted viewer
      states re-inspected.
- [x] 2.10 Fix the inverted north-wall justification (user report, 18 Dec 2026): "right" put
      the body 350 mm NORTH of the flush line, outside the plot — the lip at the end wall.
      Now "left" (body south, inside). Regression test pins `faceOffsets` = {left: 350,
      right: 0} and the footprint's min y = −15; verified red on "right", green on "left".
      Check, build, render and the pasted viewer state re-inspected flush.
- [x] 2.11 Independent review fixes (18 Dec 2026): basement slab reaches both new bare outer
      faces (no unsupported strip, no slab/patio sliver); rooms' north edge on the tapered
      wall's inner face (335 / 485, floored into the clear); gutter centred 30 out so its
      channel lip stands 20 mm under the roof edge; downpipe moved to (12220, 600), clear of
      the boundary/retaining wall bodies, discharging on the open patio. Tests pin all four
      plus rear-wall heights/thickness and the bedroom door's centre y 1500; probes confirm
      0 pipe/wall clashes and full slab coverage. Stale proposal/design/tasks numbers and
      two stale code comments corrected to as-built.
- [x] 2.12 Remove the corner downpipe (user, 18 Dec 2026, pasted viewer URL + hover id
      `downpipe-dining-rear`): no pipe on the rear face; the gutter stays, level, outlet a
      later decision. Test pins its absence and the gutter's attachment; check, build,
      render and the pasted view re-inspected.
- [x] 2.14 Insulated flat roof (user, 18 Dec 2026): thickness 150 → 400, top stays +3500,
      underside and ground walls 3350 → 3100 (dining clear 3.10 m); the ground floor slab
      keeps 150. The taller-glazing experiment (2700 high) was undone uncommitted first:
      its head 3150 would clash with the thicker roof's underside. Tests pin thickness,
      underside and wall heights; check, build, render inspected.
- [x] 2.15 A little taller dining glazing (user, 18 Dec 2026): height 2200 → 2450, sill stays
      450, head 2900 with a 200 mm ring beam under the 3100 underside. Test pins the head
      clearance; check, build, render and a rear-elevation close-up inspected.
- [x] 2.16 Sill 700 and a transom (owner, 22 Dec 2026): `window-dining-garden` sill 450 → 700,
      height 2450 → 2200 (head 2900 kept under the insulated roof); `window-type-dining-picture`
      glazing rows [1] → [1640, 400] — a horizontal bar 400 mm from the top, four 400 mm top
      panes; the basement slider keeps rows [1]. Tests pin sill/height and the built division
      via `windowDivision` (top panes 400, bar top 400 below the glass head, three verticals).
      10/10 tests, 38/38 constraints, diff 14 added / 6 changed / 0 removed; rear-elevation
      close-ups in ifc and drawing-wash plus an interior view inspected.
- [x] 2.17 The transom's leaded squares land in elm-85 (owner, 22 Dec 2026): the top section
      becomes 16 panes of exactly 300 × 300 through the new optional `rowColumns`, its first
      bar moving down to 640 mm below the glass head. The schema extension and the component
      edit live in `elm-85-per-row-glazing-columns` (stacked on elm-84) because the use needs
      the new schema; this change's rows [1640, 400] remain its own milestone.
- [x] 2.18 The basement patio set becomes sliding doors in elm-86 (owner, 23 Dec 2026):
      `door-patio-room-garden` with a 450 mm solid bottom panel and barred glass above, through
      the new optional `sliding` flag (no swing arc, sliding IFC operation). The flag and the
      conversion live in `elm-86-sliding-patio-doors` (stacked on elm-85) because the use needs
      the new field; this change's window-at-sill-0 stand-in remains its own milestone.
- [x] 2.19 The roof lantern lands in THIS revision (owner, 26 Dec 2026): elm-84 first built it
      as a nested `roof-lantern` revision, then merged its ops into `dining-extension/index.ts`
      and deleted the nested one; the pointer lives in `elm-84-add-roof-lantern` (stacked here).
      This change's own milestone remains the lantern-less dining extension.

## 3. Render, look, and verify the whole step

- [x] 3.1 `npm run all models/elmstead/revisions/stairwell-extension/revisions/dining-extension`
      (base and parent already built).
- [x] 3.2 Look per `inspect-the-rendered-output`: basement and ground plan PNGs (rooms,
      glazing, returns, door swing), 3d-se/sw/top (taper, massing, flat roof against the
      first-floor window), `.3d-diff-*`; confirm `out/elmstead@stairwell-extension@dining-extension.diff.json`
      (parent-relative) lists only this step's additions/changes.
- [x] 3.3 Give the user the viewer URLs (`?model=elmstead&revisions=stairwell-extension@dining-extension&view=se`
      and `&diff=1`), take headless screenshots per the skill recipe, ask for direction and
      iterate (edit → check → build → render → look) until they are happy.
      (27 Dec 2026: the owner reviewed the URLs and screenshots through many viewer iterations —
      glazing height, sill 700, the 400 mm roof, drainage, the dry-stone walls — and approved;
      #266 merged into main.)
- [x] 3.4 Full verification: `npm test`, `npm run typecheck`, `npm run format`; read the test
      summary for which groups ran; generated files regenerated by the builds above.
      (18 Dec 2026: `test:changed` ran every group — 101 files / 2074 tests green; typecheck
      clean after narrowing the test's opening lookups; prettier clean.)
- [x] 3.5 Commit any iteration fixes: `ELM-83: Tune the dining extension from the viewer`.
      (18 Dec 2026: 913c2fc, the justification fix. Push and PR pictures await the owner's
      go-ahead per AGENTS.md "push only when asked".)

## Workflow follow-up

- Draft PR opened when the number was taken (ELM-83), per AGENTS.md.
- After merge: archive with `openspec-archive-change`; record the revision and the owner's
  decisions in project memory.
