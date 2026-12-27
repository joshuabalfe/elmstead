# Tasks

## 1. The shared builder and house 1

- [x] 1.1 Add `models/elmstead/context/back-street.ts`: the plot from the taper and the owner's 25.5 m, the main house
      with its gabled roof, and the rear extension with its rear gable, and one paving slab over the plot (all patio, owner). Verify with `npm run check models/elmstead`.
- [x] 1.2 Add `models/elmstead/context/01-culver-park/index.ts`, refer to it from `models/elmstead/index.ts` with
      `contextModel(...)`, and mark every guess in a comment. Verify with `npm run all models/elmstead`: constraints met and
      the IFC valid.
- [x] 1.3 Add `tests/back-street.test.ts` pinning the plot (7.4 m at Elmstead's rear wall, about 6 m at the street, 25.5 m
      long), and that the paving covers the plot and the owner's house sizes. Verify with `npx vitest run tests/back-street.test.ts`.

## 2. The pavement wraps round

- [x] 2.1 Extend `models/elmstead/context/pavement/index.ts`: past Elmstead's rear wall along the boundary at the same 800 mm, round the
      back street's corner and along house 1's front at 1300 mm, with a guard that the outline cannot fold. Verify with
      `npm run all models/elmstead` (pavement IFC valid) and a look at the corner in the viewer.
- [x] 2.2 Update `tests/pavement.test.ts` for the new outline: still 1300 mm along the front and 800 mm beside the boundary, now reaching
      the back street's front and wrapping it. Verify with `npx vitest run tests/pavement.test.ts`.

## 3. The stone boundary wall

- [x] 3.1 Add the end-side boundary wall to `backStreetHouse` for an end-of-terrace house: a long stone wall and a short pier on the boundary,
      with the gate gap between them, from Elmstead's rear wall to the extension's rear corner. Verify with `npm run all models/elmstead`
      and a look at the gate in the viewer.
- [x] 3.2 Pin it in `tests/back-street.test.ts`: two walls on the boundary, a 3 m gap between them, the pier against the extension.
      Verify with `npx vitest run tests/back-street.test.ts`.

## 4. Docs and pictures

- [x] 4.1 Name the back street in the "Context models" section of `docs/modelling.md` and the header of
      `models/elmstead/index.ts`. Verify by reading both.
- [ ] 4.2 Look at the rear and a plan view in the viewer with the `inspect-the-rendered-output` skill: the house sits in
      the plot, the gable shows at the end, the extension's gable faces Elmstead. Put the pictures on `pr-evidence` under
      `pr-<n>/`, not on the branch.
- [x] 4.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
