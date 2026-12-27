# Tasks

## 1. Schema field

- [ ] 1.1 Add `ArchSchema` (`{ rise }`, positive, at most half the width) and the optional `Window.arch`, excluding `reveal` and doors; regenerate `schema/building.schema.json` with `npm run schema`. Verify with schema tests: rise 0 / negative / over-half fail, arch on a door fails, arch with reveal fails, a valid semicircular and segmental arch pass.
- [ ] 1.2 Document the `arch` field, the springing line and the semicircular/segmental distinction in `docs/modelling.md` (windows); verify the documented example validates.

## 2. Geometry — the arc and the clipped grid

- [ ] 2.1 Add the arc geometry (centre, radius `R = (rise² + (width/2)²)/(2·rise)`, springing at `height - rise`) and an exact circular-segment area helper; unit-test radius and segment area for a semicircle and a segmental arch against hand-computed values.
- [ ] 2.2 Extend `windowDivision` to clip the grid to the arc: the head frame follows the arc, panes and bars reaching into the head carry the arc clip, pieces below the springing stay rectangular. Unit-test that pane + bar + frame areas add to the opening's area (rect less the segment above the arc) for semicircular, segmental, one-column and multi-row cases.
- [ ] 2.3 Add the arched elevation profile for the void in `src/shared/geometry/opening.ts` (rectangle to the springing, arc to the apex); unit-test its springing/apex points and that a square window's profile is unchanged.

## 3. IFC — arched void and filling

- [ ] 3.1 Write the arched void as the elevation profile (composite line/arc curve) extruded through the wall thickness; verify on the fixture that the void's round-trip volume passes using the curved-shape expected-volume path (`polygonAreaRatio`).
- [ ] 3.2 Write the arched filling: the curved head frame and the clipped head panes/bars as arched-top extruded profiles, `IfcWindow.OverallHeight` to the apex; verify the filling's round-trip volume passes and a square-headed window's IFC is byte-identical.
- [ ] 3.3 Set the `IfcWindowType` partitioning for an arched grid (USERDEFINED unless a standard panel count fits); verify the exported type on the fixture.

## 4. Checks

- [ ] 4.1 Add the glass-in-head check (the top row's clipped panes have positive area above the head frame and top bar); verify it errors on a too-shallow head naming the window and passes on a valid arch, and that the wall-fit check uses the height to the apex.

## 5. Fixture and the three views

- [ ] 5.1 Add `tests/fixtures/arched-windows.ts` carrying semicircular, segmental, one-column, multi-row, narrow-head and low-sill (cut-in-head) windows; add an arched window to `tests/fixtures/every-kind.ts`; verify `tests/every-kind.test.ts` and the stage tables pass.
- [ ] 5.2 Verify the plan is unchanged: the arched window's plan footprint and symbol match a square-headed one's, and `tests/plan-vs-3d*.test.ts` still compares the storey; run the plan snapshot diff and confirm it does not move.
- [ ] 5.3 Look at the fixture with `inspect-the-rendered-output`: the plan PNG, the 3D PNGs in `style=ifc` and plan style, and the window's storey alone; confirm the arch is present and correctly coloured in 3D and the plan is unchanged.

## 6. Docs and integration

- [ ] 6.1 Document the arched void/filling and the volume handling in `docs/ifc.md`, and the unchanged plan / IFC-rendered arch in `docs/rendering.md`; verify the docs match the built fixture.
- [ ] 6.2 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and a model with no arched windows is byte-identical to before.

## Workflow follow-up

- Apply an arch to the stairwell extension's gable window as the motivating example, once the owner picks the rise (segmental vs semicircular) — a model edit in the revision, on its own branch.
- Independent multi-reviewer review of the whole change before merge.
- After merge: sync the delta specs into `openspec/specs/` and archive the change.
