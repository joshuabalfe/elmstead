# Proposal

## Why

Elmstead's main staircase has no handrail, and both flights run wall-to-wall: the lower flight
between the stair spine and the party wall, the upper between the spine and the bathroom's left
wall. The only faithful handrail there is one fixed to a wall. `Railing` can already give a sloped
handrail's line, height and walking-surface offsets, but its derived geometry always includes posts
standing on that surface. Using it for the main stair would put posts on the treads, narrow the
owner's 910 mm flights and describe a free-standing rail in the IFC. ELM-12 deliberately left
wall-mounted railings out and recorded the internal main-stair handrail as a model follow-up.

## What Changes

- Add an optional `mounting` field to `Railing`, `"free-standing"` or `"wall"`. Omitting it keeps
  today's behaviour, so every existing model produces byte-identical IFC, plan and snapshots.
- A wall-mounted railing has no posts: its body is the swept rail alone. It is written as
  `IfcRailing` with `PredefinedType` `HANDRAIL`, including its level runs over a landing (a
  wall-mounted level run is still part of a handrail, not a guardrail).
- Its round-trip volume is the rail alone, and the plan draws its line without post ticks.
- The `railing()` model helper accepts `mounting`.
- Model the main staircase's handrail in `models/elmstead/ground/stair.ts` as straight wall-mounted
  runs on the spine wall: the lower flight, three level runs wrapping the spine's rear end across
  the half landing, a short transition at the foot of the upper flight, and the upper flight. The
  900 mm height is provisional (no owner measurement); the line sits 100 mm off the wall face.
  Wall brackets themselves are not modelled, like other fixings.

Out of scope: curved railings, brackets, handrails on the attic or basement stairs, and guard rails
around the first-floor stair well.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: the `Railing` shape gains optional `mounting`, and a wall-mounted railing has
  no posts.
- `model-authoring`: the `railing()` helper accepts and records `mounting`.
- `ifc-export`: a wall-mounted railing writes a rail-only body and `PredefinedType` `HANDRAIL`.
- `ifc-verification`: a wall-mounted railing's expected volume has no post volumes.
- `plan-rendering`: a wall-mounted railing draws a line without post ticks.

## Impact

- Schema: `src/shared/schema/schema.ts` and the regenerated `schema/building.schema.json`.
- Geometry: `src/shared/geometry/railing.ts` (mounting-aware posts and volume).
- Pipeline: `src/backend/model/helpers.ts`, `src/backend/ifc/writer.ts`,
  `src/backend/ifc/roundtrip.ts`, `src/shared/render/plan.ts`.
- Model: `models/elmstead/ground/stair.ts` gains six railings across two storeys;
  `models/elmstead/shared.ts` records the provisional height or inset if it is shared.
- Tests: schema, railing geometry, IFC, round-trip, plan rendering and Elmstead integration; plan
  snapshots regenerate.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- No new dependencies. Models without `mounting` stay byte-identical.
