# Proposal

## Why

The rear gap between the stairwell extension's compass-north face and the house's exposed
end wall is a sunken patio nobody uses as a room: 4.5 m wide, open to the sky, with the
Garden Room's patio doors opening onto it. The owner wants that gap built into a two-storey
infill — one room behind the basement Garden Room and one above it that will eventually be
the dining room — with large garden-facing glazing on both floors and a flat roof like the
Sevenoaks neighbour's, sitting right below the first-floor rear window's sill.

## What Changes

- Add a nested revision `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/`
  (output `elmstead@stairwell-extension@dining-extension`), a child of the stairwell
  extension: two new walls per storey (a north wall following the tapered plot boundary and
  a rear wall flush with the parent extension's finished rear face at x = 12190), a ground
  slab and a flat roof as a roof element (400 mm insulated, top +3500), two rooms ("Patio Room" provisional,
  "Dining Room"), a 2.8 m centred glazed opening per floor (sliding patio doors at basement,
  a 700 mm-sill window at ground, 2200 high with a horizontal bar 400 mm from the top), and a
  new internal door from the bedroom into the dining
  room.
- The parent extension's right walls close the new block's south side at every level; its
  basement back door becomes a second entry into the new basement room. No new south wall.
- Trim `slab-basement-patio` to x ≥ 12190 (the patio keeps its garden steps and a ~1.9 m
  strip); extend `slab-basement` under the new block's full bare footprint; split
  `wall-patio-retaining-end` and `wall-garden-boundary` at (12190,169), re-placing
  `gate-garden` (offset −3170) so it does not drift.
- Drain the flat roof: the parent's rear downpipe stops at +3500 and discharges onto it; a
  new gutter on the rear edge (x = 12220, channel lip under the roof edge) catches the water.
  Its downpipe on the outside corner was removed at the owner's request; the gutter's outlet
  is a later decision.
- Keep every measured opening in place as an internal opening (`patio-door-pair-width`,
  `bedroom-window-width` survive); **no constraint is added, removed, replaced or loosened**.
- Add `tests/elmstead-dining-extension.test.ts` pinning the geometry, the roof-to-sill
  clearance, the glazing returns and the untouched measured openings.
- Deferred to later changes: the roof lantern (elm-84, which lands it in THIS revision rather
  than a nested one — owner, 26 Dec 2026), furnishings, and
  any dining-room knock-through beyond the one new door.

## Capabilities

### New Capabilities

None. Specs describe the pipeline, not a particular building (openspec/config.yaml); this
change edits one building model only, as `elm-18-orient-elmstead-ids` did. `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts` (new).
- `tests/elmstead-dining-extension.test.ts` (new).
- Generated outputs for the new model name in `out/` (regenerated, never hand-edited).
- The viewer's revision stack gains `stairwell-extension@dining-extension`; base and parent
  outputs unchanged.
