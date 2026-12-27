# Proposal

## Why

Elmstead's front door has a painted architrave band standing proud of the facade: about 200 mm
wide and 20 mm proud, running up both jambs from the step and across a head above the fanlight,
with no band across the threshold (owner's photo, 2026-12-27). Nothing in the schema can say it: a
recess cuts into the wall rather than standing proud, a wall covering finishes a whole face, and a
wall or slab standing in for the band would export as `IfcWall`/`IfcSlab` and draw the wall
treatment. IFC4 has the right entity — `IfcCovering` with `PredefinedType` MOLDING, the type for
architrave and trim. The owner chose a separate element (as for the canopy, ELM-89) over a
`Door.surround` field: its own GlobalId, selectable and diffable on its own.

## What Changes

- Add an optional `surrounds` array to a storey. A surround is a proud band around a rectangle on
  one face of a wall: `wallId`, `face`, `offsetAlongWall`, `width`, `sillHeight`, `height` (the inner
  rectangle), `proud` (out from the face) and `bandWidth` (the band's width). It is a U of two jambs
  and a head when `sillHeight` is 0 (a door at the floor has no threshold band), and a full ring
  otherwise. It exports as one `IfcCovering` (MOLDING) related to its wall by
  `IfcRelCoversBldgElements`, with its own id as `Tag`.
- Add shared surround geometry (`src/shared/geometry/surround.ts`), model checks (inner rectangle
  fits its wall's span, stands on an outside face, the band clears every opening and recess on that
  face), a round-trip volume check, plan drawing (jamb strips solid at the cut, head dashed above
  it), viewer presentation, an authoring `surround()` helper, the regenerated JSON Schema, tests
  and docs.
- Add one surround to Elmstead's ground storey around the front door and fanlight (inner rectangle
  the door opening's width by the fanlight head, 2600 mm), 200 mm band, 20 mm proud, marked
  provisional in the model: the owner's "about 20 × 200" from the photo, kept provisional by the
  owner's choice rather than recorded as constraints. This changes Elmstead's plan and IFC output.
- Add a committed fixture, an entry in the every-kind fixture, and the tests the pipeline expects
  for a new element kind.

Out of scope: moulded or stepped band profiles (the band is a plain box section); surrounds on
roof windows or dormers; curved heads; recording the owner's approximate dimensions as constraints
(the owner chose provisional); mitred corners beyond the plain box union.

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain surrounds; new surround shape.
- `ifc-export`: containment, names and tags, display colour, and `IfcCovering` MOLDING export.
- `ifc-verification`: expected volume for a surround.
- `ifc-viewer`: surrounds show with their storey, count in framing, and are diffed as elements.
- `model-authoring`: a `surround` helper.
- `model-checks`: a surround fits its wall and clears its openings.
- `plan-rendering`: surrounds draw on the plan.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/surround.ts`,
  `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip), `src/backend/model/` (helper),
  `src/shared/render/` (plan and styles), `src/shared/ifc/styles.ts`, `src/frontend/` (style
  recognition, extents), `models/elmstead/ground/`, `tests/fixtures/`,
  `schema/building.schema.json`, tests and docs.
- Stacked on ELM-89 (canopies): both append to the same tables; this branch carries the canopy
  entries so the two do not conflict. No dependencies. Models without surrounds produce
  byte-identical output; Elmstead gains a surround, so its plan and IFC output change.
