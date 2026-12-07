# Proposal

## Why

Elmstead's attic has a large exposed A-shaped collar truss: two roof rafters and a horizontal
collar at ceiling height. The schema cannot express a structural member or a truss, so an accurate
model has no place for it. Drawing it as a slab, wall or furnishing would misdescribe the building
in the IFC and the plan, and would show the wrong treatment in the viewer; the schema rules say not
to approximate an unsupported element.

## What Changes

- Add an optional `beams` array to a storey. A beam is a straight rectangular structural member at
  any angle: a plan start and end, a top-face height at each end, a horizontal width, and a depth
  square to the run. It exports as `IfcBeam`.
- Add an optional `trusses` array. A truss is an A-shaped collar truss: two top chords from the feet
  to a plan apex, and a horizontal collar at a stored height. Its three members are derived from
  the truss's values; it exports as an `IfcElementAssembly` (`TRUSS`) aggregating three
  `IfcMember`s.
- Add shared geometry for both types, model checks, round-trip volume checks, plan drawing, viewer
  presentation, authoring helpers, the regenerated JSON Schema, tests and docs.
- Add a demo collar truss in the middle of the example cottage's attic. Elmstead stays unchanged;
  the demo is there to show the new element in a real model and in the rendered output.

Out of scope: other truss types (king post, Fink, attic, scissor), columns, connections and joints,
loading and structural analysis, member schedules, roof-plane references or checks, and constraint
points on beams or trusses.

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain beams and trusses; new beam
  and truss shapes.
- `ifc-export`: containment, names and tags, display colours, and new beam and truss exports.
- `ifc-verification`: expected volumes for beams and trusses.
- `ifc-viewer`: beams and trusses show with their storey, count in framing, and are diffed as
  elements.
- `model-authoring`: `beam` and `truss` helpers.
- `model-checks`: a beam has a plan run; a truss is well formed.
- `plan-rendering`: beams and trusses draw on the plan, solid where the cut meets them and dashed
  above it.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/` (beam and truss geometry),
  `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip), `src/backend/model/`
  (helpers and revisions), `src/shared/render/` (plan and styles), `src/frontend/` (framing and
  storey visibility), `models/examples/example-cottage/`, `schema/building.schema.json`, tests and
  docs.
- No dependencies. Models without beams or trusses produce byte-identical output; the example
  cottage gains one truss, so its generated output changes.
