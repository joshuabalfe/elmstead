# Tasks

## 1. Houses 2 to 5

- [x] 1.1 In `backStreetHouse`, take whether another house follows and add the party fence on the high-y line. Add a `terracePlot(k)`
      helper for a straight plot one frontage wide and `straightHouseSizes`. Verify with `npm run check models/elmstead`.
- [x] 1.2 Add `02-culver-park` to `05-culver-park`, refer to them from `models/elmstead/index.ts`, and give house 1 its fence. Verify
      with `npm run all models/elmstead`: checks met and the IFC valid.
- [x] 1.3 Pin them in `tests/back-street.test.ts`: each plot is one frontage wide and abuts the last, the houses are copies, the fence stands on each party line
      and stops at the next extension. Verify with `npx vitest run tests/back-street.test.ts`.

## 2. The pavement

- [x] 2.1 Run the pavement's street-front strip on to the end of house 5's frontage, level with No 5, and update `tests/pavement.test.ts`.
      Verify with `npx vitest run tests/pavement.test.ts`.

## 3. Docs and pictures

- [x] 3.1 Update the "Context models" section of `docs/modelling.md` and the header of `models/elmstead/index.ts`.
- [ ] 3.2 Look at the plan and a 3D view with the `inspect-the-rendered-output` skill and put the pictures on `pr-evidence` under `pr-<n>/`.
- [x] 3.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
