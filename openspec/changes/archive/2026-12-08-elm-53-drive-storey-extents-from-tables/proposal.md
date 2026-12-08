# Proposal

## Why

ELM-50 gave each pipeline stage a table typed over every storey collection, so a new collection
fails typecheck until every stage decides what to do with it. For the IFC volumes the table is the
code. For a storey's top, the ground's plan extent, the viewer's framing and its roof parts, the
table is a sentence per collection beside a hand-written list that nothing ties to it. The list can
leave a kind out while its row says it is counted, and no test notices: breaking each of those
stages during ELM-50's review failed nothing, and #169 fixed exactly that bug in the camera (it
ignored railings and furnishings). Two copies of the extent code have already drifted apart: the
ground measures beams and trusses by their end points, and the camera by their footprints.

## What Changes

- One shared table, `STOREY_EXTENTS` in `src/shared/geometry/extent.ts`, typed over every storey
  collection. Each row gives, as functions, the plan points that bound that collection's elements
  (`footprint`), the heights they reach (`top`) and their undersides (`bottom`), or `none:` and why,
  as `EXPECTED_VOLUMES` does.
- `storeyTopMm`, `buildingPlanExtent` (the ground), `shownPlanExtent` and `shownHeightRange` (the
  viewer's camera) iterate that table instead of listing collections by hand. The viewer keeps only
  its own rule on top: a storey's roofs count while they are drawn. `GROUND_EXTENTS` and `FRAMING`,
  the prose tables, go.
- `ROOF_PARTS` becomes a table of functions giving each collection's roof part ids, or `none:` and
  why, and `roofPartIds` iterates it.
- The ground measures beams and trusses by their footprints, as the camera does, so the two agree.
  For every model and revision in the repository the ground is unchanged, because no beam or
  truss reaches a bound; a beam or truss at a building's edge would now widen the ground by half its
  width.
- Tests over the every-kind fixture check each row against what the stage does, and that the ground
  and the camera agree on the extent of every model and of the fixture.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pipeline-coverage`: adds that the storey top, ground extent, camera framing and roof-part tables are the
  code that the stages run, not a record of it; the ground and the camera measure each collection
  by the same rows.

## Impact

- New: `src/shared/geometry/extent.ts`.
- Changed: `src/shared/geometry/ground.ts` (`storeyTopMm`, `buildingPlanExtent`; `GROUND_EXTENTS`
  goes), `src/frontend/lib/framing.ts` (`shownPlanExtent`, `shownHeightRange`; `FRAMING` goes),
  `src/frontend/lib/storeys.ts` (`ROOF_PARTS`, `roofPartIds`).
- Tests: new `tests/extent.test.ts` and `tests/support/models.ts` (model discovery, shared with
  `tests/models.test.ts`); `tests/framing.test.ts` (its FRAMING string test goes),
  `tests/ground-surface.test.ts` (the truss's footprint), `tests/storeys.test.ts` (ROOF_PARTS).
- Docs: `docs/development.md`'s new-element-type checklist, and `docs/rendering.md`'s sentence on
  how the framing counts a roof.
- No schema change, no model change, no generated-file change: IFC and SVG snapshots and every
  model's build output are byte-identical.
