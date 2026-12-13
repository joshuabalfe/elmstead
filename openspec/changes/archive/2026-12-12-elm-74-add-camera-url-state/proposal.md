# Proposal

## Why

The viewer writes most of its state to the URL (`model`, `style`, `storeys`, `xray`, `sun`, `ground`,
…) but not the camera. `?camera=` and `?view=` are read once, when a model opens, and moving the
camera never changes them. A URL pasted to an LLM or a colleague therefore reopens the default
view, not the one that shows the problem. `?camera=` also cannot describe most views: it always
makes a perspective camera, while the corner, elevation and Top views are orthographic and an
orthographic view is set by its zoom, which the parameter has no room for. There is also no way to
switch between the two projections by hand, so a perspective close-up of an orthographic view
cannot be made.

## What Changes

- The viewer keeps `?camera=` and `?proj=` in step with the live camera, a moment after it stops
  moving, so the address bar always reproduces the view. Nothing is written in snapshot mode or in
  first-person mode.
- `?camera=px,py,pz,tx,ty,tz` gains an optional seventh value, the zoom. `?proj=ortho` makes the
  camera orthographic; without it the camera is perspective. A six-number `?camera=` keeps its
  meaning.
- A new **Orthographic** switch in the Camera section converts the current view between the two
  projections, keeping its direction, centre and framing. The camera snaps still choose their own
  projection, and the switch follows whichever projection the camera is in.
- Opening a URL with `?camera=` restores an orthographic or perspective view exactly. Choosing
  another model frames that model as before, even though the URL now carries the last camera.
- The `inspect-the-rendered-output` skill and `docs/rendering.md` say how a pasted viewer URL
  becomes a picture.

Out of scope: first-person position in the URL, a copy-link button, and any change to snapshots or
`render` output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: _Custom camera_ gains the zoom value and `?proj=`; a new requirement keeps the
  camera in the URL; a new requirement adds the Orthographic switch; _Viewer navigation_ lists the
  switch under Camera.

## Impact

- `src/frontend/scene/engine.ts` (URL writer, projection conversion, `setCamera`, the engine API),
  `src/frontend/lib/view.ts` (parse and format the camera parameter), `src/frontend/state/store.ts`,
  `src/frontend/components/Toolbar.tsx`.
- `openspec/specs/ifc-viewer/spec.md` (via the delta), `docs/rendering.md`,
  `.agents/skills/inspect-the-rendered-output/SKILL.md`.
- New unit tests for the parameter and a viewer test for the round trip and the switch. No schema,
  IFC or plan change, and no new dependency.
