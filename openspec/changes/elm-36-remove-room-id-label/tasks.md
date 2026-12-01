# Tasks

## 1. Remove the id line

- [ ] 1.1 Drop the id line from `roomLabels` in `src/frontend/scene/labels.ts`, so a room label is name and area, and make the room hook's `lines` report only those two; `npm run typecheck` passes.
- [ ] 1.2 Replace "includes the room id in each room label" in `tests/viewer-identify.test.ts` with a test that each room label's drawn lines are its name and area and that the room's id is still in the hook row, and update that file's header comment and `tests/viewer-presentation.test.ts` where it reads a room label's lines; `npx vitest run tests/viewer-identify.test.ts tests/viewer-presentation.test.ts` passes.

## 2. Docs

- [ ] 2.1 Reword the room-label sentence in `docs/getting-started.md`, the room-label bullet in `docs/rendering.md` and the `engine.ts` header comment so none say a room label carries its id, and say where ids can be read; `npm run format:check` passes.
- [ ] 2.2 Look at the furnished cottage's SW and top views in the viewer before and after, with the `inspect-the-rendered-output` skill, and say what you saw in the PR description; then `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.
