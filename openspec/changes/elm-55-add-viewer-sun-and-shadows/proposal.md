# Proposal

## Why

Every IFC the viewer shows is lit by the same fixed, shadowless scene light, so there is no way to
see how a building reads through the day. A single slider from south-east to south-west lets the
user estimate morning, midday and afternoon without needing site coordinates or a solar model, and
cast shadows make the time legible.

## What Changes

- The viewer gains a **Sun** switch and a single slider running south-east → south → south-west in
  the navigation rail. Turning it on places the sun on a fixed southern arc; the user reads the
  time of day from the slider's position.
- In the `ifc` style the sun moves a directional light and casts one shadow map: the building and
  ground receive shadows and the building casts them. The light warms and dims toward the ends of
  the arc, and the ambient is rebalanced so the shadows read.
- The sun and shadows are opt-in. With no `?sun=`, the picture, the light and the URL are exactly
  as today. `?sun=<0..1>` enables them at that position; the Sun control writes `?style=ifc` when
  it switches, so a copied link carries both and reopens sunlit, and snapshots are reproducible.
- The arc is oriented by `site.northAngle`, so south-east to south-west keeps its compass meaning
  on a turned model. The value never reads the clock: it is a pure function of the slider and the
  site's north.
- Shadow correctness: glazing does not block sunlight, the Diff ghost does not cast, geometry cut
  away by the section plane does not cast, and labels, outlines and measurement overlays neither
  cast nor receive.
- Scope is the `ifc` style only. `plan` stays deliberately flat, `blueprint` stays unlit and
  `sketch` keeps its current look; switching away from `ifc` restores today's light.
- No schema, model, IFC, plan drawing or dependency change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a new **Sun and shadows** requirement covering the control, its arc, the `?sun=`
  URL value, the style scope and the shadow rules.

## Impact

- New: `src/frontend/lib/sun.ts` (the arc, URL parsing and the orientation maths, unit-tested) and
  `src/frontend/scene/sun.ts` (the light rig, shadow camera and tile hooks).
- Changed: `src/frontend/scene/engine.ts` (create and dispose the rig, URL, style and settle-point
  wiring), `src/frontend/state/store.ts`, `src/frontend/components/Toolbar.tsx`,
  `src/frontend/lib/shortcuts.ts` and `src/frontend/hooks/useViewerShortcuts.ts` (the slider owns
  its arrow keys), and `src/shared/viewer-hooks.ts` (a test hook for the sun's state).
- Docs: `docs/architecture.md` (the new scene module) and `docs/rendering.md` (the URL table and
  the look).
- Tests: unit tests for the sun maths and URL parsing, and a browser test for the control, the URL
  and the off/on picture. No new dependency.
- Depends on the viewer styles from `elm-52-add-viewer-visual-styles` (in progress, unarchived).
  This change scopes the sun to `ifc` and does not add or change a style; archive ELM-52 first, or
  coordinate the two if the style requirements move.
- No change to the schema, models, IFC, plan SVGs or the set of 3D snapshot files; CI gains one
  viewer test group.
