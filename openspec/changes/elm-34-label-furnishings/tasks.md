# Tasks

## 1. Label text

- [x] 1.1 Add `furnishingLabel` to `src/shared/geometry/furnishing.ts` with a unit test for each scenario in the furnishings delta (default, named, empty name, overridden, hyphenated kind, rotation); `npm run test:fast` passes.

## 2. Plan

- [x] 2.1 Draw the label in `drawFurnishings` (`src/shared/render/plan.ts`, with its 9 px and 8 px sizes in `style.ts`), in `C.ink`, upright, with no halo, at `at`, with the `--ids` id moved below it; tests cover the plan-rendering delta scenarios, including no labels from the shared renderers and an extent equal to the bounds of the geometry and footprints; `npm run test:fast` passes.
- [x] 2.2 Add a test beside "ignores furnishing pixels" in `tests/plan-vs-3d.test.ts` that the label text colour passes `isIgnoredColour` and that the label's text node carries no stroke or backing; `plan-vs-3d` lists no bad tiles for the furnished example cottage, checked with `npm test`.
- [x] 2.3 Regenerate the plan SVG snapshots (never by hand); `npm test` passes and the diffs show only labels.

## 3. Viewer

- [x] 3.1 Add `furnishingTags(storey)` beside `roomTags`, and draw its labels in `src/frontend/scene/labels.ts` above each furnishing, in the storey's label group, with the `window.__elmsteadFurnishingLabels` hook declared in `context.ts` and reset in `engine.ts`; a viewer test (Chromium) covers labels on, a raised furnishing's label height, `?labels=0`, `?snapshot=1`, a lower storey and the same text as the plan; `npm test` passes.

## 4. Look and docs

- [x] 4.1 Render the Williamson Street and example models and inspect the plan and the viewer's top and oblique views with the inspect-the-rendered-output skill; tune the size or placement if labels collide badly, and say what is left.
- [x] 4.2 Add a line each to `docs/rendering.md` and `docs/modelling.md`; `npm run format:check` passes.
- [x] 4.3 `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.

## 5. Own switch for furnishing labels

- [ ] 5.1 Move the furnishing labels into their own group under a **Show Furniture Labels** switch: a fourth group per storey and a top-level group in `src/frontend/scene/labels.ts` (on by default, off in snapshots unless `?furniture=1`), `setFurnishingLabels`/`toggleFurnishingLabels` in `engine.ts`, a `furnishingLabels` key in `src/frontend/state/store.ts` and the switch under **Show Labels** in `components/Toolbar.tsx`; `npm run typecheck` passes.
- [ ] 5.2 Change the viewer tests in `tests/viewer-presentation.test.ts` to the new requirement: `?furniture=0`, `?labels=0` leaving furnishing labels drawn, the snapshot and `?snapshot=1&furniture=1` cases, and the two switches changing only their own labels when clicked; `npx vitest run tests/viewer-presentation.test.ts` passes.
- [ ] 5.3 Update `docs/rendering.md` (the furnishing label bullet, the URL parameters and the switch list) and the viewer's header comment in `engine.ts`; `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all` pass.
