# Tasks

## 1. The extensions and garden

- [x] 1.1 Give `backStreetHouse` the options for the extensions (two-storey width and eaves, flat or gabled roofs, a single-storey side extension, a rear single-storey one),
      the doors, the shed and the fence's end. Verify with `npm run check models/elmstead`.
- [x] 1.2 Set them for houses 2 to 5 (and the fence's end for house 1) from the owner's photo and remarks. Verify with `npm run all models/elmstead`: constraints met and
      every Culver Park IFC valid.
- [x] 1.3 Make the party fences 3 m high. Verify with `npx vitest run tests/back-street.test.ts`.
- [x] 1.4 Add `sideWallLikeRear` for Bay House's garden wall with No 6. Verify with `npx vitest run tests/terrace-houses.test.ts`.
- [x] 1.5 Pin each house in `tests/back-street.test.ts`. Verify with `npx vitest run tests/back-street.test.ts`.

## 2. Docs and pictures

- [x] 2.1 Update the "Context models" section of `docs/modelling.md` and the header comment in `models/elmstead/index.ts`.
- [x] 2.2 Look at the backs of the houses in the viewer with the `inspect-the-rendered-output` skill and put the pictures on `pr-evidence` under `pr-<n>/`.
- [x] 2.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
