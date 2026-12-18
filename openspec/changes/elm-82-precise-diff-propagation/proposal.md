# Proposal

## Why

Diff mode highlights more of the house than a revision changed. On the Elmstead stairwell extension
(14 added, 43 changed, 11 removed), the front dormer and the untouched front roof slope go yellow
because the rear slope was cut back, and two rear-wall windows go yellow because their wall only had its end
moved along its own line (it now ends about 1.1 m sooner), so nothing moved them. The diff's rules reach an element's neighbours more widely than
the neighbours' own geometry changes, and a reader cannot tell what really changed.

## What Changes

- A roof window or dormer is listed as changed only when the plane it sits on is added or changed, not
  when a different plane of the same roof is.
- In Diff mode a changed roof colours only the planes that were added or changed, not its unchanged
  planes.
- An opening or recess is not listed as changed when its host wall's only change is its end moving
  along the wall's own line, because openings are measured from the wall's start.
- No new capability and no schema change. Highlighting only the changed part of an element (the new
  stretch a wall gained or lost, the notch in a roof slope) is a separate, later change.

## Capabilities

### New Capabilities

### Modified Capabilities

- `model-diff`: roof windows and dormers follow their plane rather than their roof; openings and
  recesses ignore a host wall's end moving along its line.
- `ifc-viewer`: a changed roof's status colours only its changed and added planes.

## Impact

- `src/shared/diff/index.ts` (the propagation rules) and `src/frontend/lib/diff.ts` (`statusById`).
- The diff file, summary line and changes panel counts change for revisions that edit one plane of a
  multi-plane roof or slide a wall's end: fewer elements are listed. Revisions that do neither are
  unaffected.
- Tests in `tests/diff.test.ts`, `tests/viewer-roof-diff.test.ts` and `tests/viewer-diff*.test.ts`;
  any snapshot of the Elmstead stairwell extension's diff.
