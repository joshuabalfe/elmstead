# Design

## Context

See proposal.md for why. The owner chose a separate element exported as `IfcCovering` over a
`Door.canopy` field: a canopy is a building element in its own right, with its own GlobalId,
selectable and diffable on its own. ELM-75 (wall coverings) already writes `IfcCovering` CLADDING
with its own Tag and an `IfcRelCoversBldgElements` to its wall; ELM-76 (chimneys) is the most recent
whole new storey kind and the pattern this change follows. Gutters and downpipes (ELM-48) are the
nearest storey-mounted trim: drawn dashed above the cut, widening the plan sheet with a flag, left
alone by the viewer's plan style.

## The treatment sheet

### Shape

A new optional storey collection `canopies`. A canopy is a flat hood on one face of a wall:

- `id`, optional `name`.
- `wallId`, `face` (`left`/`right`, looking from the wall's start towards its end, as recesses and
  door swings read it).
- `offsetAlongWall` (signed mm: negative where the board overruns the wall's start onto an
  adjoining coplanar face) and `width` (positive mm): the board's run along the wall.
- `bottom` (mm relative to the storey floor): the board's underside.
- `projection` (positive mm): how far the board stands out from the face.
- `depth` (positive mm): the fascia board's depth, up from `bottom`.
- optional `corbels`: `{ width, drop, projection, inset }` — two identical simple consoles, one
  inset from each end of the board. `width` along the wall, `drop` below `bottom`, `projection` out
  from the face (at most the board's), `inset` (non-negative) from each end to the near corbel edge.

No children: the corbels are derived geometry of the canopy, as a chimney's pots are, and are not
walked, edited or diffed on their own. Every length an integer `Mm`. The board is a plain box: no
moulded profile fields (out of scope).

### IFC

One `IfcCovering`, `PredefinedType` ROOFING — a protective hood over an opening, not the wall-face
finish CLADDING is used for, and not an `IfcRoof` (a storey roof with pitched planes, which the
viewer's roof-selection and framing machinery treats specially). Contained in its storey
(`IfcRelContainedInSpatialStructure`), related to its host wall by `IfcRelCoversBldgElements`, as a
wall covering is. `Tag` its id, `Name` its name or id, GlobalId from `ifcGuid(id)`.

Body: the board's plan rectangle extruded up by `depth`, plus one console extrusion per corbel —
its side elevation (a vertical back against the wall, a horizontal top under the board, a short
vertical front and a straight chamfer back to the wall at the bottom) extruded across its `width`.
All solids carry the canopy colour, so the whole hood is one element. The board and the corbels
embed 20 mm into the wall (as a sill does, `SILL_EMBED`) so no face is coincident with the wall's
and z-fights; the expected volume counts the embedded strip.

### Round-trip

`IFC_TREATMENT` and `EXPECTED_VOLUMES` gain a canopy entry: expected volume = the board box
(width × (projection + embed) × depth) plus twice the console profile's area × its width, from the
shared geometry. Compared as one element by its Tag.

### Plan

Drawn after drainage and before furnishings. Its footprint is the board's plan rectangle (the
corbels lie within it); `atCutAttrs` fills it where it reaches the 1200 mm cut and dashes it where
wholly above — a door hood is always above, so in practice a dashed outline, the symbol for overhead
trim. One group, `class` `canopy`, `data-id` its id; id label with `--ids`.

`PLAN_COLLECTIONS`: `{ draws: "drawn", sheet: "widens, with its flag" }` — a new `makeView` flag
`canopies`, set for the plan sheet only; the viewer's floor overlay keeps its extent and does not
draw canopies, as it does not draw drainage or chimneys.

Plan colour `C.canopy`: a mid green `#3d6b4a`, clear of wall, room and paper and of the structure,
drainage, railing and chimney colours, so the plan-versus-3D comparison skips it. **Decision:
exempt from the comparison** — a dashed symbolic outline of overhead trim is not cut geometry; the
comparison only compares pixels it classifies as wall, room or paper.

### Viewer

`STYLES.canopy`: a dark painted green `[0.16, 0.25, 0.19]`, the photo's near-black green paint,
verified at least 0.02 away in RGB distance from every other entry (the nearest, `foliage`, is
about 0.15 away). `styleOfColour` recognises it as a canopy. Presentation follows drainage and
chimneys: shown in its own colour in 3D, `ifc` and plan style, no special recolour, the plan overlay
unchanged, its pixels skipped by the comparison. Hidden and shown with its storey;
`STOREY_EXTENTS` gains footprint/top/bottom functions (the board projects beyond the wall, so an
outlying canopy widens the shown bounds and the framed height). The footprint also feeds
`buildingPlanExtent`, so the derived ground's sheet extent grows by the projection plus the embed at the front, as
it already does for gutters; the ground's hole (`groundFootprint`) reads walls, rooms and slabs only
and is unchanged. `ROOF_PARTS`: `none` — a canopy is
not a roof part and takes no part in roof selection. In Diff it carries its own added/changed/
removed status, from the element-kind table.

### Checks

Rules in `src/backend/checks/`, each an ERROR against the canopy:

- its wall is on its storey;
- it fits the wall's end: `offsetAlongWall + width ≤ wallLength`; the board may overrun the wall's
  start onto an adjoining coplanar face, as the surround's band may;
- its face is an outside face: no room beside it over its run (the `roomSides` reading sills use,
  sampled at the run's ends and middle);
- its silhouette — the board's band and each corbel's rectangle on that face — clears every opening
  and recess on that face, on its own storey and on collinear walls of other storeys (a hood may
  hang below its own floor, over the storey below's openings);
- its board top (`bottom + depth`) is below the wall's top edge over its run (the pitched profile's
  top edge where the wall has one), so the hood stays on the wall and the embed strip's top face is
  never coplanar with the wall top;
- its corbels fit: `2 × inset + 2 × width ≤ canopy width` (the two consoles must not overlap), and
  `corbels.projection ≤ projection`.

### Colour

One IFC colour (`STYLES.canopy`) and one plan colour (`C.canopy`), as above. Both verified against
the tables they must stay clear of, in tests.

### Revisions and the diff

The element-kind table entry (`canopies`, kind `canopy`, no children) gives revisions add/change/
remove, the diff, and the viewer's storey ownership. No stage beyond the table-driven ones needs
canopy-specific code.

### Elmstead

One canopy over the front door and fanlight, on the outside face of the front wall. Raised then
lowered onto the surround head's top by the owner (2026-12-27): with the surround's 10 mm buffer
(ELM-93) that top is 2810 mm above the ground floor, so the underside sits there and the board top
(3010) is above the ground wall's 2900 top, so it hangs on the **first floor's** front wall
(`wall-front-first-left`, the bay splits it), 290 mm below that floor, and its plan footprint draws
on the first-floor plan. Dimensions estimated from the owner's photo against the known 1000 mm
door, marked provisional in the model as the chimney's and roof's dimensions already are; no
constraints (the owner gave no measurements):

- `face: "right"` — the front wall runs from the party-wall end towards the exposed end with its
  body on the left, so the outside (west) face is the right;
- `offsetAlongWall: -190`, `width: 1680` — the board's overhang past the corbels widened 40 mm at
  each end (owner, 2026-12-27); the board overruns the wall's start by 190 mm onto the party wall's
  end face, which is coplanar with the facade;
- `bottom: -290` relative to the first floor (2810 above the ground floor, on the buffered surround
  head's top), `projection: 250`, `depth: 200` — the board top at 3010, above the ground wall's 2900
  top, well below this wall's top;
- `corbels: { width: 150, drop: 450, projection: 100, inset: 155 }` — 50 narrower and 100 shallower
  than the first 200 × 200 consoles (owner, 2026-12-27), centred on the surround's buffered vertical
  rails (−60..140 and 1160..1360 along): the consoles hang from 2810 down to 2360 at −35–115 and
  1185–1335 along. The board overhangs the surround's outer edges (−60 and 1360) by 130 mm a side.
  The front downpipe passes through the hood's left end; the owner accepts that (2026-12-27).

## Decisions

1. **A separate element, not a `Door.canopy` field.** The owner's choice: `IfcCovering` semantics,
   its own GlobalId, selectable and diffable on its own, and not part of the door product. Cost: a
   new storey collection and every table entry, against a field's one writer branch.
2. **`IfcCovering` ROOFING, related to its wall.** The entity IFC4 gives a protective hood;
   `IfcRelCoversBldgElements` is the relation ELM-75 already writes. Not `IfcRoof`: the viewer's
   roof machinery (selection, notch, framing) would treat a door hood as a roof.
3. **Two corbels, one `corbels` object, no ids.** A hood's brackets are a pair, as a chimney's pots
   are a set; per-corbel fields would double the schema for no model that needs it. Simple consoles
   (the owner's choice), one extruded profile each, not ornate scrolls.
4. **Embed 20 mm, count it in the volume.** Coincident faces z-fight (the sill's `SILL_DROP` and
   `SILL_EMBED` exist for this); the round-trip expects the same embedded solids the writer writes.
5. **Dashed on the plan sheet, absent from the overlay, exempt from the comparison.** As drainage
   and chimneys: overhead trim is symbolic on the sheet and not part of the cut picture the
   comparison checks.

## Risks / Trade-offs

- The canopy colour sits near `foliage` and `railing` in hue → verify the 0.02 RGB distance in a
  test, and look at plan style and `ifc` style close up (task 7).
- The corbels hang beside the fanlight: a wrong inset puts a console over glass → the silhouette
  check fails it, and the Elmstead close-up shows it.
- A canopy on an internal face would be a hood indoors → the outside-face check refuses it.
- The board's underside is 50 mm above the fanlight head and its top 50 mm below the wall top in
  the estimate; the real gap and cornice depth are unknown → provisional, and a follow-up
  measurement becomes a constraint then. The vertical fit check keeps the top below the wall top,
  so the embed strip's top face is never coplanar with the wall's (the sill's z-fight trap).

## Migration Plan

Additive. Models without canopies produce byte-identical output; the JSON Schema gains one optional
collection. Rolling back is removing the collection and its table entries.
