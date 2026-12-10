# Proposal

## Why

Elmstead's rear garden is a lawn, but its slab is `material: "ground"`, which every presentation
paints as generic dark-grey external ground: the plan fills it dark grey, the IFC gives it the
ground colour, and the viewer shows neither grass nor lawn. The schema's slab `material` only
distinguishes `concrete`, `ground` and `paving`, so a grassed surface cannot be shown as itself
anywhere. A grass surface is still a slab: same outline, thickness and placement, with only its
presentation differing, which is exactly what `material` selects.

## What Changes

- The slab `material` enum gains `grass`, alongside `concrete`, `ground` and `paving`.
- `STYLES` gains a `grass` entry: a lawn green, well clear (at least 0.02, in practice about 0.17 in
  linear RGB) of every other entry, so the viewer's `styleOf` recognises it and never mistakes it
  for a wall, a stair, a concrete slab or ground.
- The IFC writer gives a grass slab an `IfcSurfaceStyle` named `grass`; concrete keeps `slab`,
  ground keeps `ground` and paving keeps `paving`.
- The plan renderer fills a grass slab in a new plan colour, a light lawn green distinct from the
  wall, room and paper colours the plan-versus-3D comparison classifies; the viewer's plan-style
  floor overlay uses the same fill.
- Plan style discards a grass slab's top faces like any other slab's, so its floor fill shows; the
  blueprint style gives grass the floor-slab class.
- The Elmstead rear garden changes from `ground` to `grass`.
- Docs and the generated JSON Schema are updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: Slab material gains `grass`.
- `ifc-export`: Display colours gains a `grass` entry, and the ground display colour requirement
  covers grass.
- `plan-rendering`: The ground floor fill requirement covers grass as a third external fill.
- `ifc-viewer`: The ground presentation requirement covers grass.

## Impact

- Schema: `src/shared/schema/schema.ts`, `schema/building.schema.json` (generated).
- Presentation tables: `src/shared/ifc/styles.ts`, `src/shared/render/style.ts`.
- Renderers: `src/shared/render/plan.ts`, `src/backend/ifc/writer.ts`, `src/frontend/scene/style.ts`,
  `src/frontend/scene/effects/blueprint-palette.ts`.
- Model: `models/elmstead/garden.ts`; Elmstead plan and 3D output regenerated.
- Tests: schema, IFC, plan, viewer presentation and blueprint coverage, plus the plan-versus-3D
  colour classifier.
- No new dependencies.
