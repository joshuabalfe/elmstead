# Design

## Context

`STOREY_KINDS` in `src/shared/schema/kinds.ts` is typed `satisfies { [K in StoreyArrayKey]: … }`, so
the id walk, revisions and the diff cannot miss a storey collection. Later stages list collections by
hand: `Writer.storey` in `src/backend/ifc/writer.ts`, `expectedVolumes` in
`src/backend/ifc/roundtrip.ts`, `checkModel` in `src/backend/checks/model.ts`, `makeView` and
`renderPlan` in `src/shared/render/plan.ts`, `storeyTopMm` and `buildingPlanExtent` in
`src/shared/geometry/ground.ts`, `shownPlanExtent` and `shownHeightRange` in
`src/frontend/lib/framing.ts`, and `roofPartIds` in `src/frontend/lib/storeys.ts`. Their lists differ
on purpose in places (the plan widens its sheet for railings, the viewer's overlay does not), so they
cannot simply share one list.

`roundTripChecks` only checks the ids `expectedVolumes` returns. A kind missing from both the writer
and `expectedVolumes` passes.

Model-level assertions live in pipeline test files: `constraints.test.ts` holds
`["models/elmstead", 32]`, `checks.test.ts` "accepts every example model" names two of three models.

## Goals / Non-Goals

**Goals:**

- Every model and revision checked by `npm run test:unit`, found on disk.
- A forgotten stage is a type error (collections) or a test failure (kinds), not a visual bug.
- IFC and SVG output byte-identical.

**Non-Goals:**

- Splitting `writer.ts`, `plan.ts` or `checks/model.ts`, or a uniform per-kind handler signature.
- Unifying the stages' intentional differences (centreline vs footprint, which kinds widen what).
- Fixing `shownHeightRange` leaving out wall-opening heads, stairs, railings and furnishings: another
  change owns that. Its table marks those four rows `none` with a comment, and the FRAMING test in
  `tests/framing.test.ts` fails until all four rows are rewritten when the range starts counting them.
- Moving `tests/elmstead.test.ts` or turning its numbers into constraints.

## Decisions

**Discovery.** `tests/models.test.ts` walks `models/` for folders with an `index.ts` (stopping at a
model root, as `watch` does) and then each `revisions/` beneath, recursively: a `<name>.ts` that is
not `*.constraints.ts`, or a folder with an `index.ts`. `revisionOf` and `constraintsPath` in
`src/backend/paths.ts` decide what counts, so the test agrees with the CLI. The test runs the same
steps as `npm run check` plus `writeIfc` and `roundTripChecks`, both web-ifc only, so it stays in the
unit project. IfcOpenShell validation stays in `npm run build` and `ifc-validation`. A failing model
is a model problem: the test is marked with the reason, never loosened.

**The fixture.** `tests/fixtures/every-kind.ts` is a small hand-built two-storey model, not a copy
of the cottage, so a model edit never changes it. Its test compares the kinds `idNodes` yields with
the keys of a `Record<IdNode["kind"], …>` literal, so a new kind breaks the build until the record
names it and the test until the fixture has one.

**Round-trip coverage.** `IFC_TREATMENT` in `roundtrip.ts` is typed over every `IdNode` kind:
`"body"`, `"container"` (stair, roof, storey, building, site, project: parts carry the bodies),
`"aggregate"` (truss: its members carry its Tag) or `"none"` (room footprints, recesses, components).
A door's entry is a function, because a doorway has no body. The pass reports a missing body only for
ids `expectedVolumes` does not list, so no element is reported twice.

**Exhaustiveness tables.** Each stage gets a constant typed `satisfies Record<StoreyArrayKey, …>`.
Where the stage can iterate it without changing order or output it does: `expectedVolumes` becomes a
table of per-collection functions iterated in its current order, and `checkModel` keeps its explicit
order but its checks are listed per collection in a table a test compares with the run list. Where
order is load-bearing and cross-kind (the writer: walls before openings, roofs before roof windows)
or the code is a list of spread expressions (plan, ground, framing, storeys), the table records the
decision only (not how it is carried out, which would drift) and a comment points at where it is
carried out. For the writer and the plan, the cross-stage test and the round trip's body coverage
catch an entry the code does not honour. Nothing at run time checks `GROUND_EXTENTS` or `ROOF_PARTS`:
their tables are a reminder, not a check. A follow-up makes them the code itself, as
`EXPECTED_VOLUMES` is: `roofPartIds` iterating per-collection functions, and `storeyTopMm` and
`buildingPlanExtent` iterating per-kind `top` and footprint functions, after the viewer change that
routes framing through `storeyTopMm` (#169) lands.

**Alternatives considered.** A generic stage-handler registry (rejected: openings and recesses need
the written walls, roof windows and dormers the written planes). One shared extent table (deferred:
the callers want different policies, and it risks snapshot changes).

## Risks / Trade-offs

- [The every-model test makes the unit run slower as models grow] → the IFC write and round trip run
  once per model and revision, in web-ifc; measured during implementation.
- [A table entry can claim a collection is handled when it is not] → the cross-stage test over the
  every-kind fixture checks the IFC, round trip and plan; framing and ground are covered by their
  existing tests.
- [A model or revision fails today] → it is reported as a model problem and marked in the test,
  not fixed by changing a constraint.
