# Tasks

## 1. The terrace

- [x] 1.1 Add the `picton-opposite` and `picton-opposite-far` context models, built by `context/picton-opposite.ts`, and have Elmstead refer to them in a group of their own. Verify with `npm run all models/elmstead`: constraints met and every IFC valid.
- [x] 1.2 Pin it in `tests/picton-opposite.test.ts` (and the group in `tests/elmstead-context-groups.test.ts`). Verify with `npx vitest run tests/picton-opposite.test.ts tests/elmstead-context-groups.test.ts`.
- [x] 1.3 Document it in `docs/modelling.md`.

## 2. Check

- [x] 2.1 `npm run format`, `npm run typecheck`, `npm run test:changed` and `npx openspec validate --all`.
