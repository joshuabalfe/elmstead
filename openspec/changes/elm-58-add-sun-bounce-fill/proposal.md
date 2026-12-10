# Proposal

## Why

With a storey hidden, the sun is blocked by the hidden floor above (ELM-56), and a shaded interior
receives only the sun rig's low ambient (`0.65`), so a cutaway floor reads almost black. Real
interiors are lifted by skylight and by light bouncing off the floor, walls and ground.

## What Changes

- With the sun on, the viewer SHALL add a shadowless bounce fill: a cool sky colour from above and
  a warm ground colour from below, as one hemisphere light.
- The fill SHALL be on in every style whenever the sun is on, and SHALL be entirely off, with the
  original lights restored, when the sun is turned off.
- The fill SHALL not cast or receive shadows: the sun remains the only shadow source, so sunlit and
  shaded faces stay distinct.
- No schema, model, IFC, plan-drawing or dependency change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: "Sun and shadows" gains the bounce fill and a scenario for a shaded interior.

## Impact

- `src/frontend/scene/sun.ts`: create, show and dispose the hemisphere light with the sun rig.
- `src/frontend/scene/engine.ts` and `src/shared/viewer-hooks.ts`: expose the fill's intensity to the
  tests.
- `tests/viewer-sun.test.ts`: cover the fill being on with the sun, off without it, and the shaded
  interior's brightness.
- `docs/rendering.md`: describe the fill in the Sun section.
