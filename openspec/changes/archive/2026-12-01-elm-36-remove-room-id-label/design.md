# Design

## Context

`roomLabels` in `src/frontend/scene/labels.ts` builds each room label from three lines: name, area
and `tag.id` at 9 px (`ROOM_LABEL.area.dy + 12`). `roomTags` in `src/shared/render/plan.ts` also
returns the id, which the plan uses for `--ids`. The test hooks report the lines drawn.

## Goals / Non-Goals

**Goals:**

- A two-line room label: name, area.

**Non-Goals:**

- No change to the plan, which keeps its `--ids` room ids.
- No new way to see a room's id in the viewer. Hover identification has no room geometry to pick,
  and adding one is a separate change.

## Decisions

- **Drop the line in `roomLabels` and keep the id in `roomTags`.** The id is still part of a
  room's tag for the plan's `--ids`; only the viewer stops drawing it. Alternative: show the id with
  **Show IDs on Hover** or `?ids=1`, to match the plan's `--ids`. Rejected: ids on hover are tied to
  the pointer and rooms have nothing to hover, so it would need its own always-on label again.
- **The test hooks keep each room's id, but not as a drawn line.** `__elmsteadRoomLabels` rows are
  `[name, area, id]` and `__elmsteadRoomLabelObjects` rows have an `id` field; the tests find a room
  by that id. The `lines` of a row report only what is drawn, name and area.
- **Remove the requirement outright**, with a migration note, rather than weaken it: nothing else
  in the spec depends on it.

## Risks / Trade-offs

- [A room can no longer be named by id from the 3D view] → The plan with `--ids`, the IFC and the
  model source still carry it; the cost is a step to the plan when editing a room.
