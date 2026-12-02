# Proposal

## Why

The model has no idea where the ground is. External ground is a convention: a negative-elevation
storey with a `material: "ground"` slab (see `docs/modelling.md#external-works`). Nothing says a
basement is below ground, so neither the IFC nor the plan drawings can say it, and a tool reading
them (Bonsai, a take-off, a code check, a person with the plan) cannot tell a basement from an
upper floor. IFC4 has standard places for this, and we write none of them:
`IfcBuilding.ElevationOfTerrain` and the `AboveGround` property of `Pset_BuildingStoreyCommon`.

## What Changes

- Add an optional `groundLevel` to the building: the level of the ground against the building, in
  mm on the same datum as storey `elevation`. **It defaults to 0 when omitted**, the building's
  zero, which by convention is the ground floor. So every building has a ground level, and no
  existing model needs editing to get one.
- Write it, always, as `IfcBuilding.ElevationOfTerrain`.
- For every storey, work out whether it is above ground, below ground or partly above, and write it
  as `AboveGround` in `Pset_BuildingStoreyCommon` (`TRUE`, `FALSE`, `UNKNOWN`).
- Show the ground level and that flag in the title block of every plan drawing.
- Draw the ground level in the 3D viewer as a thin mesh, behind a **Ground** switch and
  `?ground=0|1`, on by default in both viewer styles (`plan` and `ifc`). Outside the building it is
  fairly opaque, like ground; inside the building's footprint it stays faint, so a storey below the
  ground (a basement) still shows through.
- Set `groundLevel` on the elmstead model, whose street level is below its ground floor, and remove
  that model's external ground slab: the street stays a storey of its own (steps and railings), but
  the viewer's ground mesh now shows the ground, so the slab is not modelled. The example
  cottage and williamson-street keep the default: their ground floors are at 0 mm.
- Document the property, the default and the derived flag in the modelling, IFC and rendering docs.

**Output changes for every model.** Every IFC gains `ElevationOfTerrain` and a property set per
storey, every plan's title block gains a line, and every 3D view and snapshot shows the ground mesh
unless `?ground=0`. The JSON is unchanged for a model that omits `groundLevel`, and still valid.

Not in this change: terrain geometry (a surface on `IfcSite`, or an `IfcGeographicElement`
`TERRAIN`), using the above-ground status in the viewer (cut-away, tinting), `IfcSlabTypeEnum.BASESLAB`, footings, and a site elevation above
sea level. See design.md.

This adds a property, not an element type, so the schema's fixed set of element types is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: the building MAY carry a `groundLevel`, defaulting to 0.
- `ifc-export`: the IFC writes the ground level as `ElevationOfTerrain` and each storey's
  `AboveGround` flag.
- `plan-rendering`: each plan's title block states the ground level and the storey's flag.
- `ifc-viewer`: a thin ground mesh at the ground level, a **Ground** switch and `?ground=0|1`, and
  a rule that the mesh is inert.

## Impact

- `src/shared/schema/schema.ts`: the building gets its own schema instead of the shared
  `NamedSchema`; `schema/building.schema.json` is regenerated.
- `src/shared`: a storey's "top" rule moves here from `src/frontend/lib/storeys.ts`, and a
  storey's above-ground status is computed once, for the IFC writer and the plan renderer.
- `src/backend/ifc/writer.ts`: `ElevationOfTerrain`, and the first property set the writer emits.
- `src/shared/render/plan.ts`: the title block. The example cottage's ground-floor SVG snapshot
  changes.
- `src/frontend`: the viewer's state, toolbar and scene engine (`scene/engine.ts`, a new scene
  module for the mesh), and the viewer tests. 3D snapshots of every model gain the mesh.
- `models/elmstead`: sets `groundLevel`.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/ifc-coverage.md`, `docs/rendering.md` (also the viewer switch).
