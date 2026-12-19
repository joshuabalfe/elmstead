# Tasks

## 1. The lantern revision

- [ ] 1.1 Write `tests/elmstead-roof-lantern.test.ts` (failing): import the revision and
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
- [ ] 1.2 Run `npx vitest run tests/elmstead-roof-lantern.test.ts` — expect FAIL (revision
      module does not exist).
- [ ] 1.3 Create
      `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.ts`:
      read the flat roof's outline and top off the parent via lookups; derive midX,
      centreY, the rectangle, kerb top and ridge per design.md; `export default
revise(parent, [addComponents({windows: [lantern]}), addTo("storey-ground", {slabs: [kerb],
roofs: [roof-lantern], openings: [west, east roof windows]})])`. The lantern component is
      defined here (`windowComponent`, frame 60, four columns, bar 40); the roof windows
      fill each slope save a 50 mm border so the slopes are real glass (owner).
- [ ] 1.4 Verify: the vitest file passes; `npm run check` on the new path shows all
      constraints passing and the diff line (5 added / 0 changed / 0 removed);
      `npm run build` passes round-trip and IfcOpenShell checks.
- [ ] 1.5 Commit: `ELM-84: Add the dining roof's lantern as a nested revision`.

## 2. Render, look, and verify the whole step

- [ ] 2.1 `npm run all` on the new path; look per `inspect-the-rendered-output`: ground
      plan (lantern outline on the roof), 3d-se/top with the roof shown (kerb, slopes,
      ridge against the first-floor window), `.3d-diff-*`; confirm the diff JSON lists
      only the component, the slab, the roof and the two roof windows.
- [ ] 2.2 Viewer: give the owner the URLs (`revisions=stairwell-extension,stairwell-extension@dining-extension,stairwell-extension@dining-extension@roof-lantern&roof=1`),
      take headless screenshots per the skill recipe including the ground-only view
      (the kerb-slab quirk) and both the drawing-wash and ifc styles (the glass must read
      as glass, owner), and iterate on their feedback.
- [ ] 2.3 Full verification: `npm run test:changed`, `npm run typecheck`, `npm run format`;
      read the test summary for which groups ran.
- [ ] 2.4 Commit any iteration fixes.

## Workflow follow-up

- Draft PR opened when the number was taken (ELM-84), per AGENTS.md, stacked on elm-83.
- Independent multi-reviewer review of the branch before finishing (ultracode).
- After merge: archive with `openspec-archive-change`; record the revision and the owner's
  decisions in project memory.
