# Proposal

## Why

The dining extension (elm-83) carries a flat roof like the Sevenoaks neighbour's, and the
owner always intended the neighbour's roof lantern to follow as its own revision: daylight
over the dining room from above, matching the neighbour's construction. The lantern was
deferred out of elm-83 so the massing could settle first; it has (400 mm insulated roof,
top +3500, 2450-high glazing).

## What Changes

- Add a nested revision
  `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/`
  (output `elmstead@stairwell-extension@dining-extension@roof-lantern`), a child of the
  dining extension: a **1.5 × 3 m lantern centred on the dining flat roof** (owner,
  19 Dec 2026), on the neighbour's construction (`models/elmstead-neighbour/index.ts`):
  a 300 mm kerb on the roof and two 60 mm roof planes pitched ~20° meeting at a ridge along
  the long (north–south) axis — but **each slope glazed almost edge-to-edge by a roof
  window: real glass** (owner, 19 Dec 2026), the pipeline's semi-transparent glazing
  material, not the solid shape the context model's flat-toned rendering shows.
- **A true lightwell** (owner, 19 Dec 2026: "we should be able to see through the roof
  lantern into the room below"): the kerb is a 100 mm-wide ring of four slabs, not the
  neighbour's solid slab lid, and the flat roof under it is cut open — its single plane
  becomes four pitch-0 planes around a 1.3 × 2.8 m hole at the kerb's inner face. No
  pipeline change: a ring of planes expresses an opening the schema's single-ring polygons
  cannot. The kerb ring sits on the ground storey with the roofs it carries; at ground-only
  view it stands over the open room — the neighbour's own quirk, accepted and flagged
  (slabs follow their storey, roofs a two-condition rule, so no storey tracks them exactly).
- Add one window component, `window-type-lantern` (frame and glazing bars, four panes per
  slope); no new wall, room or storey. Additive plus one change: 1 component, 4 kerb slabs,
  1 roof with 2 planes and 2 roof windows added; `roof-dining`'s planes replaced by the ring
  (8 added / 1 changed / 0 removed).
- Add `tests/elmstead-roof-lantern.test.ts` pinning the kerb ring's seat and open middle,
  the roof ring tiling the parent outline minus the hole, the centring and margins, the
  ridge height, the roof windows' fit on the slopes, and that the drainage never moved.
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
