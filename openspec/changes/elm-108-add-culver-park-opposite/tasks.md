# Tasks

## 1. The terrace

- [x] 1.1 Add the `culver-opposite` and `culver-opposite-far` context models, built by `context/culver-opposite.ts`, and have Elmstead refer to them in the Culver Park group. Verify with `npm run all models/elmstead`: constraints met and every IFC valid.
- [x] 1.2 Pin it in `tests/culver-opposite.test.ts`. Verify with `npx vitest run tests/culver-opposite.test.ts`.
- [x] 1.3 Document it in `docs/modelling.md`.

## 2. Check

- [x] 2.1 `npm run format`, `npm run typecheck`, `npm run test:changed` and `npx openspec validate --all`.
