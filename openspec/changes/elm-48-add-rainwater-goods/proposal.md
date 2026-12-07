# Proposal

## Why

Elmstead drains its roof through an integral gutter behind the front parapet. The gutter empties
through a small hole in the parapet wall beside the front door and runs down a drainpipe. The
schema cannot express any of it: `attic/roof.ts` notes "the gutter itself is out of scope", the
modelling docs list gutters as "not modelled yet", and there are no pipe or distribution elements
in the IFC. A wall, beam or furnishing standing in for a gutter or pipe would write the wrong IFC
class (`IfcWall`, `IfcBeam`, `IfcFurniture`) and draw the wrong treatment, which the schema rules
say not to do.

## What Changes

- Add an optional `gutters` array to a storey. A gutter is a straight open channel with a
  rectangular section: a plan start and end, the height of its underside at each end (so it has a
  fall), an outside `width` and `depth`, and a wall `thickness`. It drains to its `end`. It exports
  as `IfcPipeSegment` `GUTTER`.
- Add an optional `downpipes` array to a storey. A downpipe is a vertical round tube: a plan
  position, a top and a bottom height, an outside `diameter` and a wall `thickness`. It exports as
  `IfcPipeSegment` `RIGIDSEGMENT`.
- Tie them to the wall hole with an optional `outletId` on each: the id of an unfilled wall opening
  (a `doorway`) that the gutter drains through and the downpipe collects from. The checks report a
  reference that does not resolve or does not line up.
- Let a `doorway` sit above the floor. The schema already allows `doorway: true` with a
  `sillHeight`; only the `doorway()` helper pins it to 0. The helper gains an optional sill height.
  No schema change is needed for the hole.
- Add shared geometry for both types, model checks, round-trip volume checks, plan drawing, viewer
  presentation, authoring helpers, the regenerated JSON Schema, tests and docs.
- Add a committed fixture with a parapet, a gutter, a hole and a downpipe, to show the elements in
  rendered output, and add demo eaves gutters and downpipes to the example cottage, as the beams
  and trusses change did with a truss. Elmstead's own model is not changed: it needs measurements
  the owner has not given yet, and goes in a follow-up that records them as constraints.

Out of scope: bends, offsets, hopper heads, shoes and other fittings; downpipes that are not
vertical; branches, joints between gutters and gutter profiles other than a rectangular channel
(half-round, ogee); `IfcDistributionPort`, `IfcRelConnectsPorts` and `IfcDistributionSystem`;
rainfall or flow calculation; a check that the gutter sits inside a parapet or meets a roof plane
(heights are explicit, as for beams); and changing Elmstead's model.

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain gutters and downpipes; new
  gutter and downpipe shapes.
- `ifc-export`: containment, names and tags, display colours, and new gutter and downpipe exports.
- `ifc-verification`: expected volumes for gutters and downpipes.
- `ifc-viewer`: gutters and downpipes show with their storey, count in framing, and are diffed as
  elements.
- `model-authoring`: `gutter` and `downpipe` helpers, and a sill height on `doorway`.
- `model-checks`: a gutter and a downpipe are well formed, and their `outletId` lines up.
- `plan-rendering`: gutters and downpipes draw on the plan.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/` (gutter and downpipe
  geometry), `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip),
  `src/backend/model/` (helpers and revisions), `src/shared/render/` (plan and styles),
  `src/frontend/` (framing and storey visibility), `tests/fixtures/`,
  `schema/building.schema.json`, tests and docs.
- No dependencies. Models without gutters or downpipes produce byte-identical output; the example
  cottage gains gutters and downpipes, so its generated output changes.
