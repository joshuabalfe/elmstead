## 1. Spike

- [x] 1.1 Write one composed IFC from the Vite plugin with the existing writer, from `out/elmstead.building.json` and two revisions' JSON, and open it in the viewer; stop and report if the writer cannot run there. Done by a throwaway `/spike.ifc` route: three revisions of Elmstead composed and written in 248 ms (545 KB) with a plain 200 from the dev server. Its list of clashes included `slab-basement` and others between `stairwell-extension` and its nested `dining-extension`; that came from passing both to the composition, which the viewer does not do (`effectiveLayers` drops a parent whose nested revision is applied). It has not been opened in the viewer yet; that is the first check of 3.2.

## 2. Composition

- [x] 2.1 Merge by top-level field in `composeRevisions` (`src/shared/diff/patch.ts`): changed fields, a wall one layer edits and another layer's opening cuts (merged geometry, no clash), equal changes, per-field clashes, changed against removed, added by two; report `fields` on each clash, and list the merged ids.
- [x] 2.2 Unit tests for each scenario in the model-diff delta, in both orders, including the Elmstead boundary, fence and gate as fixtures of their shape.

## 3. Geometry

- [x] 3.1 Add the `/composed.ifc` route to the dev and preview routes, cached on the inputs' mtimes, without the model checks (see the design's risks).
- [x] 3.2 In `planLayers` and the engine, load the composed IFC when the composition has merged ids, and let it own only those ids; fall back to the later layer, with the status line saying so, when the route is missing.
- [x] 3.3 Route and layer-plan tests, and a viewer test of the two-ends-of-one-wall scenario.

## 4. Viewer and docs

- [x] 4.1 Show fields in the clash status line, and the merged ids beside it (no tree mark for a merge: it is not a conflict).
- [x] 4.2 Update `docs/rendering.md` (done) and `docs/modelling.md` (its new "Stacking revisions" section), then run `npm run test:changed`, `npm run typecheck` and `npm run format`.
- [x] 4.3 Open the Elmstead link with `garage-simple`, `stairwell-extension`, `remove-stair-separation`, `garage-simple@pitched-roof` and `stairwell-extension@dining-extension`, take the screenshots AGENTS.md asks for, and attach them to the PR. Done on PR #312: before and after 3D views on `pr-evidence` under `pr-312/`.
