# Proposal

## Why

Elmstead has an external chimney stack on its exposed end wall, rising through the gable roof above
the two chimney breasts. The breasts are already walls (`wall-breast-living` and the first-floor
breast that stacks on it), but the stack above the roof has no type: `chimneys` is the unsupported
storey field named in the schema spec, and `IfcChimney` is listed as missing in
`docs/ifc-coverage.md`. A wall or slab standing in for it would export as `IfcWall` or `IfcSlab` and
draw the wall treatment, which the schema rules say not to do when IFC4 has the right entity.

## What Changes

- Add an optional `chimneys` array to a storey. A chimney is one rectangular masonry stack: a plan
  `start` and `end` along its run, a positive `thickness` measured across the run (which side the
  body sits on is given by `justification`, as for a wall), and `bottom` and `top` heights relative
  to the storey floor. Either height may be above or below the storey, so one element can start
  inside the building and finish above the roof. It may carry a `cap` — a projecting crown whose
  upper face is `top` — and `pots`, evenly spaced along the run. It exports as `IfcChimney`.
- Add shared chimney geometry, model checks (a positive run, `top > bottom`, a cap shallower than
  the stack, and pots that fit the run), a round-trip volume check, plan drawing, viewer
  presentation, an authoring `chimney()` helper, the regenerated JSON Schema, tests and docs.
- Add one chimney to Elmstead's attic storey, centred on the gable's apex and passing through the
  roof planes, with a projecting cap and four pots and with provisional dimensions marked as
  provisional in the model, as the roof's pitch and thickness already are. This changes Elmstead's
  plan and IFC output.
- Add a committed fixture, an entry in the every-kind fixture, and the tests the pipeline expects
  for a new element kind.

Out of scope: chimney corbels, plinths and flaunching; flues, smoke tests and fireplace openings;
`IfcChimneyType`; curved, circular, tapering or corbelled stacks; masonry courses, texture and
materials; chimney breasts (already walls, unchanged); and moving or resizing any existing breast.
Elmstead's dimensions are provisional: recording owner measurements as constraints is a follow-up.

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain chimneys; new chimney shape.
- `ifc-export`: containment, names and tags, display colour, and `IfcChimney` export.
- `ifc-verification`: expected volume for a chimney.
- `ifc-viewer`: chimneys show with their storey, count in framing, and are diffed as elements.
- `model-authoring`: a `chimney` helper.
- `model-checks`: a chimney is well formed.
- `plan-rendering`: chimneys draw on the plan.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/chimney.ts`,
  `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip), `src/backend/model/` (helper
  and revisions), `src/shared/render/` (plan and styles), `src/frontend/` (framing and storey
  visibility), `models/elmstead/attic/`, `tests/fixtures/`, `schema/building.schema.json`, tests
  and docs.
- No dependencies. Models without chimneys produce byte-identical output; Elmstead gains a chimney,
  so its plan and IFC output change.
