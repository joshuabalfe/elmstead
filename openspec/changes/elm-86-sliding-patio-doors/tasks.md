# Tasks

## 1. The sliding flag, the symbol and the operation

- [x] 1.1 Delta specs written (`building-schema`, `plan-rendering`, `ifc-export`);
      `npx openspec validate elm-86-sliding-patio-doors` passes. Approach agreed by the owner
      (sliding leaves with the panel, 23 Dec 2026).
- [x] 1.2 Failing unit tests: schema accepts `sliding: true` and rejects it with `swing` or
      `doorway`; the plan draws n leaf lines in tracks and no arc for a sliding door, and a
      swinging door's symbol is unchanged; the IFC writes `DOUBLE_DOOR_SLIDING` (a set of leaves) or `SLIDING_TO_LEFT` (one) on a
      sliding door and on a wholly sliding component's type, and a swinging door's operation is unchanged.
- [x] 1.3 Implement: `DoorSchema.sliding` (+ refine), `drawDoor`'s sliding branch, the writer's
      door and door-type operation; `npm run schema`.
- [x] 1.4 The patio set: `door-patio-room-garden`, sliding, 2800 × 2100 at sill 0, component
      `door-type-patio-slider` (frame 60, glazing columns [1,1,1,1], rows [1,1], bar 40,
      solidHeight 450); update `tests/elmstead-dining-extension.test.ts` pins (door kind,
      sliding, the 450 panel and the built leaf division; the picture window and lantern
      untouched).

## 2. Verify, look, commit

- [ ] 2.1 `npx vitest run` on the new unit file and the dining file; `npm run check` on both
      revision paths (38/38); `npm run all` on both (round-trip and IfcOpenShell volume checks).
- [ ] 2.2 Look per `inspect-the-rendered-output`: basement plan (four leaf lines, no arc),
      basement elevation close-ups in ifc and drawing-wash (450 panel, glass above), interior;
      the ground plan and lantern views unchanged.
- [ ] 2.3 `npm run test:changed`, `npm run typecheck`, `npm run format`; read the summary.
- [ ] 2.4 Commit on `elm-86-sliding-patio-doors`; note in elm-83's tasks that the patio doors
      land here. Draft PR held with the stack until the owner says push.
- [x] 2.5 Independent multi-reviewer review (ultracode) of the pipeline change and the patio
      use; fix confirmed findings. (24 Dec 2026: wf_857971e8-89a, 3 reviewers + 3 verifiers,
      3 findings all confirmed and fixed — the leaf end ticks now clamp to the track's margin
      on thin walls (unit case), and the stale bare-`SLIDING` wording is gone from the two new
      ifc-export scenarios, tasks, design, the schema comment, the writer comment and the test
      header; IFC4 has no bare SLIDING.)
- [ ] 2.6 After merge: `openspec-sync-specs` then `openspec-archive-change`; record the
      owner's decisions in project memory.
