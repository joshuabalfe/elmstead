# Tasks

## 1. Schema field and authoring helper

- [x] 1.1 Add `ArchSchema` (`{ rise: PositiveMm }`) and a `WindowSchema` `.refine` for `rise ≤ width/2` and `arch` excluding `reveal` (the cross-field rules need the window's width, so they live on `WindowSchema`, not `ArchSchema`); regenerate `schema/building.schema.json` with `npm run schema` and note the refine is not exported to JSON Schema. Verify schema tests: rise 0 / negative / over-half fail, arch with reveal fails, arch on a door fails, valid semicircular and segmental pass.
- [x] 1.2 Add `arch` to `WindowSize` and pass it through `window()`; document the field, springing line, semicircular/segmental and the v1 plan-cut restriction in `docs/modelling.md`. Verify a helper test records `arch` and the documented example validates.

## 2. Geometry — arc, clipped grid, covering

- [ ] 2.1 Add the arc geometry (centre, radius `R = (rise² + (width/2)²)/(2·rise)`, springing at `height - rise`), an exact clipped-area integral under the arc (`arcsin` form) and a circular-segment area helper; unit-test radius, segment area and a partial-width clipped area against hand-computed values.
- [ ] 2.2 Extend `windowDivision` to clip the rect partition to the arched shape: frame head a curved band, jambs clipped at their tops, vertical head pieces arc-topped and horizontal head pieces arc-clipped at both ends. Unit-test that pieces never overlap and pane+bar+frame areas add to `width × springing + segmentArea` for semicircular, segmental, one-column, multi-row, horizontal-bar-in-head and shallow-head cases.
- [ ] 2.3 Add the arched elevation profile for the void in `src/shared/geometry/opening.ts` (rectangle to springing, arc to apex); unit-test springing/apex points and that a square window's profile is unchanged.
- [ ] 2.4 Make `coveringProfile`, `coveringBoxes`, `coveringArea` and `coveringVolume` follow the arc for an arched opening (hole top edge and head return curved); unit-test the covering hole area and volume on a covered wall against the arched void.

## 3. IFC — arched void, filling, partitioning

- [ ] 3.1 Add a rotated extrusion helper (elevation profile across `thickness + 2·OPENING_CLEARANCE`, starting 10 mm outside a face, as `pitchedWallBody` does) and write the arched void with a composite line/arc profile; verify the void's round-trip volume on the fixture.
- [ ] 3.2 Write the arched filling: arc-clipped head frame/panes/bars as extruded profiles, `IfcWindow.OverallHeight` to the apex; verify the filling's round-trip volume and that a square window's void, `piece` path and IFC are byte-identical.
- [ ] 3.3 Give an arched window instance `USERDEFINED` partitioning while its shared type keeps the design-based value (pass an arched flag to `windowPartitioning` for the instance); verify the exported instance and type on a component shared by an arched and a square window.

## 4. Volume verification

- [ ] 4.1 Edit `wallVolumes` to subtract an arched opening's elevation area × thickness and `openingVolumes` to sum the clipped piece areas; measure web-ifc's arc tessellation deficit on the fixture and set the meshed-volume model (a measured ratio or bounded band); verify a correct arch passes the round-trip and a wrong rise or depth fails.

## 5. Checks

- [ ] 5.1 Add the glass-in-head check (every top-row clipped pane has positive area; rise clears the head frame), the arched-aware wall fit (the arc lies under the wall top across the width, not the bounding box), and the plan-cut clearance (springing at/above `CUT_HEIGHT` above the storey floor); verify each errors on its bad case naming the window and passes on a valid arch, including a semicircle under a gable peak.

## 6. Fixture and the three views

- [ ] 6.1 Add `tests/fixtures/arched-windows.ts` carrying semicircular, segmental, one-column, multi-row, horizontal-bar-in-head, shallow-head and covered-wall windows; add an arched window to `tests/fixtures/every-kind.ts`; verify `tests/every-kind.test.ts` and the stage tables pass.
- [ ] 6.2 Verify the plan is unchanged under the v1 restriction (arched window's plan footprint and symbol match a square-headed one's) and `tests/plan-vs-3d*.test.ts` still compares; run the plan snapshot diff and confirm it does not move.
- [ ] 6.3 Look at the fixture with `inspect-the-rendered-output`: plan PNG, 3D PNGs in `style=ifc` and plan style, the window's storey alone, and the covered wall; confirm the arch and the covering's curved hole are right in 3D and the plan is unchanged.

## 7. Docs and integration

- [ ] 7.1 Document the arched void/filling and the measured volume handling in `docs/ifc.md`, and the unchanged plan / IFC-rendered arch in `docs/rendering.md`; verify the docs match the built fixture.
- [ ] 7.2 Run `npm run test:changed`, `npm run typecheck` and `npm run format`; verify all pass and a model with no arched windows is byte-identical to before.

## Workflow follow-up

- Apply an arch to the stairwell extension's gable window as the motivating example, once the owner picks the rise (segmental vs semicircular) — a model edit in the revision, on its own branch.
- Independent multi-reviewer review of the whole change before merge.
- After merge: sync the delta specs into `openspec/specs/` and archive the change.
