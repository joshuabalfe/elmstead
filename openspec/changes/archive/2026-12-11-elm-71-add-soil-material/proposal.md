# Proposal

## Why

Garden borders and planting beds are bare soil, but the slab `material` enum only distinguishes
`concrete`, `ground`, `paving` and `grass`: a soil surface can only be shown as lawn, paving or
concrete, so a border would read as one of those surfaces instead of itself. A soil surface is
still a slab — same outline, thickness and placement — with only its presentation differing, which
is exactly what `material` selects.

## What Changes

- The slab `material` enum gains `soil`, alongside `concrete`, `ground`, `paving` and `grass`.
- `STYLES` gains a `soil` entry: an earthy brown, well clear (about 0.057, in linear RGB, of the
  nearest entry, `doorPanel`; the match tolerance is 0.02) of every other entry, so the viewer's
  `styleOf` recognises it and never mistakes it for a wall, a door or a concrete slab.
- The IFC writer gives a soil slab an `IfcSurfaceStyle` named `soil`; concrete keeps `slab`,
  ground keeps `ground`, paving keeps `paving` and grass keeps `grass`.
- The plan renderer fills a soil slab in a new plan colour, a light earth brown distinct from the
  wall, room and paper colours the plan-versus-3D comparison classifies; the viewer's plan-style
  floor overlay uses the same fill.
- Plan style discards a soil slab's top faces like any other slab's, so its floor fill shows; the
  blueprint style gives soil the floor-slab class; and the sun treats a soil slab as external
  ground — it receives but does not cast.
- Docs and the generated JSON Schema are updated.
- No model changes: no Elmstead surface uses soil yet. The garden border that will use it is a
  later change, with the owner's dimensions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: Slab material gains `soil`.
- `ifc-export`: Display colours gains a `soil` entry, and the ground display colour requirement
  covers soil.
- `plan-rendering`: The ground floor fill requirement covers soil as a fourth external fill.
- `ifc-viewer`: The ground presentation requirement covers soil, and the shadow rules treat it as
  external ground.

## Impact

- Schema: `src/shared/schema/schema.ts`, `schema/building.schema.json` (generated).
- Presentation tables: `src/shared/ifc/styles.ts`, `src/shared/render/style.ts`.
- Renderers and viewer: `src/shared/render/plan.ts`, `src/backend/ifc/writer.ts`,
  `src/frontend/scene/style.ts`, `src/frontend/scene/effects/blueprint-palette.ts`,
  `src/frontend/scene/sun.ts`.
- Tests: schema, IFC styles and colours, plan fill, viewer presentation, blueprint and sun
  coverage, plus the plan-versus-3D colour classifier.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- No new dependencies.
