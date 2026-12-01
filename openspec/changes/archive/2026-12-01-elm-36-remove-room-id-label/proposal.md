# Proposal

## Why

Every room label in the viewer carries a third line, the room's model id (`room-kitchen`), under
its name and area. It was added so a room could be referenced by id although rooms have no
pickable geometry, but it crowds the labels, especially now that room and furnishing labels are
billboards that show past walls, and the plan already shows ids on request.

## What Changes

- The viewer's room labels show the room's name and area only. The id line is removed.
- The "Room id in room labels" requirement is removed.
- Where a room's id can still be read is unchanged: the plan with `--ids` draws it in red, the IFC
  carries it as the `IfcSpace` `Name`, and the model code is the source of truth.
- Not changed: the plan's room labels, ids on the plan, hover identification of walls, doors and
  other pickable elements, the schema, the IFC and the models.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the "Room id in room labels" requirement is removed.

## Impact

- `src/frontend/scene/labels.ts` (the third line and the hook's `lines`), a comment in
  `engine.ts`.
- `tests/viewer-identify.test.ts` ("includes the room id in each room label") and its header
  comment, and `tests/viewer-presentation.test.ts` where it reads the room label's lines.
- `docs/getting-started.md` and `docs/rendering.md` say room labels carry the id.
- Rooms cannot be identified by id from the 3D view any more; this is the one thing lost.
