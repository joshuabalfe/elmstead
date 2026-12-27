# Proposal

## Why

Every window today is rectangular: a square head and sill, with splayed jambs (`reveal`) the only
shape variant. The owner wants an arched head on the stairwell extension's gable window — a
semicircular or a shallower segmental arch, as suits a Victorian terrace — and the schema, IFC, plan
and viewer cannot express a curved head. Approximating one with existing types would misdescribe the
opening in the IFC and the 3D view, so the pipeline needs a real arched-head variant.

## What Changes

- A window MAY carry an `arch` of `{ rise }`: the top `rise` of its height is a circular arch spanning
  its width, springing from `height - rise`, apex at `height`. `rise = width / 2` is a full semicircle;
  a smaller `rise` is segmental. `height` stays the total height to the apex. `arch` excludes `reveal`.
  The cross-field rules are a `WindowSchema` refinement (not exported to JSON Schema; zod is authoritative).
- The window's glazing grid continues into the arch (owner's choice, 27 December 2026): the rect
  partition is **clipped to the arc**, the frame head follows the curve, and clipped piece areas are
  exact integrals under the arc — tiling without overlap for semicircular and segmental alike.
- The IFC void and filling carry the arched head via a rotated extrusion of the elevation profile
  (rectangle + arc) across the wall, keeping the 10 mm clearance; `IfcWindow.OverallHeight` is the height
  to the apex, and an arched instance's partitioning is `USERDEFINED`.
- **Coverings** follow the arch: the covering hole and head return follow the arc on a covered wall
  (the motivating gable wall has the green render covering).
- The round-trip gains arched volumes: the wall loses the opening's elevation area × thickness, the
  filling is the clipped piece areas × depth, and web-ifc's arc tessellation deficit is measured on a
  fixture (the existing full-circle machinery does not apply).
- Model checks: rise in `(0, width/2]`, every top-row pane leaves glass, the opening fits its wall **by
  its arc** (not its bounding box, so a gable peak is not false-rejected), and the springing clears the
  plan cut.
- **v1 restriction:** the springing line sits at or above the plan cut, so the plan section stays
  rectangular and the plan is unchanged. Low-sill arched windows (cut in the head) are a later extension.
- The `window()` authoring helper records `arch`. A window without `arch` is byte-identical.

## Capabilities

### New Capabilities

None. An arched head is a variant of existing window behaviour, owned by the capabilities below.

### Modified Capabilities

- `building-schema`: `Openings` gains the optional `arch` field (MODIFIED); a new `Arched heads`
  requirement gives its geometry (ADDED).
- `ifc-export`: `Walls and openings` and `Windows` carve out the arched void/filling (MODIFIED);
  `A covering is open wherever its wall is` follows the arc (MODIFIED); a new `Arched window heads`
  requirement gives the construction (ADDED).
- `ifc-verification`: a new `Arched window volumes` requirement extends the expected-volumes list with
  the arched wall subtraction, filling and measured mesh deficit (ADDED).
- `model-checks`: `Openings fit their wall` becomes arched-aware (MODIFIED); new `Arched heads leave
room for glass` and `Arched heads clear the plan cut` requirements (ADDED).
- `model-authoring`: `Opening and component helpers` records `arch` through `window()` (MODIFIED).

`plan-rendering` and `ifc-viewer` are not modified: the v1 restriction keeps the plan cut below the
arch, and the viewer renders the arch from the IFC through its existing colour recognition.

## Impact

- Schema: `src/shared/schema/schema.ts` (`ArchSchema`, `WindowSchema` refinement); regenerate
  `schema/building.schema.json`.
- Geometry: `src/shared/geometry/window.ts` (clip + integrate), `opening.ts` (arched elevation profile),
  `covering.ts` (arched hole/returns/area/volume).
- IFC: `src/backend/ifc/writer.ts` (rotated void helper, arched filling, per-instance partitioning,
  `OverallHeight`, covering); `src/backend/ifc/roundtrip.ts` (arched wall/filling volumes, mesh model).
- Checks: `src/backend/checks/` (rise range, glass in head, arched-aware fit, plan-cut clearance).
- Authoring: `src/backend/model/helpers.ts` (`WindowSize`, `window()`).
- Tests: a new arched-window fixture (semicircular, segmental, one-column, multi-row, horizontal bar in
  head, shallow head, covered wall), every-kind, plan-vs-3D, round-trip; the gable window as the example.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- No new element kind: an arched window is still a `window`.
