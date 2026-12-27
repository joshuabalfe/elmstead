# Proposal

## Why

Elmstead's front door has a small decorative canopy: a flat moulded hood projecting from the facade
above the door and fanlight, carried on two corbels, one near the party wall and one beyond the far
jamb (owner's photo, 2026-12-27). Nothing in the schema can say it. A slab would export as
`IfcSlab` and draw the floor treatment; a roof is a storey roof with pitched planes; a beam is
structure. IFC4 has the right entity — `IfcCovering` — already used for wall coverings (ELM-75).
An optional `Door.canopy` field (the `Window.externalSill` pattern) was considered and rejected by
the owner: a canopy is a building element in its own right, not trim inside the door product, and
should carry its own GlobalId, be selectable and diffable on its own, and shelter a doorway without
belonging to it.

## What Changes

- Add an optional `canopies` array to a storey. A canopy is a flat hood on one face of a wall:
  `wallId`, `face` (`left`/`right`, looking from the wall's start towards its end), `offsetAlongWall`,
  `width`, `bottom` (its underside, relative to the storey floor), `projection` (out from the face)
  and `depth` (the fascia board's depth). It MAY carry `corbels` — two simple console brackets, one
  inset from each end: `width`, `drop` (below the underside), `projection` and `inset`. It exports
  as one `IfcCovering` (ROOFING) related to its wall by `IfcRelCoversBldgElements`, with its own id
  as `Tag`.
- Add shared canopy geometry (`src/shared/geometry/canopy.ts`), model checks (fits its wall's span,
  stands on an outside face, clears the openings and recesses on that face, corbels fit under the
  board), a round-trip volume check, plan drawing (a dashed footprint, above the cut), viewer
  presentation, an authoring `canopy()` helper, the regenerated JSON Schema, tests and docs.
- Add one canopy to Elmstead's first-floor front wall over the front door (its board top rises
  above the ground wall's top), with dimensions estimated from
  the owner's photo and marked provisional in the model, as the chimney's and roof's dimensions
  already are. This changes Elmstead's plan and IFC output.
- Add a committed fixture, an entry in the every-kind fixture, and the tests the pipeline expects
  for a new element kind.

Out of scope: moulded or stepped cornice profiles (the board is a plain box); ornate scroll corbels
(the owner chose simple consoles); more than two corbels; curved, segmental or glazed hoods;
canopies on roof windows or dormers; ties, rods and fixings; recording owner measurements as
constraints (none given yet — a follow-up).

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain canopies; new canopy shape.
- `ifc-export`: containment, names and tags, display colour, and `IfcCovering` ROOFING export.
- `ifc-verification`: expected volume for a canopy.
- `ifc-viewer`: canopies show with their storey, count in framing, and are diffed as elements.
- `model-authoring`: a `canopy` helper.
- `model-checks`: a canopy is well formed and fits its wall.
- `plan-rendering`: canopies draw on the plan.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/canopy.ts`,
  `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip), `src/backend/model/` (helper),
  `src/shared/render/` (plan and styles), `src/shared/ifc/styles.ts`, `src/frontend/` (style
  recognition, plan-style recolour, extents), `models/elmstead/first/`, `tests/fixtures/`,
  `schema/building.schema.json`, tests and docs.
- No dependencies. Models without canopies produce byte-identical output; Elmstead gains a canopy,
  so its plan and IFC output change.
