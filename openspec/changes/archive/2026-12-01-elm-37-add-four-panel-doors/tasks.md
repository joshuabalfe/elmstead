# Tasks

## 1. Which doors, and the layout

- [x] 1.1 In `src/shared/geometry/door.ts` add `isInternalDoor(storey, door)` (the rooms-on-both-sides rule) with unit tests: a partition door between two rooms, an external door, a door with a room on one side only, a wall whose room outline runs to its centre line, and a left-justified wall.
- [x] 1.2 Extend `doorDivision` with a `panelled` argument returning `members` and `panels` beside `leaf` and `frame`, empty when not panelled. Unit-test that pieces never overlap, their areas add up to the leaf's, a panelled door has four panels, a door too small for its rails stays plain, and a plain call returns what it did before.

## 2. IFC and round-trip

- [x] 2.1 Give `piece()` in `src/backend/ifc/writer.ts` a depth offset, and write an internal door's leaf as framework (50 mm, `door` colour) plus panels (20 mm, centred, new `doorPanel` colour); other doors write exactly what they did. Add tests in `tests/door.test.ts`: an internal door's `IfcDoor` has four panel solids plus its framework in the two colours, and keep `doorPanel` clear of every other style in `tests/ifc.test.ts`; an external door's IFC is unchanged.
- [x] 2.2 Make `openingVolumes` in `src/backend/ifc/roundtrip.ts` use the same rule and expect framework at 50 mm plus panels at 20 mm. Test that `roundTripChecks` passes for panelled doors with and without a frame, and that a model with no internal doors produces byte-identical IFC.

## 3. Models and docs

- [x] 3.1 Run `npm run all` for Elmstead and Williamson Street and list which doors panel; verify each internal door does and each external one does not. Update any model test that counts door pieces, and verify no plan SVG snapshot changes.
- [x] 3.2 Document the rule and layout in `docs/ifc.md` (the door row) and, if it describes the 3D door, `docs/rendering.md`; in `docs/modelling.md`, note that internal doors render with panels and that nothing configures it.

## 4. Look

- [x] 4.1 With the `inspect-the-rendered-output` skill, look at a close-up of one internal door in 3D from each side (`camera=`), its storey alone, and the plan PNG unchanged. Verify the panels read as four and are recessed on both faces, and that the front door stays plain.
- [x] 4.2 Run `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`, and verify all pass.
