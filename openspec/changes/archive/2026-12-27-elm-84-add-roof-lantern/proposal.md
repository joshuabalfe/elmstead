# Proposal

## Why

The dining extension (elm-83) carries a flat roof like the Sevenoaks neighbour's, and the
owner always intended the neighbour's roof lantern to follow: daylight over the dining room
from above, matching the neighbour's construction. The lantern was deferred out of elm-83 so
the massing could settle first; it has (400 mm insulated roof, top +3500, sill-700 glazing
2200 high, transomed at the top — 400 mm at elm-83, leaded into 300 mm squares by elm-85).
It first landed as its own nested revision; the owner then asked (26 Dec 2026) for it to be
part of the dining revision itself, so this change now edits `dining-extension/index.ts` and
the nested `roof-lantern` revision is removed.

## What Changes

- Add the lantern to the dining extension revision itself
  (`models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts`, output
  `elmstead@stairwell-extension@dining-extension`); the nested `roof-lantern` revision and its
  output name are removed (owner, 26 Dec 2026). The lantern: **1.5 m deep and as wide as the
  dining window (2.8 m), directly above it** (owner, 22 Dec 2026; first 1.5 × 3 m centred on the
  roof, 19 Dec 2026), on the neighbour's construction
  (`models/elmstead-neighbour/index.ts`):
  two 60 mm roof planes pitched ~20° meeting at a ridge along the long (north–south) axis,
  rising straight from the flat roof's top — but **each slope glazed almost edge-to-edge by
  a roof window: real glass** (owner, 19 Dec 2026), the pipeline's semi-transparent glazing
  material, not the solid shape the context model's flat-toned rendering shows.
- **A true lightwell** (owner, 19 Dec 2026: "we should be able to see through the roof
  lantern into the room below"): the flat roof under the lantern is cut open over its whole
  footprint — its single plane becomes four pitch-0 planes around a 1.5 × 2.8 m hole. No
  pipeline change: a ring of planes expresses an opening the schema's single-ring polygons
  cannot.
- **No kerb** (owner, 19 Dec 2026, after seeing the ground-only view): the neighbour's
  300 mm kerb — first a solid lid, then a 100 mm ring — was a ground-storey slab, and slabs
  draw with their storey while roofs draw at the Roof notch or with a storey above, so the
  ring floated over the open room whenever the ground storey showed alone. The owner chose
  removal over keeping that quirk or a pipeline visibility change: the slopes now seat on
  the roof itself (ridge +3773), every lantern part is a roof part, and the whole lantern
  draws exactly when the flat roof does, in every view.
- Add one window component, `window-type-lantern` (frame and glazing bars, four panes per
  slope); no new wall, room, storey or slab. The step's own contribution: 1 component, 1 roof
  with 2 planes and 2 roof windows added, `roof-dining`'s planes replaced by the ring; folded
  into the dining revision the parent-relative diff becomes 18 added / 6 changed / 0 removed.
- `tests/elmstead-roof-lantern.test.ts` pins that no slab was added, the roof ring
  tiling the parent outline minus the full-footprint hole, the centring and margins, the
  ridge height, the roof windows' fit on the slopes, and that the drainage and every
  measured opening never moved — against `beforeLantern`, the dining revision as elm-83 left
  it, exported from the dining module for exactly these pins.
- Deferred: a lantern gutter (the neighbour has none; the slopes shed onto the flat roof,
  which falls to its rear gutter).

## Capabilities

### New Capabilities

None. Specs describe the pipeline, not a particular building (openspec/config.yaml); this
change edits one building model only, as elm-83 did. `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts` (the
  lantern ops appended to its `revise`; `beforeLantern` exported for the tests); the nested
  `revisions/roof-lantern/` directory removed.
- `tests/elmstead-roof-lantern.test.ts` (imports the dining revision and `beforeLantern`);
  `tests/elmstead-dining-extension.test.ts` (the flat-roof pin reads the ring's outer boundary).
- Generated outputs: the dining revision's files now carry the lantern; the
  `…@roof-lantern.*` outputs are gone (regenerated, never hand-edited).
- The viewer's revision stack loses its third level: `stairwell-extension@dining-extension`
  now includes the lantern; viewer URLs and PR queries drop `@roof-lantern`.
