# Tasks

## 1. Style scaffolding and palette

- [x] 1.1 Append `measured` to `STYLE_IDS`, `STYLE_INFO` (label **Measured**, description "Ruled line-work and pale tints on cream paper") and `POST_PROCESSED` in `src/frontend/lib/view-style.ts`; verify with `npm run test:unit` that the updated exact-list tests in `tests/view-style.test.ts` pass and the five ids keep the selector order
- [x] 1.2 Create `src/frontend/scene/effects/measured-palette.ts` with the paper, background, ink, `FILLS` for every `MaterialKind` and `other`, template and paving tints, `DIFF` colours and the three line widths; verify with a unit test that every kind has a fill, all fills differ, and each fill is darker than the paper and lighter than the ink
- [x] 1.3 Create `src/frontend/scene/effects/measured.ts` returning the effect (background, `grid: false`, `patchMaterial`, `createPasses`, `dispose`) and register `measured: createMeasuredEffect` in `src/frontend/scene/effects/index.ts`; verify `tests/style-effects.test.ts` passes with the registry agreeing with `view-style.ts` and the effect honouring the `StyleEffect` contract

## 2. Ruled line-work and paper

- [x] 2.1 Create `src/frontend/scene/effects/measured-pass.ts`, modelled on `blueprint-pass.ts`: the normal/depth/class G-buffer with its texel budget and storey clipping, silhouette and crease/class-change edge detection, thin-line classes, and the composite that draws silhouettes at 3 CSS px, class changes at 1.8 CSS px and creases at 1.15 CSS px in the palette's ink; verify with the effect-contract test and a headless picture that a building's edges are ink on paper
- [x] 2.2 Draw the cream paper where no building is drawn, with deterministic fine grain and faint mottling and no vignette, and use the paper as the scene background so faded edges blend into it; verify in headless Chromium that `__elmsteadGridY()` is null in `measured`, a paper-only corner is cream and grained, and two frames of the same view are identical
- [x] 2.3 Draw the hidden lines under Transparency as dashed edges of the classes behind the shell, freed when Transparency goes off; verify by drawing the same view with Transparency on, twice, and then off again, and comparing the pictures
- [x] 2.4 Give the line-work a pen's hand: pressure and ink density varying across the sheet, and an overshoot past the corner where any drawn line ends, built from the model's own edges (`measured-stubs.ts`): edges in world space, merged into maximal lines, a stub at each end but at a shallow bend or a T-joint, 8% of the line's length up to 0.3 m, classified against the G-buffer and drawn as screen-space quads over the composite; verify in headless Chromium that lines are not wobbling or dotted, that the picture is the same twice, and that a wall's corner line runs on past it and not beside it, and with unit tests the merging, bend, T-joint and length rules
- [x] 2.5 Harden the overshoots: remove the earlier ray search with its edge and orientation passes; run each stub's line test once per frame in a classify pass instead of at each quad corner; reuse the stub buffers, growing them by doubling and freeing the old ones at once; cut a line at the near plane before taking its screen direction; dispose everything with the style; verify that the picture is unchanged by the classify pass, that a close camera keeps a long wall's stub, and that leaving the style gives every texture back

## 3. Fills, textures and the ground

- [x] 3.1 Patch every material to its flat pale tint, with a flat step lighter on up-facing faces and darker on down-facing ones, and turn non-IFC Diff colours into the palette's green, ochre and red by hue; verify in headless Chromium that a measured picture has distinct pale fills, Diff's colours are visible, and choosing `ifc` then `measured` restores the same picture
- [x] 3.2 Draw roof tile courses on upward-facing roof planes at any pitch and paving joints on near-horizontal paving faces in the fill shader, fading each family once its spacing nears a pixel, and draw no texture on walls; verify by looking at a rendered cottage from a corner and the top view, with courses on the pitched roof and no coursing on wall faces
- [x] 3.3 Leave the ground drawn in a neutral pale stone tint with its faded edge, and the **Ground** switch enabled; verify that `?ground=0` removes the ground and the `Ground` switch reads as it does in `ifc`, and that the style draws no grid at any camera height
- [x] 3.4 Light the pale tints with the opt-in sun while it is on, keeping them flat when it is off; verify in `tests/viewer-sun.test.ts` that the sun changes a measured picture, the same sun twice is identical, and the no-sun picture stays flat

## 4. Docs, tests and integration

- [x] 4.1 Update `docs/rendering.md` (the style table, the effect section, the grid paragraph and the limits/cost note) and the style sentence in `docs/getting-started.md`; verify `npm run format:check` passes and the documented `?style=measured` URL opens the style
- [x] 4.2 Extend `tests/viewer-styles.test.ts`: include `measured` in the post-processed selection, the paper check and the "no grid" check, and check that labels stay crisp over it; verify the file's group passes
- [x] 4.3 Integration: look at `measured` from the SW and top cameras, with Transparency, with the sun on, and in Diff mode, at the cottage; then run `npm run test:changed`, `npm run typecheck` and `npm run format`, and confirm all pass

## Workflow follow-up

- Put before/after pictures of the plan and the measured viewer views in the pull request description (or say what was looked at if images cannot be attached), per `AGENTS.md`.
- Archive the change once the review requirements are satisfied.
