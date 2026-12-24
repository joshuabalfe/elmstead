# Proposal

## Why

The owner wants the dining room's transom — the 400 mm top section the picture window gained
on 22 Dec 2026 (elm-83) — subdivided into square panes: first approximately 200 × 200 mm, then
300 × 300 mm (owner, later on 22 Dec 2026), which deepens the top section and moves its bar
down. The four big panes below stay as they are. `GlazingSchema` is one
columns × rows grid for the whole window, so a row cannot carry its own column split today.
Shown the three ways (per-row columns in the schema, a stacked transom window, a fine grid
over the whole window), the owner chose the schema extension (22 Dec 2026): it is the only
path that changes nothing else.

## What Changes

- Window glazing gains an optional `rowColumns`: an array of column-ratio arrays, one per
  row, the same length as `rows`. Row i divides by `rowColumns[i]`; without the field,
  `columns` applies to every row exactly as today. Door glazing is untouched.
- `windowDivision` builds each row with its own columns: vertical bars span only their own
  row, and the horizontal bar between two rows is segmented by the lower row's columns.
  Without `rowColumns` the division is rect-for-rect identical to today, so no existing
  model, IFC volume, plan pixel or test moves.
- The model check that frame and bars must leave glass across counts the rows' own columns
  when `rowColumns` is present (its widest entry), else `columns` — narrower rows invent no bars.
- The IFC `PartitioningType` follows the rows: the enum names and an `NxM grid` label when
  every row shares one column count, else `USERDEFINED` listing the rows' pane counts bottom
  to top ("4/8/8 panes per row" for the dining transom).
- Regenerate `schema/building.schema.json`.
- First use, in the dining picture window (`window-type-dining-picture`): rows
  [1400, 300, 300] with `rowColumns` [[1,1,1,1], eight 1s, eight 1s] — 16 panes of exactly
  300 × 300 mm in the top section, which grows from 400 to 640 mm deep so the first bar's top
  edge moves down to 640 mm below the glass head (owner, 22 Dec 2026); sill 700 and head 2900
  unchanged. The edit lives in this change rather than elm-83
  because it needs the new schema; elm-83's tasks point here. The basement slider and the
  roof lantern keep their glazing.
- Delta specs: `building-schema` (the window-glazing requirement), `model-checks` (the
  glass-across count) and `ifc-export` (the partitioning label), each with its scenarios.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: window glazing gains optional per-row column ratios, with the length
  rule and the fallback to `columns`.
- `model-checks`: the glass-across count uses the rows' own columns when `rowColumns` is present.
- `ifc-export`: the partitioning label lists the rows' pane counts when they differ.

## Impact

- `src/shared/schema/schema.ts`, `src/shared/geometry/window.ts`,
  `src/backend/checks/components.ts`, `src/backend/ifc/writer.ts` (pipeline, asked for by the
  owner's choice).
- `schema/building.schema.json` regenerated, never hand-edited.
- `models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.ts`
  (the picture component's glazing) and `tests/elmstead-dining-extension.test.ts`.
- New unit tests for the division and the schema rule; `out/` regenerated for both revisions.
- Stacked on elm-84 (branch `elm-85-per-row-glazing-columns`); the draft PR is held with the
  rest of the stack until the owner says push.
