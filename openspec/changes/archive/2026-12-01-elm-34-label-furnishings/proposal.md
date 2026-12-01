# Proposal

## Why

A furnishing is drawn as a handful of crude boxes, so on the plan or in 3D it is not always clear
what a piece is or how big it is meant to be. Naming each piece and printing its size on the
drawing removes the guesswork.

## What Changes

- Each furnishing carries a two-line label: its `name` (or, with none, its kind spelled out), then
  its overall width × depth × height in mm.
- The plan draws that label at the furnishing's centre, always, upright whatever the rotation.
- The 3D viewer draws the same label over the furnishing, camera-facing like room labels, on the
  topmost shown storey. It has its own **Show Furniture Labels** switch and `?furniture=0|1`,
  independent of **Show Labels** (`?labels=0|1`), which keeps controlling room labels alone.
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
- `ifc-viewer`: the viewer draws furnishing labels under their own switch and URL parameter, with the
  room labels' storey rule and snapshot default.

## Impact

- `src/shared/geometry/furnishing.ts` (label text), `src/shared/render/plan.ts` and `style.ts`
  (plan label), `src/frontend/scene/labels.ts`, `context.ts` and `engine.ts` (viewer labels, a test hook and the
  switch), `src/frontend/state/store.ts` and `components/Toolbar.tsx` (the switch itself).
- Plan SVG snapshots and the plan-versus-3D comparison, which must skip label pixels, change.
- `docs/rendering.md` and `docs/modelling.md` describe labels and need a line each.
