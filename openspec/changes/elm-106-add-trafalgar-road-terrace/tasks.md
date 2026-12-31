# Tasks

## 1. The terrace

- [x] 1.1 Add the three `trafalgar-road` context models (the middle run and a faded run at each end), built by `context/trafalgar-terrace.ts`, and have Elmstead refer to them. Verify with `npm run all models/elmstead`: constraints met and every IFC valid.
- [x] 1.2 Pin it in `tests/trafalgar-road.test.ts`. Verify with `npx vitest run tests/trafalgar-road.test.ts`.

- [x] 1.3 Stand each Culver Park and Picton Road house's main walls and roof a 5 mm verge in from its party walls, so neighbouring roofs show a thin line between them. Verify with `npx vitest run tests/back-street.test.ts`.

- [x] 1.4 Give each Trafalgar Road house a 20 m garden (a grass slab) with a 1.8 m fence along each party line. Verify with `npx vitest run tests/trafalgar-road.test.ts`.

- [x] 1.5 Draw no edge where a fading model meets the one it fades away from (a fading model's classes differ from its neighbour's only by the fade offset): the Blueprint and Drawing passes compare base classes. Verify by looking at a run join in `style=drawing-wash`.

- [x] 1.6 Thin a fading model's ink with the square of its fade. Verify by looking at the fading runs in `style=drawing-wash`.

- [x] 1.7 Keep the context models' line weight as it was (no lighter ground line or ink): a lighter one was tried and taken out again.

- [x] 1.8 Rule the context models' ground line round the merged outline of the solid and fading models, fading along each fading model's fade line (`GroundLine.setFades`, `GroundContext.outline`). Verify with `npx vitest run tests/context-fade.test.ts` and by looking at the fade-outs in `style=drawing-wash`.

- [x] 1.9 Give the No 6 placeholder a plain lawn behind it, so No 5's garden carries on into the fade-out. Verify with `npx vitest run tests/terrace-houses.test.ts`.

- [x] 1.10 Review fixes: an extension keeps its own west wall beside a lower neighbour's, the ground line is not ruled twice round the building and shares the ink's limit on fade lines, and the new fields and fades are tested. Verify with `npx vitest run tests/context-fade.test.ts tests/trafalgar-road.test.ts`.

## 2. Docs and pictures

- [x] 2.1 Update the "Context models" section of `docs/modelling.md` and the header comment in `models/elmstead/index.ts`.
- [x] 2.2 Look at the terrace in the viewer with the `inspect-the-rendered-output` skill and put the pictures on `pr-evidence` under `pr-<n>/`.
- [x] 2.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
