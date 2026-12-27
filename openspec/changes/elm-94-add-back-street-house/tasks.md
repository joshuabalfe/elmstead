# Tasks

## 1. The shared builder and house 1

- [x] 1.1 Add `models/elmstead/context/back-street.ts`: the plot from the taper and the owner's 25.5 m, the main house
      with its gabled roof, and the rear extension with its rear gable, and one paving slab over the plot (all patio, owner). Verify with `npm run check models/elmstead`.
- [x] 1.2 Add `models/elmstead/context/back-street-1/index.ts`, refer to it from `models/elmstead/index.ts` with
      `contextModel(...)`, and mark every guess in a comment. Verify with `npm run all models/elmstead`: constraints met and
      the IFC valid.
- [x] 1.3 Add `tests/back-street.test.ts` pinning the plot (7.4 m at Elmstead's rear wall, about 6 m at the street, 25.5 m
      long), and that the paving covers the plot and the owner's house sizes. Verify with `npx vitest run tests/back-street.test.ts`.

## 2. Docs and pictures

- [x] 2.1 Name the back street in the "Context models" section of `docs/modelling.md` and the header of
      `models/elmstead/index.ts`. Verify by reading both.
- [ ] 2.2 Look at the rear and a plan view in the viewer with the `inspect-the-rendered-output` skill: the house sits in
      the plot, the gable shows at the end, the extension's gable faces Elmstead. Put the pictures on `pr-evidence` under
      `pr-<n>/`, not on the branch.
- [x] 2.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
