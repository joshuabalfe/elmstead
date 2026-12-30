# Tasks

## 1. The terrace

- [x] 1.1 Add the three `trafalgar-road` context models (the middle run and a faded run at each end), built by `context/trafalgar-terrace.ts`, and have Elmstead refer to them. Verify with `npm run all models/elmstead`: constraints met and every IFC valid.
- [x] 1.2 Pin it in `tests/trafalgar-road.test.ts`. Verify with `npx vitest run tests/trafalgar-road.test.ts`.

## 2. The fade lines of the post-processed styles

- [x] 2.1 Fade each fading model's ink along its own line (`FadeLines` in `scene/effects/fade.ts`, used by the Blueprint and Drawing effects and passes). Verify with `npx vitest run tests/context-fade.test.ts` and by looking at the Picton Road, Culver Park and Trafalgar Road ends in `style=blueprint` and `style=drawing-wash`.

## 3. Docs and pictures

- [x] 3.1 Update the "Context models" section of `docs/modelling.md` and the header comment in `models/elmstead/index.ts`.
- [x] 3.2 Look at the terrace in the viewer with the `inspect-the-rendered-output` skill and put the pictures on `pr-evidence` under `pr-<n>/`.
- [x] 3.3 Run `npm run format`, `npm run test:changed` and `npm run typecheck`, all passing.
