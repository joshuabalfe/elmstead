# Tasks

## 1. The lantern revision

- [x] 1.1 Write `tests/elmstead-roof-lantern.test.ts` (failing): import the revision and
      its parent (dining-extension); assert `slab-lantern-kerb` outline = the lantern
      rectangle (x 9858–11358, y 998–3998), thickness 300, top 3800 and bottom = the
      parent flat roof's top (eavesHeight + thickness); the footprint centred on the roof
      with margins ≥ 800 in x and ≥ 900 in y (north margin against the tapered edge at
      midX); `roof-lantern` has two planes, equal pitch = pitchFrom(273, 750), eavesHeight
      3800, thickness 60, ridge 4073; one roof window per plane filling the slope save a
      50 mm border: width 2900, height 690, alongEaves 50, upSlope 50, upSlope + height ≤
      the slope's length; the `window-type-lantern` component exists with frame 60 and
      glazing bars (columns [1,1,1,1], rows [1], bar 40); `roof-dining`,
      `downpipe-rear` and `gutter-dining-rear` deep-equal the parent's; `checkModel(rev)`
      reports no issues.
- [x] 1.2 Run `npx vitest run tests/elmstead-roof-lantern.test.ts` — expect FAIL (revision
      module does not exist).
- [x] 1.3 Create
      `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.ts`:
      read the flat roof's outline and top off the parent via lookups; derive midX,
      centreY, the rectangle, kerb top and ridge per design.md; `export default
revise(parent, [addComponents({windows: [lantern]}), addTo("storey-ground", {slabs: [kerb],
roofs: [roof-lantern], openings: [west, east roof windows]})])`. The lantern component is
      defined here (`windowComponent`, frame 60, four columns, bar 40); the roof windows
      fill each slope save a 50 mm border so the slopes are real glass (owner).
- [x] 1.4 Verify: the vitest file passes; `npm run check` on the new path shows all
      constraints passing and the diff line (5 added / 0 changed / 0 removed);
      `npm run build` passes round-trip and IfcOpenShell checks.
- [x] 1.5 Commit: `ELM-84: Add the dining roof's lantern as a nested revision`.
      (19 Dec 2026: a15bbef, local only — the push was denied by the permission classifier
      under AGENTS.md "push only when asked"; push and the draft PR await the owner's
      go-ahead, with elm-83's.)
- [x] 1.6 True lightwell (owner, 19 Dec 2026: "ideally there would be no slab since we
      should be able to see through the roof lantern into the room below"): the solid kerb
      lid becomes a 100 mm ring of four slabs on storey-first-floor (offset 700, so it draws
      with the roofs and the ground-only floating-kerb quirk goes); `roof-dining`'s one
      plane becomes four pitch-0 planes around a 1.3 × 2.8 m hole at the ring's inner face.
      Tests rewritten: ring outlines and seat, open middle, roof ring tiling parent minus
      hole (area within 1000 mm²), ridge and glazing unchanged, drainage deep-equal.
      5/5 tests, 38/38 constraints, diff 8 added / 1 changed / 0 removed; IFC 0 errors;
      screenshots from above, at an angle and from inside the room show the room through
      the glass. (The kerb's storey and the ground-only quirk were revised again in 1.7.)
- [x] 1.7 Independent review fixes (19 Dec 2026, run wf_48e068f3-1ae, 3 confirmed):
      (a) the kerb ring moves back to storey-ground — on the first floor it desynced from
      the roofs' two-condition visibility at reachable notches (lantern with open sides at
      Main half landing; ring alone at first-only); ground's single desync is the
      neighbour's ground-only floating quirk, accepted and flagged, comments and artifacts
      corrected; (b) the last test now deep-equals every wall opening on every storey
      against the parent (checkModel runs no constraints and knows no parent); (c) the
      ridge test pins both eaves lines, so an inverted rise (valley) can no longer pass.
- [x] 1.8 No kerb (owner, 19 Dec 2026: pasted the ground-only viewer URL — "Although the slab
      is gone I still see this floating upstand" — and chose removal over keeping the
      neighbour's quirk or a pipeline visibility change): the four kerb slabs are deleted;
      the slopes' eavesHeight is the roof top itself (3500), ridge 3773; the lightwell hole
      is the lantern's whole 1.5 × 3 m footprint. Every lantern part is now a roof part, so
      the lantern draws exactly when the flat roof does, in every view. Tests rewritten:
      every storey's slabs deep-equal the parent's, hole outlines and tiling at the
      footprint, ridge 3773; glass, drainage and wall-opening pins unchanged. 5/5 tests,
      38/38 constraints, diff 4 added / 1 changed / 0 removed; IFC build and render clean;
      screenshots: the owner's exact ground-only URL (clean open room), roof-on close-ups
      in ifc and drawing-wash, and top.
- [x] 1.9 Parent iteration (22 Dec 2026): elm-83 raised the dining sill to 700 and added a
      transom 400 from the top (0d16b7d); this branch rebased onto it (lantern commits
      replayed clean). The lantern reads only the parent's flat roof, so it is unchanged;
      its tests and the diff (4 added / 1 changed / 0 removed) re-verified on the new parent.
- [x] 1.10 As wide as the dining window and directly above it (owner, 22 Dec 2026): the
      lantern's length becomes the window's 2800 (half-length 1400) and its centre the
      window's centre (y 2698), both read off the parent's `window-dining-garden` and its
      wall — footprint y 1298–4098, x unchanged 9858–11358; the roof windows shrink to
      2700 × 690 with the 50 mm borders kept. Tests pin the footprint to the window's own
      plan span (y0/y1 equal its edges) and the 2700 glass; margins 1228 north / 827 south.
      Check, build, render, and elevation + roof looks in both styles.
- [x] 1.11 Review fixes (wf_807d61dc-d46, 22 Dec 2026): the window-span pins now read the
      built lantern slopes' y edges against the window's own (the first form was an
      algebraic identity on test constants), and the proposal's parent parenthetical names
      both transom states (400 at elm-83, leaded 300 squares from elm-85).

## 2. Render, look, and verify the whole step

- [x] 2.1 `npm run all` on the new path; look per `inspect-the-rendered-output`: ground
      plan (lantern outline on the roof), 3d-se/top with the roof shown (kerb, slopes,
      ridge against the first-floor window), `.3d-diff-*`; confirm the diff JSON lists
      only the component, the slab, the roof and the two roof windows. (19 Dec 2026:
      looked at 3d-se, 3d-top, 3d-diff-se and viewer close-ups in both styles; the IFC
      close-up shows the red flat roof through the panes — real transparency.)
- [x] 2.2 Viewer: give the owner the URLs (`revisions=stairwell-extension,stairwell-extension@dining-extension,stairwell-extension@dining-extension@roof-lantern&roof=1`),
      take headless screenshots per the skill recipe including the ground-only view
      (the kerb-slab quirk) and both the drawing-wash and ifc styles (the glass must read
      as glass, owner), and iterate on their feedback. (19 Dec 2026: the owner's ground-only
      URL reported the floating kerb ring → 1.8 removed the kerb; the clean ground-only view
      and the new roof-on looks were sent back for their reaction.)
      (27 Dec 2026: the owner approved the real-glass lantern and merged #274; the lantern was
      folded into the dining revision per their direction, so it ships inside dining-extension.)
- [x] 2.3 Full verification: `npm run test:changed`, `npm run typecheck`, `npm run format`;
      read the test summary for which groups ran. (19 Dec 2026: 102 files / 2082 tests
      green, typecheck clean, prettier clean; re-run after the kerb removal (1.8):
      102 files / 2083 tests green.)
- [x] 2.4 Commit any iteration fixes. (19 Dec 2026: 9bdd202, the kerb-less iteration; its
      independent review returned no findings, so no further fixes were needed.)

## 3. Into the dining revision (owner, 26 Dec 2026)

- [x] 3.1 Retarget the tests first (failing): `tests/elmstead-roof-lantern.test.ts` imports the
      dining revision as `rev` and its new `beforeLantern` export as `parent`, so every pin
      (slabs, drainage, wall openings, host plane) keeps its meaning; the dining test's
      flat-roof pin reads the ring's outer boundary instead of `planes[0].outline`.
- [x] 3.2 Move the lantern ops into `dining-extension/index.ts` (consts from the module's own
      `diningRoofPlane`, `glazeCentre`, `glazeW`; ops appended after the ground `addTo`);
      export `beforeLantern`; delete `revisions/roof-lantern/`; remove its stale `out/` files.
- [x] 3.3 Verify and look: `npm run all` on the dining path (38/38, diff 18/6/0, volumes,
      IfcOpenShell); elevation and roof looks show the lantern in the dining revision;
      `npm run test:changed`, `npm run typecheck`, `npm run format`. (26 Dec 2026: build and
      render clean, 38/38, diff 18 added / 6 changed / 0 removed, volumes and IfcOpenShell
      clean; the revision tree shows two levels; the top view shows the lantern's footprint
      over the window bay and an se view with the roofs shown shows its glazed slopes;
      2081 tests passed at this branch, typecheck 0, prettier and the format gate clean.)
- [x] 3.4 Commit on `elm-84-add-roof-lantern`; rebase elm-85 and elm-86 (their dining edits
      replay); elm-83's proposal pointer and the stack's viewer queries updated; PR bodies
      and evidence re-shot at two revision levels. (26 Dec 2026: b70811f0; one hand-resolved
      conflict at the sliding commit's `revise(` vs `const ops = [`; chain pushed, #274/275/276
      bodies and pr-evidence refreshed, URLs verified.)
- [x] 3.5 Independent multi-reviewer review (ultracode) of the merge; fix confirmed findings.
      (26 Dec 2026: wf_ccce78d6-8c0, 3 reviewers + 4 verifiers, 2 confirmed, both fixed.
      (a) important: the flat-roof pin's rewrite to a bounding box lost vertex-exact strength —
      a mutation moving the roof's NE taper corner by the 15 mm covering offset passed the whole
      suite; now the ring's four outer corners are pinned vertex-for-vertex against the floor
      AND `beforeLantern`'s single plane outline exactly, and the mutation fails the pin
      (re-run: 1 failed mutated, 15/15 reverted). (b) the module header still called the lantern
      a later revision; corrected. Two claims about task 2.2's old three-level URL refuted: the
      viewer reports dropped names and renders the surviving two-level stack, and the query
      cleanup was tracked in 3.4.)

## Workflow follow-up

- Draft PR stacked on elm-83: NOT yet opened — the branch push was denied by the permission
  classifier (AGENTS.md "push only when asked"); it opens with elm-83's push on the owner's
  go-ahead.
- Independent multi-reviewer review of the branch before finishing (ultracode): first run
  wf_48e068f3-1ae (8 agents) confirmed 3 findings, fixed in 16cdc14; the kerb-less iteration
  re-reviewed in wf_fde85809-87c (2 reviewers: geometry/visibility, test/artifact honesty) —
  no findings.
- After merge: archive with `openspec-archive-change`; record the revision and the owner's
  decisions in project memory.
