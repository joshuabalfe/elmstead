## 1. Spike

- [ ] 1.1 Write one composed IFC from the Vite plugin with the existing writer, from `out/elmstead.building.json` and two revisions' JSON, and open it in the viewer; stop and report if the writer cannot run there.

## 2. Composition

- [ ] 2.1 Merge by top-level field in `composeRevisions` (`src/shared/diff/patch.ts`): changed fields, equal changes, per-field clashes, changed against removed, added by two; report `fields` on each clash, and list the merged ids.
- [ ] 2.2 Unit tests for each scenario in the model-diff delta, in both orders, including the Elmstead boundary, fence and gate as fixtures of their shape.

## 3. Geometry

- [ ] 3.1 Add the `/composed.ifc` route to the dev and preview routes, cached on the inputs' mtimes, with the model checks run on the composed model.
- [ ] 3.2 In `planLayers` and the engine, load the composed IFC when the composition has merged ids, and let it own only those ids; fall back to the later layer, with the status line saying so, when the route is missing.
- [ ] 3.3 Route and layer-plan tests, and a viewer test of the two-ends-of-one-wall scenario.

## 4. Viewer and docs

- [ ] 4.1 Show fields in the clash marks and status line, and a quiet mark on a merged element.
- [ ] 4.2 Update `docs/rendering.md` and `docs/modelling.md`, then run `npm run test:changed`, `npm run typecheck` and `npm run format`.
- [ ] 4.3 Open the Elmstead link with `garage-simple`, `stairwell-extension`, `remove-stair-separation`, `garage-simple@pitched-roof` and `stairwell-extension@dining-extension`, take the screenshots AGENTS.md asks for, and attach them to the PR.
