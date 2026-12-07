# Proposal

## Why

A window is more than glass in a hole. A real external sill projects from the wall, sheds water and
shapes the building's silhouette — but Elmstead records only the opening's `sillHeight`, and the IFC
writes only panes, frame and bars. IFC already has the standard `Pset_WindowCommon.HasSillExternal`
property; the model has no field to set it and the writer no geometry behind it. Adding the board
makes the 3D output read like the building and lets other IFC tools see a sill that is actually
there.

## What Changes

- Add `externalSill?: boolean` to wall windows and dormer windows. Omitted means true: every window
  gets an external sill unless it opts out with `externalSill: false`.
- Write the sill as a board in the `IfcWindow` body: 40 mm proud of the outer wall face, 30 mm
  thick, 20 mm embedded in the wall, its top level with the opening's bottom, spanning the opening
  width, in a new `sill` display colour. It sits below the opening and does not overlap the panes,
  frame or bars.
- Infer the outside face as internal doors infer inside: a room on one side means the other side is
  outside; with no room on either side, use the wall's right face; with rooms on both sides, write
  no sill.
- Write `Pset_WindowCommon` with `HasSillExternal` TRUE when the board is written and FALSE
  otherwise, as one property set per value shared by its windows through `IfcRelDefinesByProperties`.
- Extend the round-trip expected volumes by the sill's board volume for wall windows, and include
  the board in a dormer's summed volume.
- The viewer recognises the new `sill` colour and shows the board in 3D and plan style. Sill pixels
  classify as neither wall, room nor paper, so the plan-versus-3D comparison skips them. Plan
  drawings are unchanged.
- Roof windows have no sill and no `HasSillExternal` property.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: wall windows and dormer windows gain the optional `externalSill` field, default
  true.
- `model-authoring`: the `window` and `dormer` helpers record `externalSill` when given.
- `ifc-export`: the sill board in the `IfcWindow` body, the `Pset_WindowCommon.HasSillExternal`
  property, and the new `sill` display colour.
- `ifc-verification`: the round-trip expects the sill's volume for wall and dormer windows.
- `ifc-viewer`: the viewer shows the sill in a colour all but equal to the wall's, and plan style
  paints its upward faces charcoal like a wall's, so the board and the wall read as one block.

## Impact

`src/shared/schema/schema.ts`, `src/backend/model/helpers.ts`, `src/shared/geometry/window.ts`,
`src/backend/ifc/writer.ts`, `src/backend/ifc/roundtrip.ts`, `src/shared/ifc/styles.ts`, possibly
`src/shared/geometry/dormer.ts`, the generated `schema/building.schema.json`, `docs/modelling.md`,
`docs/ifc.md`, `docs/rendering.md`, and the schema, authoring, IFC, round-trip, viewer and
plan-versus-3D tests. Existing model files need no edit: every window gets the default sill, so
their IFC and 3D output change while their plan output does not.
