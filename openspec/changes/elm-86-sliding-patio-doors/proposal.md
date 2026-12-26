# Proposal

## Why

The owner wants the basement patio set to be doors like the reference photograph (glazed leaves
with a solid raised panel at the bottom, ~450 mm high, and barred glass above), not the
window-at-sill-0 stand-in elm-83 used. The door type already expresses the panel: door glazing
has `solidHeight`. What it cannot express is a sliding leaf: every door that is not a doorway
draws a swing arc on the plan and writes a single-swing operation in the IFC, and sliding leaves
have neither. Shown the two ways (a hinged pair, which needs no pipeline change, or sliding
leaves with the panel), the owner chose sliding (23 Dec 2026): the set stays a slider, so the
pipeline must learn to say "this door slides". Shown the first build, the owner asked for four
distinct leaves rather than one monolith, and no horizontal cross bar (24 Dec 2026): a sliding
door's glazing columns must be real leaves, each with its own framing and panel.

## What Changes

- `Door` gains an optional `sliding: true`: the leaf slides in tracks, so the plan draws its
  leaves as parallel lines without a swing arc and the IFC operation is a sliding one
  (`DOUBLE_DOOR_SLIDING` for a set of leaves, `SLIDING_TO_LEFT` for one). A refine
  rejects `sliding` together with `swing` or `doorway` (a sliding leaf has no handing and is a
  leaf, not a bare opening).
- Plan: a sliding door draws one leaf line per column of its design's glazing (two without a
  design), each parallel to the wall in its own track across the wall's thickness, overlapping
  its neighbours; no open leaf, no arc. The `door` class and `data-id` stay. The wall-top gap
  overlay carries the same lines, so the viewer's top view reads them instead of a bare hole.
- IFC: a sliding door's `IfcDoor` `OperationType` is `DOUBLE_DOOR_SLIDING` (a set of leaves) or `SLIDING_TO_LEFT`
  (one leaf); a door component used only by sliding doors gets the same on its `IfcDoorType`,
  else `NOTDEFINED` as today. IFC4 has no bare `SLIDING`.
- Geometry: a sliding door's glazing columns are its leaves in `doorDivision` — the ratios share
  the leaf space with no bars between, each leaf with its own stiles, head rail, solid panel and
  glass grid, abutting stile to stile (owner, 24 Dec 2026: the one-leaf-with-bars build read as a
  monolith). Any leaf too small for its glass leaves the whole door plain; the glass check tests
  the narrowest leaf. Door glazing gains the window's optional `rowColumns` (owner's chosen shape,
  26 Dec 2026) so each leaf can carry its own bar grid: one horizontal and one vertical bar, four
  panes per leaf; and an optional `railWidth` for the leaf's framework — stiles, head rail and
  default bottom rail — which the owner chose whole-leaf over sides-only (26 Dec 2026), 50 mm on
  the patio set.
- First use, in the dining extension's basement patio set: `window-patio-room-garden` (a window
  at sill 0) becomes `door-patio-room-garden`, a sliding door 2800 × 2100 at sill 0, component
  `door-type-patio-slider` with material `pvc` (white framing, owner 26 Dec 2026), frame 60 and
  glazing columns [1,1,1,1], rows [1,1], rowColumns `[[1,1],[1,1]]`, barWidth 40, `solidHeight`
  450, `railWidth` 50 — four real leaves of 670, each a 450 mm solid panel with four 265 × 750
  panes above in a 50 mm framework (the first build was one monolith leaf; then four leaves with
  one pane each, 24 Dec; then the 2 × 2 grid and the slim framework, 26 Dec). The edit lives here
  because it needs the new field; elm-83's tasks point here.
- Delta specs: `building-schema` (the opening's sliding flag, door glazing `rowColumns`),
  `plan-rendering` (the sliding symbol), `ifc-export` (the door and door-type operations, the
  per-leaf division and grid), `model-checks` (the narrowest-leaf glass check, widest-row bars),
  `ifc-viewer` (the wall-top gap).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: a door MAY say `sliding: true`, incompatible with `swing` and `doorway`.
- `plan-rendering`: a sliding door draws leaf lines in tracks, no swing arc.
- `ifc-export`: sliding doors write a sliding operation; a wholly sliding component's type says so;
  a sliding door's glazing columns are real leaves in the division.
- `model-checks`: a sliding door's stiles must fit its narrowest leaf.
- `ifc-viewer`: the wall-top gap of a sliding door carries its leaf lines in plan style.

## Impact

- `src/shared/schema/schema.ts` (DoorSchema + refine), `src/shared/render/plan.ts` (drawDoor's
  sliding branch), `src/shared/geometry/door.ts` (the per-leaf sliding division),
  `src/backend/checks/components.ts` (the narrowest-leaf check), `src/backend/ifc/writer.ts`
  (door and door-type operation).
- `schema/building.schema.json` regenerated, never hand-edited.
- `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts` (the
  patio set becomes a sliding door) and `tests/elmstead-dining-extension.test.ts` (its pins).
- New unit tests for the schema rule, the plan symbol and the IFC operation; `out/` regenerated.
- Stacked on elm-85 (branch `elm-86-sliding-patio-doors`); the draft PR is held with the rest of
  the stack until the owner says push.
