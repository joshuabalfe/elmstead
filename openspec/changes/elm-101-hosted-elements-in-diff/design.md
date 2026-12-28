# Design

## Context

Three places in `src/shared/diff/` each say which element sits on which host, each with its own list of
kinds (see proposal.md - Why):

- `index.ts`: `propagateToOpenings` (doors, windows, roof windows, dormers follow their wall or plane
  frame) and `propagateRecesses` (a recess follows its wall, and makes it changed when it changes).
- `patch.ts`: `hostOf`, which names the wall or roof that a door, window, roof window or dormer is cut
  from, for `geometryChanged` and for `composeRevisions`' host pictures.
- `parts.ts`: `wallsWithRecessChanges`, the walls whose recess changed, which get no parts.

The model checks (`src/backend/checks/model.ts`) have a fourth copy, with fit rules that differ by kind
(a canopy may overrun its wall's start, a surround's band extends past its rectangle). That is out of
scope here.

## Goals / Non-Goals

**Goals:** one record of each kind's host; canopies and surrounds follow their wall in the diff; the
three diff modules read that record and keep their current behaviour for the kinds they already handle.

**Non-Goals:** the model checks and their messages; the per-kind fit geometry; any schema change.

## Decisions

- **A `host` on every entry of the kind table.** `KindEntry` gains a required
  `host: ((element) => Host) | null`, where `Host` is `{ wallId, part }` or `{ roofPlaneId, part }` and
  `part` is `"cut"` (an opening, a roof window, a dormer), `"body"` (a recess) or `"apart"` (a canopy, a
  surround: an IfcCovering with its own mesh). Required, with `null` for the kinds with none, so the
  `satisfies` clause fails typecheck on a new kind until it decides, as it does for the other stage
  tables. Rejected: an optional field, which is how canopies were missed. A `hostOf(node)` helper reads it
  for any `IdNode`.
- **One propagation pass for every hosted kind.** The diff marks a hosted element changed when its host
  moved: a wall changed and not only slid, or a plane whose frame changed or is new. The pass reads the
  changes found by comparing JSON, before any `body` host is marked, so a wall changed only because its
  recess changed does not move the windows or canopies on it, as today. Then each `body` element that is
  added, removed or changed marks its host (in both models) changed. Components stay in code: they are a
  different link (an opening to its design), and only openings and dormers have them.
- **The patch names hosts of `cut` and `body` elements.** A canopy or surround is its own mesh, so its
  wall's geometry does not change with it, and it is now listed by the diff itself, which is all a stack
  needs to draw it from the right layer. A recess is part of its wall's body. Today its wall is listed by
  the diff, so `geometryChanged` and `owners` are unchanged, but `composeRevisions` did not count the
  recess in the wall's picture: a wall with a recess from one layer and a door from a later one was drawn
  from the later layer, without the recess. Counting it fixes that.
- **A hosted element's picture includes its host.** `composeRevisions` compares a hosted element's own
  value and its host's (its wall, or its plane's roof) between the composed model and the last layer that
  listed it. A canopy or window that one layer changed on a wall an earlier layer moved was drawn from the
  later layer's model, where the wall had not moved, so off the drawn wall; now it is merged and drawn from
  the composed model. This was true of openings before this change too, and listing canopies made it true
  of them.
- **Parts read `body` hosts.** `changedParts` skips any host with a `body` element added, removed or
  changed, today only walls with recesses.

## Risks / Trade-offs

- [A revision's Diff picture changes] → only where a revision moves a wall with a canopy or surround; the
  Elmstead revisions' diff files are rebuilt and compared before and after, and none changes.
- [`hostOf` reads the table by the node's collection, so a node with no place has no host] → only storeys,
  stair segments and roof planes lack a place, and none of them is hosted.
