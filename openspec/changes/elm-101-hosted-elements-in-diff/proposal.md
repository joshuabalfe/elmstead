# Proposal

## Why

A canopy or a door surround is placed along its wall by `wallId` and `offsetAlongWall`, as an opening
is, but the diff does not know it. In Elmstead, moving `wall-front-first-left` 100 mm lists the wall and
`window-kitchen-front-first` as changed and leaves `canopy-front` out; moving `wall-front` lists the door,
fanlight and window in it and leaves `surround-front` out. So Diff does not colour them, and a stack of
revisions draws them from Existing, at the wall's old place. The cause is that which element sits on
which host is written out three times, in the diff's propagation, the patch's host list and the parts'
recess rule, and none of the three lists canopies or surrounds.

## What Changes

- The element-kind table records each kind's host once: the wall or roof plane it is placed on, and how
  it enters the host's drawn geometry (cut from it, part of its body, or drawn on its own). A kind with no
  host says so, so a new kind cannot be missed.
- The diff, the patch's host list and the changed parts read that record instead of their own lists.
- **Fixed:** a canopy or surround whose wall changes (other than its end sliding along its line) is listed
  as changed, so Diff colours it and a stack draws it from the revision that moved its wall.
- **Fixed:** in a stack, a recess counts as part of its wall's picture, so a wall whose recess comes from
  one revision and whose door comes from another is drawn from the composed model, not from the later
  revision without the recess.
- **Fixed:** in a stack, a hosted element's host counts as part of its picture, so a canopy or window that
  one revision changes on a wall another revision moved is drawn from the composed model, on the moved
  wall, not from the later revision where the wall has not moved.
- Everything else the three lists did is kept: the slid-wall exemption, the plane-frame rule for roof
  windows and dormers, a recess making its wall changed, and component changes reaching their openings.
- Not in this change: the model checks' own host handling (fit and overlap rules and their messages),
  which is a separate item.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-diff`: the per-host requirements (openings, recesses, roof windows, dormers) become one
  hosted-element requirement keyed by a host table, which adds canopies and surrounds; the patch's host
  set names the hosts of recesses too; a stacked picture counts recesses in their wall's, and a hosted
  element's host in its own.

`model-revisions` is unchanged: a stack already draws each element from the last revision that lists it,
and listing canopies and surrounds is enough for them to follow their wall.

## Impact

- `src/shared/schema/kinds.ts` (a `host` on every entry), `src/shared/diff/hosts.ts` (new),
  `src/shared/diff/index.ts`, `src/shared/diff/patch.ts`, `src/shared/diff/parts.ts`.
- `tests/diff.test.ts`, `tests/patch.test.ts`, `tests/diff-parts.test.ts`.
- `docs/modelling.md` (what the diff counts as changed), `docs/development.md` (the kind table) and
  `docs/rendering.md` (what a stack draws from the composed model), and the
  `add-support-for-new-element-types` skill (the `host` question).
- No schema change. The built Elmstead revisions' diff files are unchanged, as none of them moves a wall
  with a canopy or surround on it.
