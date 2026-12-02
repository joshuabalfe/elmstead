# Proposal

## Why

Elmstead's attic has a finished floor, a gable roof and a stair, but no way to light or ventilate it:
a window in a sloping roof plane already exists as a `roofWindow` (ELM-32), and a dormer window —
a vertical window in a projecting dormer — cannot be said at all. The attic layout is still with the
owner, but every attic plan that gives the floor usable rooms needs dormers on at least one slope.

No existing type can express a dormer:

- A `window` is hosted by a wall and placed by `offsetAlongWall` and `sillHeight` from the storey
  floor. A dormer's front wall is placed and sized by its host roof plane, and the window is in the
  front of a projecting structure.
- A `wall` always starts at the storey floor: it has a `height` or a top `profile`, never a base. A
  dormer's front wall runs from the storey floor to its eave; its cheeks start on the roof's top
  surface, which rises along the slope, and its rear is open to the attic.
- A `roofWindow` is a glazing unit lying in a plane. It has no vertical front wall, cheeks or
  dormer roof, and its cut is exactly the window's rectangle, filled by the window.
- A roof plane's only cut today is a roof window's rectangle, which the window fills. Nothing can
  cut a larger opening with no filling, and nothing can place vertical walls and its own roof
  around it.
- Composing a dormer from a wall, a roof and a hole would need a wall base, a roof-plane void and
  hand-aligned parts. The parts are one geometric element in every view, so the schema says it
  once.

## What Changes

- Add a `dormers` collection to each storey, beside `roofs`, and a `Dormer` value. A dormer names
  its host roof plane by `roofPlaneId` and is placed in that plane's frame (as a roof window is):
  - `offsetAlongEaves` and `offsetUpSlope`: the front wall's outer face, along the eaves from the
    eaves line's `start`, and up the slope to the roof's top surface;
  - `width` across the eaves and `depth` up the slope: the outside width and the size of the
    opening cut in the roof;
  - `frontHeight`: the front wall's eaves above the host roof's top surface at the front face;
  - `wallThickness` and `roofThickness`;
  - `roof`: `{ kind: "shed", pitch }` or `{ kind: "gabled", pitch }`;
  - `window`: a centred window with `width`, `height`, `sillHeight` and an optional `componentId`.
- Derive the dormer's parts from that value, not store them: a front wall containing the window,
  two cheeks, the dormer roof, and a rectangular opening in the host roof plane. The dormer's roof
  meets the host roof at its back, so the dormer runs into the roof with no back wall and is open
  to the attic. Derived part ids extend the dormer's id (`<id>#front`, `<id>#cheek-start`,
  `<id>#cheek-end`, `<id>#roof`, `<id>#window`), so they cannot collide with model ids.
- Model checks:
  - `roofPlaneId` names a roof plane on the same storey;
  - the dormer's opening fits the plane at both the underside and the top surface;
  - the lowest edge of the dormer roof at its back meets the host roof's top surface there, so the
    dormer runs into the roof and its rear is open;
  - the window fits the front wall, with room for glass, like a wall window;
  - dormers, and dormers and roof windows, on one plane do not overlap.
- IFC export:
  - an `IfcBuildingElementProxy` for the dormer, contained in the storey, aggregating its parts;
  - the host plane is voided by an `IfcOpeningElement` with no filling, reusing the roof-window
    opening;
  - the front wall and cheeks are `IfcWall`s, the dormer roof an `IfcSlab` `ROOF`,
    the window an `IfcWindow` `WINDOW` filling an opening in the front wall;
  - every part carries the dormer's `Tag`, so the viewer and the diff treat the dormer as one
    element, while each part keeps a derived, stable GlobalId.
- Round-trip: the host plane loses `width × depth × thickness` per dormer, and the dormer's parts
  (front wall, cheeks, roof and window) are expected to add up to the volume the shared geometry
  computes.
- Plans: a dormer draws as an indication on its storey's plan — its roof opening, front wall and
  window — so an attic plan shows where its dormers are, without widening the plan's extent.
- Viewer: a dormer's walls and window belong to its storey's unit, so they show on the attic notch,
  while its roof slab belongs to the host roof's `roof:<storey>` unit and shows with the roof. The
  parts keep the wall, roof, glazing and frame colours, carry the dormer's Diff status, and fly to
  its geometry. The walls count towards the storey's height and the roof towards the roof's.
- Diff: a dormer is changed when the roof holding its plane changes, or its window component does.
- Constraints: dormers are not constraint points yet; naming one is an error.
- Add a `dormer()` model helper.
- First use: the example cottage gains an attic under a gable roof, with a matching gabled dormer
  over each front room. Elmstead's attic stays unplaced until the owner's attic plan arrives.
- Regenerate the schema export and update docs and tests. Models without dormers stay
  byte-identical.

Out of scope:

- extending the attic floor into the dormer, or a dormer on a flat roof;
- windows in the gable triangle above the front eaves, and off-centre windows;
- dormer roofs that die into the host roof along a mitred or curved intersection beyond the straight
  back edge where the roof meets the host top;
- holes in a roof plane that are not rectangles (a gabled dormer's hole stays the full rectangle,
  and its rear gable is open above the host roof);
- dormers spanning a ridge, sitting on a hip, or crossing two planes;
- more than one dormer roof form on one dormer;
- chimneys, flashing, kerbs, blinds and sashes;
- dormers as constraint points;
- a fully detailed dormer plan (its cheeks, rear opening, roof lines and dimensions).

## Capabilities

### New Capabilities

None. Dormers extend the existing schema, check, IFC, plan, viewer, diff and authoring
capabilities.

### Modified Capabilities

- `building-schema`: the `dormers` storey collection, the `Dormer` shape and its derived parts, and
  the element-kind table.
- `model-checks`: a dormer's host, fit, roof-to-host meeting at the back and overlap, and its
  window's fit.
- `ifc-export`: the dormer proxy, its front wall and cheeks, roof and window, the
  host-plane opening, and the window type.
- `ifc-verification`: a host plane's volume less its dormers, and a dormer's parts.
- `plan-rendering`: dormers stay off storey plans with their roof.
- `ifc-viewer`: dormer walls with the storey, dormer roof with the roof, Diff status, framing and fly-to.
- `model-diff`: roof changes reach their dormers.
- `model-authoring`: the `dormer` helper.
- `model-constraints`: dormers are not opening points.

## Impact

- `src/shared/schema/` (schema, kinds, ids, openings), `src/shared/geometry/dormer.ts` (new),
  `src/shared/geometry/roof.ts` (shared plane-frame helpers).
- Checks: `src/backend/checks/model.ts`.
- IFC: `src/backend/ifc/writer.ts`, `src/backend/ifc/roundtrip.ts`, `src/shared/ifc/styles.ts`.
- Plan: `src/shared/render/plan.ts`, `src/shared/render/style.ts`.
- Viewer: `src/frontend/lib/storeys.ts`, `src/frontend/lib/diff.ts`,
  `src/frontend/scene/*` (units, bounds, fly-to).
- Diff: `src/shared/diff/index.ts` and `src/backend/model/revise.ts`.
- Authoring: `src/backend/model/helpers.ts`.
- `schema/building.schema.json` (regenerated), docs, tests, and the example cottage's attic.
