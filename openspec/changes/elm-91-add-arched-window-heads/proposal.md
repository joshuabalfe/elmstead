# Proposal

## Why

Every window today is rectangular: a square head and sill, with splayed jambs (`reveal`) the only
shape variant. The owner wants an arched head on the stairwell extension's gable window — a
semicircular or a shallower segmental arch, as suits a Victorian terrace — and the schema, IFC, plan
and viewer cannot express a curved head. Approximating one with existing types would misdescribe the
opening in the IFC and the 3D view, so the pipeline needs a real arched-head variant.

## What Changes

- A window MAY carry an `arch` of `{ rise }`: the top `rise` of its height is a circular arch spanning
  its width, springing from `height - rise`. `rise = width / 2` is a full semicircle; a smaller `rise`
  is a segmental arch. `height` stays the total height to the apex. `arch` excludes `reveal`.
- The window's glazing grid continues into the arch: its vertical and horizontal bars run up into the
  curved head and the panes are clipped to the arc, so the whole grid fans into the curve (owner's
  choice, 27 December 2026). The frame's head follows the arc.
- The IFC opening void and the window filling carry the arched head: the void is the elevation profile
  (rectangle below the springing line, circular arc above) extruded through the wall; the filling's
  head frame and panes follow the arc. `IfcWindow.OverallHeight` is the height to the apex.
- The model checks validate the rise (more than 0, at most half the width) and that the arched head
  still leaves glass; the opening still fits its wall by its total height.
- The plan is unchanged: the arch is above the plan cut, so an arched window draws the same plan symbol
  as a square-headed one. The 3D viewer shows the arch from the IFC, in the existing glazing and frame
  colours. A window without `arch` produces byte-identical output.

## Capabilities

### New Capabilities

None. An arched head is a variant of the existing window behaviour, owned by the capabilities below.

### Modified Capabilities

- `building-schema`: the `Openings` requirement gains the optional `arch` field (excluding `reveal`);
  a new `Arched heads` requirement gives its geometry (rise, springing line, semicircular vs segmental).
- `ifc-export`: a new `Arched window heads` requirement — the arched opening void and the arched window
  filling, with the grid clipped to the arc and the height to the apex.
- `model-checks`: a new `Arched window heads` requirement — the rise range and that the arched head
  leaves room for glass.

`plan-rendering` and `ifc-viewer` are not modified: the plan cut is below the arch and the viewer
renders the arch from the IFC through its existing window colour recognition, so neither's behaviour
changes.

## Impact

- Schema: `src/shared/schema/schema.ts` (`WindowSchema`, a new `ArchSchema`); regenerate
  `schema/building.schema.json` with `npm run schema`.
- Geometry: `src/shared/geometry/window.ts` (the division clipped to the arc, the curved head frame and
  arched panes) and `src/shared/geometry/opening.ts` (the arched elevation profile for the void).
- IFC: `src/backend/ifc/writer.ts` (`opening` void, `window` filling, arc profiles, `OverallHeight`);
  the round-trip volume check must compute the circular-segment areas exactly.
- Checks: `src/backend/checks/` (rise range, glass in the arched head).
- Tests: a new fixture carrying semicircular and segmental arched windows (and the edge cases), the
  every-kind fixture, plan-versus-3D, and the Elmstead gable window as the motivating example.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- No new element kind: an arched window is still a `window`, so the element-kind table, revisions and
  the diff take it as they take any window.
