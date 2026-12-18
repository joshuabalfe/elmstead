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

- Stop listing and colouring elements whose own geometry cannot have changed, using only the rules the
  specs now state.
- Keep the diff a pure function of the two models, shared by the CLI and the viewer.

**Non-Goals:**

- Highlighting only the changed part of a wall, slab or plane. That needs geometry-level diffing in 3D
  (the plan already does it for floors, `floorChange`) and is a later change.
- Changing `geometryChanged`'s hosts rule: a host of a changed opening is still redrawn.

## Decisions

- **Roofs: compare by plane id.** Index each roof's planes by id in both models. A plane is changed
  when its JSON differs and added when only the revision has it. A roof window or dormer is changed when
  its plane is. Alternative: keep comparing by roof and special-case Elmstead. Rejected: the same false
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

## Risks / Trade-offs

- [A plane's drawn geometry depends on a neighbouring plane, so an unchanged plane could change on screen]
  → `sharedEdges` in `src/shared/geometry/roof.ts` is the only cross-plane dependency and is used by
  checks, not by drawing; confirm with a test that draws the Elmstead roof both ways and compares the
  front plane.
- [A wall's `end` moving along its line changes a sloped top (`profile`) or the openings' fit] → `profile`
  and `height` are their own fields, so a change to either still reaches the openings.
- [Fewer listed elements changes diff counts and any snapshot of them] → update the snapshots and say so
  in the PR description with before and after Diff pictures.
