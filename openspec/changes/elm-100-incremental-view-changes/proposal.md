# Proposal

## Why

Every view toggle in the viewer redoes the whole of a model load's back half. `applyViewChange`
(`src/frontend/scene/engine.ts`) runs `diffMode.refresh`, `loadLabels`, `style.apply` and a full
`dresser.dress` for Diff, Transparency, Furniture, Ground, Context and each changes-panel category,
whatever the switch changed. `loadLabels` frees every plan overlay and builds them again, refetching
`constraints.json` on the way; `diffMode.refresh` reruns `diffModels` and `changedParts`
(polygon-clipping) although neither the model nor its base changed; and each rebuilt overlay makes new
materials, so three.js drops the last user of a shader program, deletes it and links it again on the next
frame. On `elmstead@stairwell-extension` under SwiftShader, turning Diff on takes about 1.7 s with
16 `linkProgram`, 9 `deleteProgram` and 1021 `createBuffer` calls, about 1 s of it waiting on the
driver's program status; Transparency and Furniture take about 1.1 s each though they change no plan
geometry at all.

## What Changes

- A view change says what it changed, and the engine runs only the steps that depend on it: Transparency
  refades what is already drawn, Furniture restages the storeys and redresses only while Diff draws,
  Ground and Context restage only, and Diff and its categories rebuild only the Diff-dependent plan layers.
- The plan drawing is built in layers, each rebuilt only when its input changes: the base plan (the
  model JSON), the Diff layers (the diff and its categories) and the constraints (`constraints.json`, now
  fetched once per model and dropped on a rebuild).
- The diff and changed parts are worked out once per (model, JSON, base) and kept while Diff is toggled;
  a category change recomputes only the statuses.
- Plan overlay materials are pooled by what they draw, so rebuilding an overlay reuses its materials and
  three.js keeps their programs. The pool is freed with the viewer, except the text planes the latest
  drawing no longer shows, which each build frees.
- Tried and left out, because the benchmark showed no gain: turning three.js's shader error checks off
  outside the dev server, and compiling a style's programs with `compileAsync` before its frame is
  released (it compiled programs the frame did not use, and made the blueprint switch slower).
- A rebuild (hot reload) still refreshes everything, constraints and the diff included.
- Not in this change: making a model load itself faster, Fragments' own highlight materials, and the
  floor-change sweep (the storeys' animated show and hide).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: view changes redo only what they affect, and a rebuild still refreshes everything. The
  pictures do not change.

## Impact

`src/frontend/scene/engine.ts` (`applyViewChange` and its callers), `labels.ts` (layered build,
constraints cache), `diff-mode.ts` (memoised diff), `overlay.ts` (material pool), `dress.ts`
(Transparency on its own), `dispose.ts`, `lib/model-session.ts` (a rebuild also drops the constraints), a
new `scripts/bench-toggles.ts` to measure toggles, and the CI group and vitest group for the new test. The viewer tests that compare pictures with a fresh load
are the correctness bar; a new test toggles each switch on and off and compares with a fresh load.
