# Proposal

## Why

Elmstead's rear garden is modelled as a storey of its own, with grass, soil borders, steps and a
patio, but nothing can stand on it that is alive. The schema has no vegetation: a tree stood in by
a beam, a downpipe or a furnishing would be written as the wrong IFC class (`IfcBeam`,
`IfcPipeSegment`, `IfcFurniture`) and drawn with the wrong treatment, which the schema rules say
not to do. A tree matters to a building model: it shades the garden and the windows, it can sit
beside the extension, and a plan with no trees is not a plan of the garden. IFC4 has the right
class already, `IfcGeographicElement`, which the writer uses today for the derived ground
(`TERRAIN`). IFC4 has no `VEGETATION` type (that is IFC4X3), so a tree is `USERDEFINED` with
`ObjectType` `Tree`.

## What Changes

- Add an optional `trees` array to a storey. A tree is one tree standing on its storey: a plan
  point (`at`, the centre of the trunk), an optional `elevationOffset`, a `trunkDiameter`, a
  `trunkHeight` (the clear stem), a `height` and a `canopyDiameter`. It exports as one
  `IfcGeographicElement` (`USERDEFINED`, `ObjectType` `Tree`) with a trunk and a canopy.
- Add shared geometry for the tree (a cylinder trunk and a faceted ellipsoid canopy, with exact
  volumes), model checks, round-trip volume checks, plan drawing, viewer presentation, a `tree`
  authoring helper, the regenerated JSON Schema, tests and docs.
- Show a tree on the plan as a filled trunk circle inside a dashed canopy outline, and in 3D as a
  brown trunk under a green canopy that casts a sun shadow.
- Count a tree towards the camera's framing and the ground's extent and shadow reach, but not
  towards a storey's `AboveGround` or the height its section plane must clear: a tree on a sunken
  garden does not make the garden partly above ground, and does not lift its plane clear of the
  floors above.
- Add a committed fixture with a few trees, to show them in rendered output. The example cottage
  and Elmstead are not changed.

Out of scope: shrubs, hedges, climbers, lawns and beds as plants (soil and grass are already slab
materials); species, planting dates and other botanical data; canopy shapes beyond the proof of concept's four `form`s (`round`, `conical`, `palm`,
`cordyline`; see the proof of concept in `src/shared/geometry/tree.ts`); trunks that lean or fork; tree protection zones and root areas;
distinguishing a tree from a shrub by size; checks that a tree stands clear of the building or of
another tree; and putting trees in Elmstead, which needs measured positions the owner has not
given yet and goes in a follow-up.

## Capabilities

### New Capabilities

None. The work extends the existing pipeline capabilities.

### Modified Capabilities

- `building-schema`: the fixed element set and element-kind table gain trees; a new tree shape.
- `ifc-export`: a tree is an `IfcGeographicElement` (`USERDEFINED`, `ObjectType` `Tree`), its containment, identity and
  colours, its exclusion from a storey's `AboveGround`, and its place in the derived ground.
- `ifc-verification`: the expected volume of a tree, trunk and canopy together.
- `ifc-viewer`: trees show with their storey, keep their colours in plan style, cast shadows, count
  in framing but not in the section plane's height, and are diffed as elements.
- `model-authoring`: a `tree` helper.
- `model-checks`: a tree is well formed, and its id is unique.
- `plan-rendering`: trees draw on the plan.

## Impact

- `src/shared/schema/` (schema, kinds, ids), `src/shared/geometry/` (tree geometry, `extent.ts`,
  and the ground-status and section-plane options in `ground.ts`),
  `src/backend/checks/`, `src/backend/ifc/` (writer and round-trip), `src/backend/model/` (helpers
  and revisions), `src/shared/render/` (plan and styles), `src/frontend/` (storey visibility, the section plane,
  and the blueprint palette), `tests/fixtures/`, `schema/building.schema.json`, tests and docs.
- No dependencies. Models without trees produce byte-identical output, and no existing model gains
  one, so no snapshot changes.
- PR #227 (ELM-68) adds a second per-kind palette; whichever of the two merges second adds the
  `bark` and `foliage` entries.
