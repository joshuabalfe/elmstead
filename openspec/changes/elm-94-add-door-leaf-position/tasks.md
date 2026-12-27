# Tasks

## 1. Pipeline

- [x] 1.1 `Door.leafAt` and its refine in `src/shared/schema/schema.ts`, then `npm run schema`.
- [x] 1.2 `doorLeafAcross` and `DOOR_BODY_DEPTH` in `src/shared/geometry/door.ts`.
- [x] 1.3 IFC placement in `writer.ts` and the plan curtain in `plan.ts`.
- [x] 1.4 The leaf-fits ERROR in `checks/model.ts`.
- [x] 1.5 `tests/door-leaf-position.test.ts` covering:
  - the schema;
  - the geometry for every justification;
  - the IFC placement against a centred door;
  - the plan curtain either side of the middle;
  - the check.
- [x] 1.6 Docs: `modelling.md`, `ifc.md` and `rendering.md`.
- [x] 1.7 Widen to hinged and sliding doors (owner): the doorway refine, the hinge and the sliding
      band in the plan, the compass `leafAt` helper, and tests for each.

## 2. Ship

- [x] 2.1 `npm run test:changed`, `npm run typecheck`, `npm run format`.
- [x] 2.2 Draft PR `ELM-94: Add a rolling door's leaf position`. ELM-92 (#294) stacks on it and
      sets `leafAt` on the garage's roller door.
- [ ] 2.3 After merge: `openspec-sync-specs`, then `openspec-archive-change`.
