# Proposal

## Why

ELM-31 added roofs, but nothing can sit in one. Williamson Street's bathroom has a Velux-style roof
window, and its model leaves it out because the schema cannot say it. Dormers come next (ELM-33),
and they also need a hole cut in a roof plane, so this change builds that hole in a way a dormer can
reuse.

No existing element type can express a roof window:

- A `window` is hosted by a wall. Its position is `offsetAlongWall` and `sillHeight`, its glass is
  vertical, and every consumer (checks, IFC, plan, constraints, diff) measures it along its wall.
  A roof plane is not a wall: it slopes, and it has no start, end or sill.
- A roof plane cannot carry a hole at all yet.

## What Changes

- Add a third opening kind, `roofWindow`, to each storey's `openings`, beside doors and windows. A
  roof window names its host by `roofPlaneId` and MAY name a window component by `componentId`. It
  is placed and sized on the slope, in the plane's own frame (ELM-31):
  - `offsetAlongEaves`: from the eaves line's `start`, along the eaves, to the window's near edge;
  - `offsetUpSlope`: from the eaves line, up the slope and measured on it, to the window's bottom
    edge;
  - `width` along the eaves and `height` up the slope, both measured on the slope, so catalogue
    sizes (a Velux MK04 is 780 × 980) go in as they are.
- Wall-hosted code (the `wallId` readers) handles doors and windows only, through one
  `isWallOpening` narrowing, so roof windows cannot reach it by accident.
- Model checks:
  - `roofPlaneId` names a roof plane on the same storey;
  - the window fits its plane at both the underside and the top surface;
  - two roof windows on one plane do not overlap;
  - the component and glass-room checks apply to roof windows as they do to windows.
- IFC export:
  - an `IfcOpeningElement` cut square to the slope voids the roof plane's `IfcSlab`;
  - it is filled by an `IfcWindow` with `PredefinedType` `SKYLIGHT`, built from the same frame,
    pane and bar pieces as a wall window, lying in the slope with its outer face flush with the
    roof's top surface;
  - a window component used only by roof windows is written as an `IfcWindowType` `SKYLIGHT`.
- Round-trip: a roof plane loses width × height × thickness per roof window, and each roof window
  is expected to have a wall window's volume.
- Plans: roof windows are above the cut with their roof, so storey plans stay byte-identical.
- Viewer: roof windows show and hide with their roof (the `roof:<storey>` unit), keep their window
  colours, carry their own Diff status, and flying to one chooses the Roof notch when needed.
- Diff: a roof window is changed when the roof holding its plane changes.
- Constraints: roof windows are not constraint points yet; naming one is an error.
- Add a `roofWindow()` model helper.
- First use: Williamson Street's bathroom roof window. That model is on an unmerged branch with no
  roof, so this needs its model on `main` and a roof over its first storey first (see tasks).
- Regenerate the schema export and update docs and tests. Models without roof windows stay
  byte-identical.

Out of scope:

- dormers and their windows (ELM-33), which reuse the roof-plane hole built here;
- a roof opening with no filling (a plain hole or hatch);
- flashing, kerbs, blinds and opening sashes (top-hung, centre-pivot);
- roof windows as constraint points;
- drawing roof windows on a roof plan.

## Capabilities

### New Capabilities

None. Roof windows extend the existing schema, check, IFC, plan, viewer, diff and authoring
capabilities.

### Modified Capabilities

- `building-schema`: a `roofWindow` opening kind and how it is placed on its plane.
- `model-checks`: roof windows' host plane, fit and overlap, and the component and glass checks.
- `ifc-export`: the roof-plane opening, the `SKYLIGHT` window and the component type.
- `ifc-verification`: roof plane volumes less their roof windows, and roof window volumes.
- `plan-rendering`: roof windows stay off storey plans with their roof.
- `ifc-viewer`: roof windows go with their roof's visibility, Diff and fly-to.
- `model-diff`: roof changes reach their roof windows.
- `model-authoring`: the `roofWindow` helper.
- `model-constraints`: opening points name doors and windows only.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/roof.ts`.
- Every reader of an opening's `wallId`: `src/backend/checks/model.ts`, `src/backend/ifc/writer.ts`,
  `src/backend/ifc/roundtrip.ts`, `src/shared/render/plan.ts`, `src/shared/diff/index.ts`,
  `src/backend/constraints/resolve.ts`, `src/frontend/scene/labels.ts`, `src/backend/model/helpers.ts`.
- The viewer's roof units, Diff and fly-to (`src/frontend/lib/storeys.ts`, `storey-motion.ts`,
  `engine.ts`, `lib/diff.ts`).
- `schema/building.schema.json` (regenerated), docs, tests, and the Williamson Street model.
