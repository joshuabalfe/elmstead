# Proposal

## Why

A gabled dormer's roof stops at the back of its opening, where its eaves meet the host roof. Its
ridge is higher than its eaves, so behind the dormer a triangle above the host roof is left open:
in a side view the gable hangs in the air short of the main roof. Elmstead's attic dormers show it.
The first dormer version closed the triangle with a back wall, which ELM-41 removed; a real gabled
dormer has no back wall there, because its ridge runs on until it meets the main roof.

## What Changes

- Build a gabled dormer's roof as its two sides. Each is a slab on its own slope, extruded straight
  up so its eave stays plumb, running back from the front face until its top surface meets the host
  roof's: the ridge runs into the roof, and the back edges are the valleys.
- Let a shared prism carry an oblique extrusion direction, and let the writer put several prisms in
  one `IfcSlab`, each at its own position.
- Check that a gabled dormer's ridge meets the host roof inside the plane, so it cannot run past the
  host's ridge, and count the roof behind the opening when checking dormers and roof windows for
  overlaps.
- The dormer roof volume follows the two sides. The shed roof, the host opening, the walls and the
  window are unchanged.
- Lower Elmstead's attic dormers by 100 mm, so their ridges meet the main roof just under its
  ridge.

## Capabilities

### Modified Capabilities

- `ifc-export`: a gabled dormer roof is two sides meeting the host roof.
- `model-checks`: a gabled dormer's ridge must meet the host roof inside its plane, and its roof
  behind the opening counts in the overlap check.

## Impact

`src/shared/geometry/prism.ts`, `src/shared/geometry/dormer.ts`, `src/backend/ifc/writer.ts`,
`src/backend/checks/model.ts`, `docs/modelling.md`, the dormer and check tests, and Elmstead's attic
dormers.
