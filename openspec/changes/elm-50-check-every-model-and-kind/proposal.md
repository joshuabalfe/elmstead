# Proposal

## Why

No test checks every model. The unit tests check the example cottage and Elmstead by name, with
their constraint counts written into `tests/constraints.test.ts`, and williamson-street and every
revision are checked by nothing but `npm run build`. The "every kind" tests lean on Elmstead, which
has no beams, furnishings or winders. Past the element-kind table (`kinds.ts`), each stage lists the
storey collections by hand, so a new collection that one stage forgets still compiles, and the
round trip only checks the ids its own list expects.

## What Changes

- A discovered every-model unit test: it finds every model under `models/` and every revision under
  each, at any depth, and for each one asserts that it loads, that the model checks report nothing,
  and that its constraints are all met, counting them from the report, not a literal. It also writes
  the IFC with web-ifc and runs the round trip. The hand-written per-model constraint counts and
  "accepts every example model" lists that it supersedes go.
- A one-of-every-kind test fixture, `tests/fixtures/every-kind.ts`, with an element of every storey
  and component collection and every node kind they yield. The tests that claim to cover "every
  kind" (the diff, the id walk, the expected volumes) use it instead of Elmstead.
- A cross-stage coverage test over that fixture: every element with a body appears in the IFC with
  geometry, in the round trip's expected volumes, and as a `data-id` in the plan where the plan
  draws its kind.
- A round-trip coverage pass: every model element whose kind has a body SHALL have geometry in the
  IFC. A typed table over every node kind says which kinds have a body, which are containers or
  aggregates, and which have none.
- Compile-time exhaustiveness in each stage that lists storey collections by hand: the IFC writer,
  the expected volumes, the model checks, the plan, the viewer's framing and roof ownership, and the
  ground's extent. Each gets a small table typed over every storey collection, so a new collection
  fails typecheck until every stage decides what to do with it. Behaviour is unchanged: the IFC and
  plan snapshots do not change.

## Capabilities

### New Capabilities

- `pipeline-coverage`: how the suite proves that every model in the repository passes its checks
  and constraints, and that every element kind reaches every stage of the pipeline.

### Modified Capabilities

- `ifc-verification`: the geometry round-trip also reports a model element whose kind has a body
  but which the writer wrote no geometry for, whether or not the expected volumes list it.

## Impact

- New: `tests/models.test.ts`, `tests/fixtures/every-kind.ts`, `tests/every-kind.test.ts`.
- Changed: `src/backend/ifc/roundtrip.ts` (coverage pass, expected volumes by table),
  `src/backend/ifc/writer.ts`, `src/backend/checks/model.ts`, `src/shared/render/plan.ts`,
  `src/shared/geometry/ground.ts`, `src/frontend/lib/framing.ts`, `src/frontend/lib/storeys.ts`
  (exhaustiveness tables only).
- Tests: `tests/constraints.test.ts`, `tests/checks.test.ts`, `tests/roundtrip.test.ts`,
  `tests/diff.test.ts`, `tests/ids.test.ts` lose their hand lists or move to the fixture.
- No schema change, no generated file changes, no model or constraint changes.
