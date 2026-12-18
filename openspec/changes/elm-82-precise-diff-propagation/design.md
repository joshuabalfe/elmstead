# Design

## Context

The diff compares each element's JSON by id, then widens the changed set in two passes
(`propagateToOpenings`, `propagateRecesses` in `src/shared/diff/index.ts`) so openings follow the host
that places them. Both passes treat the host as a whole: a wall changed in any field, or a roof whose
any plane changed, reaches every opening on it. `statusById` in `src/frontend/lib/diff.ts` likewise
gives every plane of a changed roof the roof's status, because the `IfcRoof` has no geometry of its own.
See proposal.md for the Elmstead case.

## Goals / Non-Goals

**Goals:**

- Colour only the part of a changed element that changed, with a red ghost for the part it lost.

- Stop listing and colouring elements whose own geometry cannot have changed, using only the rules the
  specs now state.
- Keep the diff a pure function of the two models, shared by the CLI and the viewer.

**Non-Goals:**

- Parts for element kinds other than walls, slabs, rooms and roof planes, and for changes to height,
  profile, elevation, thickness or pitch (those elements stay whole, see Decisions).
- Parts in a stack of revisions: a stack keeps whole-element colouring.
- Changing `geometryChanged`'s hosts rule: a host of a changed opening is still redrawn.

## Decisions

- **Roofs: compare by plane id, outline apart.** Index each roof's planes by id in both models. A plane is changed
  when its JSON differs and added when only the revision has it. A roof window or dormer is changed when
  its plane's frame is: every field but `outline`, which cuts or grows the plane without moving what is
  placed in its frame. Alternative: keep comparing by roof and special-case Elmstead. Rejected: the same false
  positive would hit any multi-plane roof.
- **Walls: an end that slides along the line is not a move.** An opening is placed by
  `offsetAlongWall` from the wall's start along its direction. So a wall change reaches its openings
  unless every field other than `end` is equal and the end's direction from the start is unchanged
  (normalised, same sign). Alternative: also ignore `end` when it shortens past an opening. Rejected:
  that wall is a model error the checks already report.
- **Viewer: `statusById` takes planes from the diff, not the roof.** For a changed roof, give a status
  to only the revision's planes that differ from the base's plane of the same id (or are absent from it).
  Added and removed roofs keep colouring all planes.
- **Recesses follow the same wall rule** as openings, in `propagateRecesses`. A recess that is itself
  added, removed or changed still makes its wall changed.

- **Parts: a plan region per element, from the outline difference.** `changedParts` (shared, pure, like
  `floorChange`) takes the element's footprint in each model (a wall's body from its start, end and
  thickness; a slab's, room's or roof plane's outline) and clips one against the other with
  `polygon-clipping`: revision minus base is gained, base minus revision is lost. It gives parts only when
  every other field is equal, so a change it cannot place in plan stays whole. Alternatives: mesh CSG in
  the viewer (coplanar faces, a new dependency) and overlay prisms built from the JSON (they ignore
  openings). Rejected.
- **Viewer: clipped copies of the real meshes.** For an element with parts, the viewer leaves the
  original plain and adds a copy of its `getItemsGeometry` mesh in the changed colour (the revision's) or
  the removed colour (the base ghost's), each with `clippingPlanes` set from the region. A region is
  triangulated into convex pieces, and a piece's vertical edge planes clip one copy. Proved on a wall
  stretch gained and lost in a spike. The ghost copy of the base is loaded when an element lost a part,
  not only when something was removed.
- **Parts are not in `ModelDiff`.** `diffModels` is unchanged, so the lists, counts and its tests are
  too. `diff.json` gains `parts`.

## Risks / Trade-offs

- [Many triangles make many clipped copies] → merge a region's convex pieces by triangulating once per
  region, and keep the POC to what Elmstead needs; measure before optimising.
- [A neighbouring element's face shows through the clip seam] → the original is left plain and the copy is
  polygon-offset toward the camera, as in the spike.

- [A plane's drawn geometry depends on a neighbouring plane, so an unchanged plane could change on screen]
  → `sharedEdges` in `src/shared/geometry/roof.ts` is the only cross-plane dependency and is used by
  checks, not by drawing; confirm with a test that draws the Elmstead roof both ways and compares the
  front plane.
- [A wall's `end` moving along its line changes a sloped top (`profile`) or the openings' fit] → `profile`
  and `height` are their own fields, so a change to either still reaches the openings.
- [Fewer listed elements changes diff counts and any snapshot of them] → update the snapshots and say so
  in the PR description with before and after Diff pictures.
