# Proposal

## Why

Exterior walls and fences — the party boundary fence, the dry stone boundary walls — all carry the
one generic wall colour, so what they are made of is invisible in the IFC, the plan and every viewer
style. The schema records no wall substance: `covering` (elm-75) names a finish on one face, not what
the wall itself is. A reader cannot tell a dry stone wall from a rendered one, or a timber fence from
a masonry wall, without opening the model source.

## What Changes

- A wall MAY name its `material`: `stone`, `brick` or `timber`. Presentation only — no geometry,
  check or constraint changes. A wall without one is exactly as before.
- Three new `STYLES` entries (`stone`, `brick`, `timber`), appended last so existing material class
  numbers are unchanged; the IFC writer gives a material wall its own surface style, flat or pitched.
- The plan drawing hatches a material wall's poché with a per-material pattern (stone cross-hatch,
  brick diagonal courses, timber vertical pales) over the charcoal base. The viewer's wall-top
  overlay keeps flat charcoal: it is flat geometry and cannot carry `url(#…)` fills.
- The viewer's `ifc` style draws procedural patterns in world space: irregular rubble courses for
  stone, regular running-bond courses for brick, vertical pales for timber.
- The Drawing styles fill each material its own tint (Wash) or grey step (Shade) with a matching
  hatch (`rubble`, `courses`, `pales`), and count material walls as cut solids for poché. A covering
  on a material wall is pushed from its hosts' shared material tint, not the generic wall's.
- Blueprint tells the materials apart by lightness steps of blue, with no pattern, as it tells every
  class apart. Sketch needs no work: ELM-87 removes it.
- The `wall` helper accepts `material`. Elmstead's three garden boundary walls name their materials
  (stone ×2, timber) and their names ("Dry stone boundary wall", "Party boundary fence", …).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: a wall may name a material (new requirement, alongside `covering`).
- `ifc-export`: a material wall is written with its own surface style colour.
- `plan-rendering`: a material wall's plan poché is hatched; the wall-top overlay stays flat.
- `ifc-viewer`: the viewer recognises the three materials and draws them per style.
- `model-authoring`: the `wall` helper can set a material.

## Impact

- `src/shared/schema/schema.ts` (+ regenerated `schema/building.schema.json`), `src/shared/ifc/styles.ts`
- `src/backend/ifc/writer.ts`, `src/backend/model/helpers.ts`
- `src/shared/render/plan.ts`
- `src/frontend/scene/style.ts`, `effects/measured.ts`, `effects/measured-palette.ts`,
  `effects/blueprint-palette.ts`
- `models/elmstead/garden.ts` (model content, not pipeline)
- Unit tests for the schema field, the writer mapping, the plan hatch and the helper; the
  plan-versus-3D comparison must still pass with hatched poché.
