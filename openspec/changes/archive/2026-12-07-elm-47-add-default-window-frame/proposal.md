# Proposal

## Why

A window component's `frame` is optional, and a window may have no component at all. Without one the
glass fills the opening, so such a window reads in the IFC, the 3D views and the plan as a bare
pane with no frame. Real windows always have a frame, and most models never specify one.

## What Changes

- Give every window a frame when its design does not specify one: a 50 mm frame, the same width all
  round, written and drawn exactly as a design's own frame is. A window with no component gets it
  as well as a window whose component has no `frame`.
- A component's own `frame` always wins; the default never overrides one.
- The default applies to wall windows, dormer windows and roof windows, in the IFC, the round-trip
  expected volumes, the plan symbols and the model checks.
- Add the "windows leave room for glass" check to windows with no design, so a window under 100 mm
  wide or high is an ERROR rather than a negative-size pane.
- No schema change and no opt-out: a frameless window is no longer expressible. A design that wants
  a different frame sets its own.
- **BREAKING (output only):** every existing model's window IFC, 3D pictures, plan symbols and plan
  snapshots change where a window had no frame. The model files and JSON are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: the default window frame when a window's design has none.
- `model-checks`: windows with no design must also leave room for the default frame's glass.
- `ifc-export`: the default frame pieces in a window's body.
- `plan-rendering`: the default frame blocks in window symbols.

## Impact

`src/shared/geometry/window.ts` (the one place the frame width is decided),
`src/backend/checks/components.ts`, `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`, and the
window, round-trip, plan, plan SVG snapshot and viewer tests. The writer, round-trip, dormer volume
and plan already call `windowDivision`, so they follow without separate edits.
