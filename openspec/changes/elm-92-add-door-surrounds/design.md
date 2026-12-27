# Design

## Context

See proposal.md for why. ELM-89 (canopies) is the pattern: a new storey collection, one
`IfcCovering` per element related to its wall by `IfcRelCoversBldgElements`, shared geometry, a
dashed-or-solid plan footprint, a `STYLES` entry the viewer recognises, and table-driven revisions
and diff. ELM-75 (wall coverings) established `IfcCovering` CLADDING; MOLDING is IFC4's type for
architrave trim. This branch stacks on ELM-89 so the two table appends do not conflict.

## The treatment sheet

### Shape

A new optional storey collection `surrounds`. A surround is a proud band around a rectangle on one
face of a wall:

- `id`, optional `name`.
- `wallId`, `face` (`left`/`right`, looking from the wall's start towards its end).
- `offsetAlongWall`, `width`, `sillHeight`, `height`: the inner rectangle the band frames (for
  Elmstead's door, the door opening's width by the fanlight head).
- `proud` (positive mm): how far the band stands out from the face.
- `bandWidth` (positive mm): the band's width, outward from the inner rectangle.

The band is a U — two jambs and a head — when `sillHeight` is 0 (a door at the floor has no
threshold band, as in the photo), and a full ring otherwise. No children: the strips are derived
geometry of the one element. Every length an integer `Mm`. Plain box section: no moulded profile
fields (out of scope).

### Geometry

In the wall's frame (along from the wall's start, across from the wall line positive left, up from
the storey floor), as the canopy's: the band embeds 20 mm into the wall (`SURROUND_EMBED`, as
`CANOPY_EMBED`) so no face is coincident with the wall's. Non-overlapping boxes, so the volume is a
plain sum:

- jambs: along `[offset − bandWidth, offset]` and `[offset + width, offset + width + bandWidth]`,
  up `[sillHeight, sillHeight + height]`;
- head: along `[offset − bandWidth, offset + width + bandWidth]`, up
  `[sillHeight + height, sillHeight + height + bandWidth]`;
- bottom, only when `sillHeight > 0`: the head's run, up `[sillHeight − bandWidth, sillHeight]`.

Each box spans across from `face − out × 20` to `face + out × proud`. Volume = the sum of the boxes'
run × band (or height) × (proud + 20). Footprint for extents: the outer rectangle
`[offset − bandWidth, offset + width + bandWidth]` by the across span. Top = sill + height +
bandWidth; bottom = sill − bandWidth when there is a bottom band, else sill.

### IFC

One `IfcCovering`, `PredefinedType` MOLDING, contained in its storey, related to its host wall by
`IfcRelCoversBldgElements`, as a canopy is. `Tag` its id, `Name` its name or id, GlobalId from
`ifcGuid(id)`. Body: the boxes above, all in the surround colour, so the whole band is one element.

### Round-trip

`IFC_TREATMENT` and `EXPECTED_VOLUMES` gain a surround entry: the sum of the boxes from the shared
geometry, compared as one element by its Tag.

### Plan

Drawn after the walls and openings and before structure: face trim the cut passes through. The
jamb strips (and a bottom band, when present) are solid in the surround colour where they reach the
1200 mm cut; the head strip is dashed above it (`atCutAttrs` per strip). One group, `class`
`surround`, `data-id` its id; id label with `--ids`.

`PLAN_COLLECTIONS`: `{ draws: "drawn", sheet: "widens, with its flag" }` — a new `makeView` flag
`surrounds`, set for the plan sheet only; the viewer's floor overlay keeps its extent and does not
draw surrounds. The band stands 20 mm proud, so the sheet grows by that; the overlay does not.

Plan colour `C.surround`: a mid green `#4a7a58`, clear of wall, room and paper and of the structure,
drainage, railing, chimney and canopy colours, so the plan-versus-3D comparison skips it.
**Decision: exempt from the comparison** — the strips are face trim, not cut wall geometry; the
comparison only compares pixels it classifies as wall, room or paper.

### Viewer

`STYLES.surround`: a painted green `[0.22, 0.32, 0.24]`, a step lighter than the canopy's hood green
so the two read apart, verified at least 0.02 away in linear RGB from every other entry (the
nearest, `canopy`, about 0.04). `styleOfColour` recognises it. Presentation follows the canopy:
shown in its own colour in 3D, `ifc` and plan style, no special recolour, the plan overlay unchanged,
its pixels skipped by the comparison. Hidden and shown with its storey; `STOREY_EXTENTS` gains
footprint/top/bottom functions; `ROOF_PARTS`: `none`. In Diff it carries its own status, from the
element-kind table.

### Checks

Rules in `src/backend/checks/`, each an ERROR against the surround:

- its wall is on its storey;
- its inner rectangle fits the wall's span: `offsetAlongWall + width ≤ wallLength`. The band itself
  may run past the wall's ends and die into an adjoining wall, as the photo's left jamb dies into
  the party wall;
- its face is an outside face: no room beside it over its inner run (the `roomSides` reading);
- its strips — each jamb, the head, and a bottom band when present — clear every opening and recess
  on that face (touching an opening's edge is fine: the band frames it).

### Colour

One IFC colour (`STYLES.surround`) and one plan colour (`C.surround`), as above, both verified
against the tables they must stay clear of, in tests.

### Revisions and the diff

The element-kind table entry (`surrounds`, kind `surround`, no children) gives revisions
add/change/remove, the diff, and the viewer's storey ownership.

### Elmstead

One surround on the ground storey's front wall, outside face (`right`), framing the door and
fanlight as one rectangle: `offsetAlongWall: 150`, `width: 1000` (the door opening), `sillHeight: 0`,
`height: 2600` (the fanlight head), `proud: 20`, `bandWidth: 200`. The owner's "about 20 mm thick and
200 mm wide" from the photo (2026-12-27), kept **provisional** by the owner's choice, marked so in
the model; no constraints. The left jamb's outer edge lands 50 mm past the wall's start, into the
party wall, as in the photo.

## Decisions

1. **A separate element, not a `Door.surround` field.** The owner's choice, as for the canopy:
   `IfcCovering` MOLDING semantics, own GlobalId, selectable and diffable on its own. Cost: a new
   storey collection and every table entry.
2. **U when the inner rectangle starts at the floor, ring otherwise.** The photo shows no threshold
   band; a window surround would want one. One rule, no extra field.
3. **Non-overlapping boxes.** Jambs stop at the head's underside and the head spans the outer run,
   so the corner squares belong to the head once and the round-trip volume is a plain sum.
4. **The inner rectangle fits the wall; the band may die into its neighbours.** The photo's left
   jamb runs into the party wall. Checking the outer rectangle against the wall's span would refuse
   the building as it is.
5. **Stacked on ELM-89.** Both changes append to the same tables and fixtures; carrying the canopy
   entries here keeps the two mergeable in either order.

## Risks / Trade-offs

- The surround green sits near the canopy green and `foliage` → verify the 0.02 linear distance in
  a test and look at plan style and `ifc` style close up.
- The band's inner edge touches the door and fanlight edges; a check that refused touching would
  refuse the building as it is → strict overlap only.
- The proud band's inner face and the wall face are 20 mm apart with the embed between → no
  coincident faces; still look at a close-up for z-fighting at the embed.
- The owner's dimensions are approximate and provisional → a follow-up measurement becomes a
  constraint then, not now.

## Migration Plan

Additive. Models without surrounds produce byte-identical output; the JSON Schema gains one
optional collection. Rolling back is removing the collection and its table entries.
