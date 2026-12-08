# Proposal

## Why

The blueprint style's drafting grid does not behave like the grid beside it. The `ifc` style draws a
camera-following plane with an antialiased line shader, so it always reads as lines lying on the
ground: at any zoom, from any angle, converging to the horizon. The blueprint draws its grid by
ray-casting the ground plane per pixel, and three things in that implementation show up as soon as
the camera is not a comfortable three-quarter view: an angular gate switches the floor grid off as
the view lowers; a focus-radius fade cuts it off partway across the picture when zoomed in; and a
worst-axis cull stops it short of the horizon. On top of that, an upright "graph paper" plane
through the building is cross-faded in at low angles. It is screen-parallel, has no relationship to
the floor, and at grazing angles fills the frame, so the building appears to float in front of a
backdrop. A user who leans in or orbits low — exactly when a drawing needs its grid — sees it go
wrong.

## What Changes

- The blueprint's drafting grid SHALL be drawn on the ground plane only, as the `ifc` grid is. The
  upright grid behind an elevation is **removed**: a flat elevation shows plain blue paper behind
  the print.
- The grid is drawn only where the ground is seen from above, and each level's line families are
  faded by their own screen-space spacing, so receding lines dissolve while cross-wise ones stay
  crisp and the grid converges to the horizon like the `ifc` grid.
- The focus-radius fade and the low-angle gate are removed. Zooming in or lowering the camera keeps
  the floor grid.
- The per-frame traversal of the scene that found the building's centre (used only to place the
  upright plane) is removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer` — _Blueprint style_: the drafting grid is on the ground plane only, and the
  elevation scenario no longer promises a grid behind the building. _Grids lie at the ground
  level_: the blueprint's grid is drawn only where the ground is seen from above, at every camera
  height, and converges to the horizon rather than fading by where the camera looks.

## Impact

- `src/frontend/scene/effects/blueprint-pass.ts` (the composite shader's grid and the frame state)
  and `src/frontend/scene/effects/blueprint.ts` (the frame tracker).
- `tests/viewer-styles.test.ts` (the blueprint grid assertions).
- `docs/rendering.md` (the Blueprint section, and the grid notes that describe the upright plane).
- `openspec/specs/ifc-viewer/spec.md`, through this change's delta.
- No schema, CLI, IFC or rendered-PNG change: `ifc` snapshots and the plan drawings are untouched.

**Ordering note**: `elm-52-add-viewer-visual-styles` is complete and merged but has not been
archived, so the requirements this change modifies are not yet in `openspec/specs/ifc-viewer/`.
Archiving elm-52 (or syncing its delta) must happen before this change is archived, or its delta
will not apply to the main spec.