# Proposal

## Why

A furnishing is drawn as a handful of crude boxes, so on the plan or in 3D it is not always clear
what a piece is or how big it is meant to be. Naming each piece and printing its size on the
drawing removes the guesswork.

## What Changes

- Each furnishing carries a two-line label: its `name` (or, with none, its kind spelled out), then
  its overall width × depth × height in mm.
- The plan draws that label at the furnishing's centre, always, upright whatever the rotation.
- The 3D viewer draws the same label over the furnishing, camera-facing like room labels, and shows
  or hides it with **Show Labels** (`?labels=0|1`), on the topmost shown storey.
- The label text comes from one function that the plan and the viewer both call, so they cannot
  disagree.
- Not changed: the schema, the models, the IFC and the checks. Snapshots stay free of labels, as
  they are for rooms.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `furnishings`: the text of a furnishing's label (name or kind, then overall size).
- `plan-rendering`: the plan draws each furnishing's label, and `--ids` still draws its id.
- `ifc-viewer`: the viewer draws furnishing labels with the room labels' switch, storey rule and
  snapshot default.

## Impact

- `src/shared/geometry/furnishing.ts` (label text), `src/shared/render/plan.ts` and `style.ts`
  (plan label), `src/frontend/scene/labels.ts`, `context.ts` and `engine.ts` (viewer labels and a
  test hook).
- Plan SVG snapshots and the plan-versus-3D comparison, which must skip label pixels, change.
- `docs/rendering.md` and `docs/modelling.md` describe labels and need a line each.
