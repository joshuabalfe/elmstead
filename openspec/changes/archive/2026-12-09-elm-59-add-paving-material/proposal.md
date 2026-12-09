# Proposal

## Why

The Elmstead rear patio is modelled as `concrete` as an interim choice: it will be paving slabs. The
schema's slab `material` only distinguishes `concrete` from `ground`, so a paved surface cannot be
shown as itself in the plan, the IFC or the viewer. A `paving` material lets the patio read
correctly everywhere it is drawn, and gives future paved areas (paths, a drive) the same vocabulary.

## What Changes

- The slab `material` enum gains `paving`, alongside `concrete` and `ground`.
- `STYLES` gains a `paving` entry: a warm stone colour, well clear (at least 0.02, in practice about
  0.16 in linear RGB) of every other entry, so the viewer's `styleOf` recognises it and does not
  mistake it for a wall or a concrete slab.
- The IFC writer gives a paving slab an `IfcSurfaceStyle` named `paving`; concrete keeps `slab` and
  ground keeps `ground`.
- The plan renderer fills a paving slab in a new plan colour, a light warm grey distinct from the
  wall, room and paper colours the plan-versus-3D comparison classifies, so the comparison skips
  it; the viewer's plan-style floor overlay uses the same fill.
- Plan style discards a paving slab's top faces like any other slab's, so its floor fill shows.
- The blueprint style gives paving the floor-slab class, like concrete and ground.
- The Elmstead patio changes from `concrete` to `paving`.
- Docs and the generated JSON Schema are updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: Slab material gains `paving`.
- `ifc-export`: Display colours gains a `paving` entry and the ground display colour requirement
  covers paving.
- `plan-rendering`: The ground floor fill requirement covers paving as a second external fill.
- `ifc-viewer`: The ground presentation requirement covers paving.

## Impact

- Schema: `src/shared/schema/schema.ts`, `schema/building.schema.json` (generated).
- Presentation tables: `src/shared/ifc/styles.ts`, `src/shared/render/style.ts`.
- Renderers: `src/shared/render/plan.ts`, `src/backend/ifc/writer.ts`, `src/frontend/scene/style.ts`,
  `src/frontend/scene/effects/blueprint-palette.ts`.
- Model: `models/elmstead/basement/patio.ts`; Elmstead plan and 3D output regenerated.
- Tests: schema, IFC, plan and viewer/blueprint coverage, plus the plan-versus-3D comparison on the
  Elmstead plan.
- No new dependencies.
