# Proposal

## Why

Furnishings are drawn as solid IFC geometry, so in a furnished model they hide walls, floors and
sanitary fittings behind them and clutter the view when the user wants to read the building itself.
The viewer can already hide a whole storey and can turn furniture labels off, but there is no way to
keep the storey and hide only its furnishings.

## What Changes

- The viewer gains a **Furniture** switch that hides or shows every furnishing — furniture and
  sanitary fittings alike — across every shown storey, without changing which storeys are shown.
- The switch starts on. `?furnishings=0|1` sets it from the URL, so a snapshot or a link can ask for
  a room without its contents. The existing `?furniture=0|1` continues to control furnishing
  **labels** only; the new parameter name avoids changing that behaviour.
- While furniture is hidden, furnishing labels hide with the geometry, so no label floats over an
  empty space. The **Furniture Labels** switch keeps its own state and takes effect again when
  furniture is shown.
- The **Furniture Labels** switch is drawn as a child of **Furniture**: indented beneath it
  and greyed out while furniture is hidden, still showing the choice it will apply when furniture
  returns. The three switches are labelled **Room Labels**, **Furniture** and **Furniture Labels**, short
  enough to keep the indented child on one line.
- Furniture stays hidden as the user changes storeys, and storey changes continue to hide and show
  the remaining elements as they do now.
- Under Diff, a revision's furnishing outlines and ghosts follow the same rule: a hidden furnishing
  shows neither its geometry nor its diff highlight.
- Not changed: the schema, the models, the IFC, the plan drawings and the checks. Snapshots keep
  their furniture unless `?furnishings=0` asks otherwise.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a **Furniture** switch and `?furnishings=0|1` hide and show all furnishing
  geometry independently of the storey selection, and hide the furnishing labels with it.

## Impact

- `src/frontend/scene/storey-motion.ts` (which Fragments items are furnishings, and applying the
  switch alongside a storey choice), `src/frontend/scene/engine.ts` (the toggle, the URL parameter
  and the test hooks), `src/frontend/scene/labels.ts` and `context.ts` (gating furnishing labels),
  `src/frontend/scene/dress.ts` (outlines and ghosts).
- `src/frontend/state/store.ts` and `src/frontend/components/Toolbar.tsx` (the switch).
- `tests/viewer-presentation.test.ts` and `tests/viewer-labels.test.ts` (pixels and label rows), with
  any storey-motion unit tests.
- `docs/rendering.md` (the viewer's switches and URL parameters).
