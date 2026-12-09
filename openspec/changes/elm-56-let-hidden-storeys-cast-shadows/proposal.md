# Proposal

## Why

Hiding a storey with the storey selector or the Roof notch removes its geometry from the viewer
entirely, including from the sun's shadow map, so with the sun on, sunlight streams through the
ceiling or roof that is no longer drawn. A cutaway floor looks like an outdoor terrace instead of a
floor inside a building.

## What Changes

- A storey hidden by the storey selector or the Roof notch SHALL keep casting the sun's shadow, as
  if it were shown, while remaining invisible in every style.
- The sun SHALL use shadow-only proxy casters built from the hidden units' own item geometry. They
  SHALL NOT be drawn in any style, SHALL NOT be picked, and SHALL NOT be counted as look-alike
  overlays.
- Glazing in a hidden storey SHALL still let sunlight through, and geometry of a shown storey cut by
  the section plane SHALL still not cast.
- The proxy SHALL follow an instant floor choice and the end of an animated floor sweep, and SHALL
  be refreshed while tiles stream in, so a fresh load and a floor change draw the same picture.
- No schema, model, IFC, plan-drawing or dependency change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: "Shadow casters and receivers" changes so a hidden storey casts its full silhouette
  instead of casting nothing, and "Shadow extent follows the shown model" changes so hiding a storey
  removes it from the picture but not from the shadows.

## Impact

- `src/frontend/scene/sun.ts`: build, cache and draw the hidden units' proxy casters, and report them
  to the tests.
- `src/frontend/scene/storey-motion.ts`, `context.ts` and `engine.ts`: hand the settled storey
  selection's hidden units to the sun rig.
- `tests/viewer-sun.test.ts`: cover the hidden storey's shadow and update the storey-refresh test.
- No expected change to the schema, models, IFC, plan drawings, snapshots, styles or dependencies.
