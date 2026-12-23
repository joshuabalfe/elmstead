# Proposal

## Why

The dining extension (elm-83) carries a flat roof like the Sevenoaks neighbour's, and the
owner always intended the neighbour's roof lantern to follow as its own revision: daylight
over the dining room from above, matching the neighbour's construction. The lantern was
deferred out of elm-83 so the massing could settle first; it has (400 mm insulated roof,
top +3500, sill-700 glazing 2200 high, transomed at the top — 400 mm at elm-83, leaded into
300 mm squares by elm-85).

## What Changes

- Add a nested revision
  `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/`
  (output `elmstead@stairwell-extension@dining-extension@roof-lantern`), a child of the
  dining extension: a **lantern 1.5 m deep and as wide as the dining window (2.8 m), directly
  above it** (owner, 22 Dec 2026; first 1.5 × 3 m centred on the roof, 19 Dec 2026), on the
  neighbour's construction (`models/elmstead-neighbour/index.ts`):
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
  slope); no new wall, room, storey or slab. Additive plus one change: 1 component, 1 roof
  with 2 planes and 2 roof windows added; `roof-dining`'s planes replaced by the ring
  (4 added / 1 changed / 0 removed).
- Add `tests/elmstead-roof-lantern.test.ts` pinning that no slab was added, the roof ring
  tiling the parent outline minus the full-footprint hole, the centring and margins, the
  ridge height, the roof windows' fit on the slopes, and that the drainage and every
  measured opening never moved.
- Deferred: a lantern gutter (the neighbour has none; the slopes shed onto the flat roof,
  which falls to its rear gutter).

## Capabilities

### New Capabilities

None. Specs describe the pipeline, not a particular building (openspec/config.yaml); this
change edits one building model only, as elm-83 did. `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.ts` (new).
- `tests/elmstead-roof-lantern.test.ts` (new).
- Generated outputs for the new model name in `out/` (regenerated, never hand-edited).
- The viewer's revision stack gains `stairwell-extension@dining-extension@roof-lantern`;
  base, parent and dining-extension outputs unchanged.
