# Tasks

## 1. Label text

- [ ] 1.1 Add `furnishingLabel` to `src/shared/geometry/furnishing.ts` with a unit test for each scenario in the furnishings delta (default, named, overridden, hyphenated kind, rotation); `npm run test:fast` passes.

## 2. Plan

- [ ] 2.1 Draw the label in `drawFurnishings` (`src/shared/render/plan.ts`, with its font size in `style.ts`), upright, haloed, at `at`, with the `--ids` id moved below it; tests cover the plan-rendering delta scenarios, including no labels from the shared renderers and an unchanged extent; `npm run test:fast` passes.
- [ ] 2.2 Make the plan-versus-3D comparison skip label pixels; its test lists no bad tiles for a furnished model, checked with `npm test`.
- [ ] 2.3 Regenerate the plan SVG snapshots (never by hand); `npm test` passes and the diffs show only labels.

## 3. Viewer

- [ ] 3.1 Add `furnishingTags(storey)` beside `roomTags`, and draw its labels in `src/frontend/scene/labels.ts` above each furnishing, in the storey's label group, with the `window.__elmsteadFurnishingLabels` hook declared in `context.ts` and reset in `engine.ts`; a viewer test (Chromium) covers labels on, `?labels=0`, `?snapshot=1`, a lower storey and the same text as the plan; `npm test` passes.

## 4. Look and docs

- [ ] 4.1 Render the Williamson Street and example models and inspect the plan and the viewer's top and oblique views with the inspect-the-rendered-output skill; tune the size or placement if labels collide badly, and say what is left.
- [ ] 4.2 Add a line each to `docs/rendering.md` and `docs/modelling.md`; `npm run format:check` passes.
- [ ] 4.3 `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.
