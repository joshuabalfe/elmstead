# Design

## Context

See proposal.md for why. `doorDivision` (`src/shared/geometry/door.ts`) splits an opening into frame
pieces and one `leaf` rectangle; the IFC writer builds the leaf as one box, and the round-trip check
expects its volume. The plan draws only the leaf's outline and swing. The viewer loads the IFC at
full geometry and recognises a door by its colour.

## Goals / Non-Goals

**Goals:**

- Internal doors look four-panelled in the 3D viewer and in any IFC viewer, with nothing for a model
  author to configure.
- Plans, schemas, checks and models are untouched.

**Non-Goals:**

- Letting a model choose or override the layout; see the proposal.

## Treatment sheet

- **Shape.** No schema change; no new fields.
- **IFC.** Still one `IfcDoor` (`DOOR`) with the same placement and handing. Its body is extruded
  boxes, as now: the leaf rectangle is replaced by framework boxes (50 mm) and panel boxes (20 mm,
  centred in depth). No new entity and no boolean. The round-trip volume check applies.
- **Plan.** Unchanged, byte for byte.
- **Viewer.** The framework keeps the `door` colour. The panels use a new `doorPanel` colour; the
  viewer does nothing special with doors, so it only has to stay clear of every other entry. Hiding,
  hover ids and Diff already work per `IfcDoor`.
- **Checks.** None: a door too small for its panels simply keeps a plain leaf.
- **Colour.** One IFC colour, `doorPanel` (0.47, 0.31, 0.18): the `door` brown, darker. It is over
  0.13 from every other entry in linear RGB, so `styleOfColour` cannot mistake it for another
  element. A single colour was tried first: the recess is invisible when lit straight on.
- **Revisions and the diff.** A revision that adds or moves a door, or a wall or room beside it,
  changes how it renders through the same rule, with nothing extra to diff.
- **Plan-versus-3D.** Compared as now; the pieces fill the leaf's footprint.

## Decisions

### Inferred from rooms, not configured

The alternatives were a flag on the door component and a configurable grid. The user asked for a
rendering rule instead, so the model stays free of it. Rooms are the one thing the model already
says about inside versus outside. Wall thickness and component names were rejected as proxies:
neither means "internal".

### The rule: a room on both sides of the wall at the door's centre

Sample the point 100 mm beyond each face of the door's wall, level with the middle of the door
along the wall (`faceOffsets` and `wallPoint`), and test each against the outlines of the rooms of
that storey (`pointInPolygon`). The door is internal if both points are inside some room, and
the two may be the same room. 100 mm clears the wall body whether a room's outline runs to the wall's
centre line or its face. A room on only one side means external; a room on neither (a stairwell
with no room) means plain too, because the rule only panels what it can show is internal.

Behaviour at the edges is deliberately conservative: a wrong guess leaves a plain door, which is
today's output, rather than panelling an external door.

### A fixed layout in one place

Constants (`door.ts`): two columns, row ratio 2 : 3 (lower : upper), 100 mm rails, 20 mm panels.
`doorDivision` takes whether the door is panelled and returns `members` (stiles, rails, muntins)
and `panels` beside `leaf` and `frame`; both are empty for a plain door, so existing callers and
output do not change. A leaf with less than three rail widths across or up is not panelled, so the
panels always have a positive size.

### Framework as stiles, then rails, then muntins

Two stiles run the full leaf height; between them, rails run across (bottom, top and the one
between the rows); between the rails, a muntin divides the panels. Pieces never overlap and their
areas add up to the leaf's, so the volume check stays exact, as with a window's frame and bars.

### Panels centred in depth

Recessed on both faces, so a door reads as panelled from either side. This needs `piece()` in the
writer to take a depth offset, which it does not have yet.

## Risks / Trade-offs

- [Rooms are not modelled everywhere (stair halls, landings), so some internal doors stay plain] →
  accepted: the failure leaves today's output. Check which doors of both example models panel and
  say so in the PR.
- [An external door onto a conservatory or a lean-to that has a room would be panelled] → accepted
  for now; it is what "internal" means to the model. A door-level override is the escape hatch to
  add if it matters.
- [Door output depends on room outlines, so editing a room can change a door's 3D] → intended, and
  limited to the IFC.
- [A 20 mm panel against a 50 mm framework might z-fight or look flat] → look at close-up 3D PNGs
  (`camera=`) before calling it done.
- [Elmstead's and Williamson Street's IFC change] → intended; their plan snapshots must not.
