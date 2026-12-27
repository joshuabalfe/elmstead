# Tasks

## 1. The rolling flag

- [ ] 1.0 Run `npm ci` in this worktree, which has no `node_modules`. Verify with
      `npm run test:unit` passing on main's code before any change.
- [ ] 1.1 Write the failing unit tests, in `tests/rolling-door.test.ts`. Verify by running it:
      each case below fails before 1.2.
  - Schema: `rolling: true` is accepted, and rejected with `swing`, `doorway` or `sliding`.
  - Division: a 3000 × 2200 rolling door with frame 60 gives 21 slats and 20 grooves (90 mm
    slats, a 140 mm top slat) that tile 2880 × 2140, with no glazing.
  - Plan: one curtain line with two guide blocks, `data-rolling="true"`, and no arc. A hinged
    and a sliding door are unchanged.
  - IFC: `ROLLINGUP` on the door and on a wholly rolling type, and `NOTDEFINED` on a mixed type.
  - Check: a rolling door with a glazed design is an ERROR.
- [ ] 1.2 Implement each piece. Verify with `npx vitest run tests/rolling-door.test.ts` passing
      and `npm run schema` regenerating `schema/building.schema.json`.
  - `DoorSchema.rolling` and its refine.
  - The `doorDivision` slat branch.
  - `drawRollingDoor` and the wall-top gap.
  - The writer's door and door-type operations.
  - The glazing ERROR in `checkComponents`.
- [ ] 1.3 Update docs/modelling.md, docs/ifc.md and docs/rendering.md for rolling doors. Verify
      with `npm run format:check` passing.

## 2. The garage revision

- [ ] 2.1 Write `models/elmstead/revisions/garage-flat-roof.ts` as design.md says. Verify with
      `npm run check models/elmstead/revisions/garage-flat-roof.ts`: 0 errors and the expected
      diff counts.
  - Shorten the boundary wall and the fence.
  - Add the street, party and front walls, and raise the rear wall.
  - Add the floor slab and the room.
  - Add the roller door and its component.
  - Add the garden door and its steps.
  - Add the flat roof.
  - Remove the sheds, the gate and the paving.
- [ ] 2.2 Write `garage-flat-roof.constraints.ts`, removing the six shed constraints with the
      owner's reason. Verify that `check` reports no constraint errors.
- [ ] 2.3 Write `tests/elmstead-garage.test.ts`. Verify by running it: the door's rolling flag,
      size, centring and sill, the floor at street level, the walls' height, and the removals.

## 3. Verify, look, commit

- [ ] 3.1 Run `npm run all models/elmstead`, then
      `npm run all models/elmstead/revisions/garage-flat-roof.ts`. Verify that both pass the
      round-trip and IfcOpenShell checks.
- [ ] 3.2 Look, per `inspect-the-rendered-output`. Verify that the garden plan shows the curtain
      symbol, the 3D views show the slatted shutter from the street, and the Diff picture shows
      only the far end.
  - The garden storey's plan PNG.
  - The 3D street-side and garden-side views.
  - The Diff picture.
  - A `camera=` close-up of the shutter.
  - The viewer with `model=elmstead%40garage-flat-roof&diff=1`.
- [ ] 3.3 Run `npm run test:changed`, `npm run typecheck` and `npm run format`. Verify that all
      pass, and read the summary.
- [ ] 3.4 Commit on `elm-90-add-garage-roller-door`. Put the plan, 3D and Diff pictures in the PR
      description, from the `pr-evidence` branch. Verify that the PR shows them.

## Workflow follow-up

- After merge: `openspec-sync-specs`, then `openspec-archive-change`. Record the owner's garage
  decisions in project memory.
