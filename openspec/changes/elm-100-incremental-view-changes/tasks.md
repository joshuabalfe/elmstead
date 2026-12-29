## 1. Measure

- [x] 1.1 Add `scripts/bench-toggles.ts`: open a revision, flip Diff, Transparency, Furniture and the style, and print each change's time and its WebGL program, shader and buffer calls. Record the numbers before any change.

## 2. Incremental view changes

- [x] 2.1 Make `applyViewChange` take what changed and run only the matching steps (design table): Transparency refades through `dress`'s record of what it coloured; Furniture and Ground restage and redress only while Diff draws; Context applies its own change.
- [x] 2.2 Split the plan layers into a base group and a Diff group per storey, with `labels.rebuildDiff`; a Diff or category change rebuilds only the Diff groups.
- [x] 2.3 Cache `constraints.json` per model name, dropped when the session reports a rebuild of that model.
- [x] 2.4 Memoise `diffMode.refresh` on (name, JSON identity, base identity), recomputing only the statuses for the categories.

## 3. Programs

- [x] 3.1 Pool overlay materials (fills, floors, strokes, texts and their textures) by what they draw, freed with the viewer; `disposeTree` leaves them alone. Give each storey's dimensions a pool apart from its plan layers, and free the text planes a build did not use (`sweepTexts`).
- [x] 3.2 Try `renderer.debug.checkShaderErrors = import.meta.env.DEV`; keep it only if the benchmark shows it helps. Measured with the checks off on SwiftShader and on the GPU: no toggle or style switch got faster and the time spent in program status queries did not drop, so it was reverted (see the design).
- [x] 3.3 Try `renderer.compileAsync(scene, camera)` before a style switch releases its frame hold; keep it only if the benchmark shows it helps, and record why either way. Measured: it compiled programs the frame did not use (blueprint 26 → 69 links, ifc 2 → 7) and made the blueprint switch slower (359 → 632 ms), so it was left out (see the design).

## 4. Tests and docs

- [x] 4.1 A viewer test that turns each switch on and off and compares every picture with a fresh load of the same URL, and one that turns Diff on, off and on and counts no `linkProgram` the second time.
- [x] 4.2 A test that a rebuilt model's constraints are refetched after a toggle cached them.
- [x] 4.3 Run the snapshot, viewer-styles, viewer-diff\*, viewer-hot-reload tests unchanged, `npm run test:changed`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`; rerun the benchmark and record before and after in the PR.
