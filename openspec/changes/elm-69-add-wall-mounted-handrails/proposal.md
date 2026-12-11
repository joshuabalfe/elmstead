# Proposal

## Why

Elmstead's staircases have no handrails. The owner's are normal spindle handrails: a rail on
spindles standing on the treads and landing, wrapping each half landing. The free-standing
`Railing` already derives exactly that — a rail following the nosing line with a row of posts at
160 mm centres that read as the spindles — so the model uses it. The change also adds an optional
wall-mounted variant (`mounting: "wall"`) for railings fixed to a wall; that capability remains
available, though this handrail does not use it. ELM-12 deliberately left the wall-mounted variant
out and recorded the internal handrails as a model follow-up.

## What Changes

- Add an optional `mounting` field to `Railing`, `"free-standing"` or `"wall"`. Omitting it keeps
  today's behaviour, so every existing model produces byte-identical IFC, plan and snapshots.
- A wall-mounted railing has no posts: its body is the swept rail alone. It is written as
  `IfcRailing` with `PredefinedType` `HANDRAIL`, including its level runs over a landing (a
  wall-mounted level run is still part of a handrail, not a guardrail).
- Its round-trip volume is the rail alone, and the plan draws its line without post ticks.
- The `railing()` model helper accepts `mounting`.
- Model the main staircase's handrail in `models/elmstead/ground/stair.ts` as a free-standing
  spindle handrail, 100 mm in from the spine side of the flights: the lower flight, three level
  runs wrapping the spine's rear end across the half landing, a short transition at the foot of the
  upper flight, and the upper flight. Its derived posts are the spindles.
- Model the attic staircase's handrail in `models/elmstead/first/stair.ts` the same way, 100 mm in
  from its outer walls: the party wall up the lower flight and round the landing's north edge, the
  landing's back wall, the ensuite wall back along the landing's south edge, and the upper flight
  up to the attic landing.
- The 900 mm height is provisional (no owner measurement); each line sits 100 mm in from the wall
  or flight edge. The shared values live in `models/elmstead/shared.ts`. Wall brackets themselves
  are not modelled, like other fixings.

Out of scope: curved railings, brackets, handrails on the basement or rear-hall stairs, and guard
rails around the first-floor stair well.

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
  `models/elmstead/first/stair.ts` gains six more, the lower flight's on the first floor and the
  rest on the attic half landing; `models/elmstead/shared.ts` records the provisional height and
  inset shared by both stairs.
- Tests: schema, railing geometry, IFC, round-trip, plan rendering and Elmstead integration; plan
  snapshots regenerate.
- Docs: `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- No new dependencies. Models without `mounting` stay byte-identical.
