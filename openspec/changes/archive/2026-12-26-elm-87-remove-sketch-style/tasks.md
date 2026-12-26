# Tasks

## 1. Remove the style from the viewer

- [x] 1.1 Remove `sketch` from `STYLE_IDS`, `STYLE_INFO` and `POST_PROCESSED` in `src/frontend/lib/view-style.ts` and update `tests/view-style.test.ts` to the five styles; verify `npm run test:unit -- tests/view-style.test.ts`
- [x] 1.2 Delete `src/frontend/scene/effects/sketch.ts`, `sketch-pass.ts` and `sketch-shaders.ts`, remove the `sketch` registration from `effects/index.ts`, and remove the sketch-only `NO_INK` import and marker from `src/frontend/scene/sun.ts`; update comments naming sketch in `style.ts`, `post.ts`, `engine.ts`, `store.ts` and `effects/types.ts`; verify `npm run typecheck`
- [x] 1.3 Remove the sketch cases from `tests/style-effects.test.ts`, `tests/viewer-styles.test.ts`, `tests/viewer-sun.test.ts` and `tests/viewer-ground.test.ts`, and make remaining style loops use an existing style; verify `npm run test:changed`
- [x] 1.4 Update `docs/rendering.md`, `docs/architecture.md`, `docs/modelling.md`, `docs/getting-started.md` and `.agents/skills/inspect-the-rendered-output/SKILL.md` to drop the Sketch style; verify no non-archive sketch references remain in `grep -rn -i sketch src/ tests/ docs/ .agents/skills/`

## 2. Verification

- [x] 2.1 Run `npm run format`, `npm run typecheck`, `npm run test:changed` and `npm test`, and `npx openspec validate --all`; verify all pass

## Workflow follow-up

- Open the pull request with the change number `ELM-87` and the rendered evidence required for a viewer change.
- After review and merge, sync the `ifc-viewer` spec delta and archive the change.
