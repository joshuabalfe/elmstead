# Development

## Commands

```sh
npm test              # vitest: units, schema, helpers, loading, rendering, GUIDs, IFC + validator, 3D vs plan
npm run test:unit     # the unit tests only: no uv, Chromium or CLI subprocess
npm run test:changed  # unit, plus only the heavy groups the branch's diff can affect
npm run typecheck     # tsc for src/, models/, tests/ and scripts/, then separately for src/frontend/
npm run format        # prettier --write
npm run format:check  # prettier --check (CI)
npm run view           # interactive viewer (Vite dev server)
npm run viewer:build   # production viewer bundle in dist/
npm run viewer:preview # serve the built viewer
npm run check         # model checks only, writing nothing
npm run all           # build, then render if the build succeeded
npm run watch         # rebuild a model on save, beside npm run view
npm run schema        # regenerate schema/building.schema.json from the zod schema
```

The IFC tests call the real validator, so `uv` must be installed. The first run downloads
IfcOpenShell into uv's cache. The 3D-versus-plan test runs the viewer in Chromium,
which `npm install` downloads (see [Getting started](getting-started.md#prerequisites)).

## Watching models

Run `npm run view` and `npm run watch` in two terminals. With no path the watcher rebuilds any
model or revision under `models/` whose TypeScript sources change; give paths to watch only those:

```sh
npm run watch models/elmstead
npm run watch models/examples/example-cottage/revisions/rear-extension.ts
```

Each save runs `build` for its model, with the checks, JSON, IFC, round-trip and IfcOpenShell
validation, debounced and one build at a time. It writes no plan or 3D snapshot. A model that fails
to load or check writes nothing, so the previous outputs stay; a model that fails IFC verification
leaves the files it wrote, and the watcher reports the failure and keeps running. A shared helper
folder under `revisions/` without its own `index.ts` belongs to the revisions that import it, so
saving it alone builds nothing. A path that does not resolve to a model or revision prints the usage
and exits 2. The viewer reloads the rebuilt model in place. Stop the watcher with Ctrl-C.

## Model checks

`src/backend/checks/model.ts` holds the cross-element rules that the schema cannot express. `checkModel`
runs them before `build` writes anything and before `render` writes a plan; an ERROR means no
output is written and the command exits 1. The rules are:

- component ids are unique, each `componentId` names a component of its own kind, a door's frame
  leaves room for a leaf, and a window's frame and glazing bars leave room for glass
- every id-bearing node has a model-unique id (project, site, building, storeys, walls, openings,
  slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, beams, trusses,
  gutters, downpipes and components)
- walls have non-zero length
- a beam has a non-zero plan run
- a gutter has a plan run, falls towards its end and has walls that leave a channel; a downpipe has a
  length and walls that leave a bore; a named `outletId` is a doorway the gutter or pipe lines up with
- a truss has distinct feet, an apex on the start–end line and between the feet, an apex above its
  feet, and a collar between its feet and the apex
- openings name a wall on their storey, fit within its length and height, and do not overlap
  another opening on the same wall in both directions
- a doorway has no component or swing
- room, slab, stair landing and stair winder outlines, and a room's optional dimension outline, are simple
  polygons: at least three distinct points, no repeated first or adjacent points, non-zero area
  and no self-intersection
- a stair names the next storey up, alternates flight and landing starting with a flight, runs
  somewhere on every flight, and each landing meets the flight before it and, when present, the
  flight after it within 1 mm; a stair may end with a top landing one riser below its target storey
- a winder is the first segment of its stair and is followed by a flight; its outline is strictly
  convex with its pivot and entry beside each other on it; and the flight after it starts on its exit
  edge, no wider than the edge, running away from it

Add new rules to the matching `check*` function, keep them pure (no writes or exits), and report
them as an `Issue` against the element id. Add a fixture test to the matching test file (see the
tests table below).

## Running the tests that a change can affect

`npm test` runs every group: about 80 seconds on an idle laptop with Chromium and uv, and several times
that when the machine is busy.
`npm run test:changed` runs the `unit` project in full, which takes seconds, plus only the heavy
groups the files changed since the branch left `main` can affect, in one vitest process. It counts
committed, uncommitted and untracked files, and not git-ignored ones. Add `-- --dry-run` to see the
base commit, the changed files and the reason for each group without running anything, and
`-- --base <ref>` to compare with another commit.

A group is selected by any of four routes (`scripts/test-scope.ts`):

- a **rule** for what no import shows: `src/frontend/` (the viewer, served by Vite) selects the
  `browser-*` groups and `ifc-validation`, `src/backend/` (the CLI, run under `tsx`) selects
  `subprocess-cli`, `src/shared/` selects all three kinds, and so on;
- a **test file** a group names;
- a **string reference**: a test or support file names the changed path, or a directory of two or
  more segments above it (`"models/elmstead"`), as a string rather than an import;
- an **import**: vitest's own import graph says a test imports it, directly or through a support file.

Everything is selected when a change cannot be classified: a file no route knows, a deleted file
nothing names, a base that is not a commit, or any git failure. The summary says why. Documentation
(`docs/`, `openspec/`, `.agents/`, root `*.md`) selects nothing unless a test names it.

This is the check before a commit. CI still runs every group, so a group the selection missed fails
there, not here. Run `npm test` instead when you change something a test reaches in a way none of
the routes can see; the summary already says every group when it cannot tell. When you add a
directory a test reads at run time, or a group, `tests/test-scope.test.ts` fails until a rule
reaches it.

## Tests

| File                                    | Covers                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/units.test.ts`                   | `mm()`, `m()`, arithmetic helpers, and the branded type (with `@ts-expect-error`)                                                                                                                                                                                                                                                                          |
| `tests/schema.test.ts`                  | valid and invalid models, and a check that `schema/building.schema.json` is up to date                                                                                                                                                                                                                                                                     |
| `tests/helpers.test.ts`                 | `mid`, `rectWalls`, `face`, `faceCrossing`, `centredOn`, `door`/`window` with components                                                                                                                                                                                                                                                                   |
| `tests/polygon.test.ts`                 | `spans()`, and `polygonProblems()` for repeated points, zero area, crossings, touching and collinear overlaps                                                                                                                                                                                                                                              |
| `tests/roundtrip.test.ts`               | the volumes the round-trip check expects for every element                                                                                                                                                                                                                                                                                                 |
| `tests/structural.test.ts`              | beam and truss geometry, checks, plan drawing, framing, revisions and IFC entities and volumes                                                                                                                                                                                                                                                             |
| `tests/rainwater.test.ts`               | gutter and downpipe geometry, checks (including the outlet link), plan drawing, framing, revisions, IFC entities, volumes and the example cottage's demo                                                                                                                                                                                                   |
| `tests/load.test.ts`                    | loading a model file; schema errors attributed to element ids; JSON formatting                                                                                                                                                                                                                                                                             |
| `tests/paths.test.ts`                   | a model's entry point, output name and constraints file                                                                                                                                                                                                                                                                                                    |
| `tests/watch-targets.test.ts`           | the watcher's source-to-target mapping: model roots, revisions, constraints, single-file models and ignored paths                                                                                                                                                                                                                                          |
| `tests/watch-queue.test.ts`             | the watcher's debounce and single-build queue: bursts, saves during a build, failed builds and stop                                                                                                                                                                                                                                                        |
| `tests/watch-command.test.ts`           | the watcher process: an atomic save builds into a temporary output folder, SIGTERM exits 0, and an unknown path exits 2                                                                                                                                                                                                                                    |
| `tests/render.test.ts`                  | plan determinism, SVG snapshot, wall splitting, door and window symbols, labels, PNG size, door geometry, drawing primitives and their SVG                                                                                                                                                                                                                 |
| `tests/door.test.ts`                    | door frames; doorways: no component/swing, plan gap without leaf/swing, opening-only IFC                                                                                                                                                                                                                                                                   |
| `tests/guid.test.ts`                    | UUIDv5 and IFC GUID compression against reference vectors; fixed GlobalIds for known ids                                                                                                                                                                                                                                                                   |
| `tests/io.test.ts`                      | atomic writes leave the previous file and no temp file after a failure                                                                                                                                                                                                                                                                                     |
| `tests/ifc.test.ts`                     | byte-identical IFC, GlobalId stability, door and window types, window partitioning, round-trip volumes, validator pass and fail cases                                                                                                                                                                                                                      |
| `tests/plan-vs-3d.test.ts`              | the viewer's Top view shows the same walls, rooms and openings as the plan, for the example cottage and the two-storey fixture                                                                                                                                                                                                                             |
| `tests/plan-vs-3d-elmstead.test.ts`     | the same for each Elmstead storey, and that the check catches a room outline run to a wall's centreline                                                                                                                                                                                                                                                    |
| `tests/viewer-storey-selection.test.ts` | the floor picker: an unknown storey id, hidden storeys' geometry, the slider, choosing a floor, and a change retargeted or swept while it runs                                                                                                                                                                                                             |
| `tests/viewer-storey-labels.test.ts`    | only the topmost shown storey's room labels, dimensions and constraints are drawn                                                                                                                                                                                                                                                                          |
| `tests/viewer-camera-controls.test.ts`  | the elevation cross order, the First Person switch and its free flight                                                                                                                                                                                                                                                                                     |
| `tests/viewer-roof.test.ts`             | the Roof notch: which roofs each notch draws, the default selection, the arrow keys and an overhang in the framing                                                                                                                                                                                                                                         |
| `tests/viewer-roof-diff.test.ts`        | roofs in Diff mode (colours, outlines, ghosts, fly-to) and roof windows going with their roof                                                                                                                                                                                                                                                              |
| `tests/viewer-storey-keys.test.ts`      | the storey keyboard shortcut: stepping through floors, the ends, the slider's focus, modifiers, single-storey models, snapshots and walk mode                                                                                                                                                                                                              |
| `tests/viewer-presentation.test.ts`     | the railings, furnishings' colours and framing, the stair's tread bands, the ground slab's colour, and that no uploaded texture exceeds 1024 × 1024 texels                                                                                                                                                                                                 |
| `tests/viewer-labels.test.ts`           | furnishing and room labels: their text and height, their switches, which storeys draw them, and the camera-facing billboards                                                                                                                                                                                                                               |
| `tests/window.test.ts`                  | frames and glazing bars: pane ratios, no overlaps, frame inside the window's size, fit checks, IFC volumes, plan symbol                                                                                                                                                                                                                                    |
| `tests/checks.test.ts`                  | schema-issue attribution, component checks plus id, zero-length wall, opening host/fit/overlap and outline rules                                                                                                                                                                                                                                           |
| `tests/cli.test.ts`                     | the CLI in a real subprocess: a build with the IFC round-trip and IfcOpenShell checks, the missing-Chromium warning, and one revision's real 3D and Diff snapshots                                                                                                                                                                                         |
| `tests/cli-run.test.ts`                 | what the CLI decides, in this process (`runCli`, with the IfcOpenShell check and the browser stubbed): usage, `build`/`check`/`all`, failure fixtures, exit statuses, constraints, render-before-build, what is written                                                                                                                                    |
| `tests/cli-run-revisions.test.ts`       | the same for revisions: where they build, inherited and own constraints, the diff file and summary, nested revisions, and the Diff snapshots asked for and the warnings until the base is built                                                                                                                                                            |
| `tests/viewer-diff-mode.test.ts`        | Diff mode in the viewer: the toggles, colours and outlines, the plan drawing and the changes panel                                                                                                                                                                                                                                                         |
| `tests/viewer-diff-ghosts.test.ts`      | Diff mode's removed elements (ghosts), Transparency and hover status                                                                                                                                                                                                                                                                                       |
| `tests/viewer-hot-reload.test.ts`       | a rebuilt IFC in place: camera, page, sidecar JSON, measurements, walk mode, the revision tree, Diff base and recovery                                                                                                                                                                                                                                     |
| `tests/ci-config.test.ts`               | the CI matrix names exactly the `vitest.config.ts` projects, and the groups partition the test files                                                                                                                                                                                                                                                       |
| `tests/test-scope.test.ts`              | which heavy groups a changed file selects: each rule, the no-effect list, the fallback, and the rule table checked against the config, the tracked files and CI's `scope` job                                                                                                                                                                              |
| `tests/test-routes.test.ts`             | the string-reference scan on fixtures and on this repo, and the import-graph resolver against the pinned vitest                                                                                                                                                                                                                                            |
| `tests/test-changed.test.ts`            | `npm run test:changed` in a temporary git repository: the changed files, the vitest arguments, a hostile or missing base, a git failure, and the exit status                                                                                                                                                                                               |
| `tests/validate.test.ts`                | validator bridge: non-JSON output, truncated JSON, wrong-shaped lines, summary defaults, crash status and exit 1 with findings (fake `uv`)                                                                                                                                                                                                                 |
| `tests/viewer.test.ts`                  | layer disposal keeping shared materials, path confinement, malformed encoding and `?view=` fallback; measurement maths, snap choice and click slop; element id/name labels; plan-overlay geometry (scale, run order, depth, text placement)                                                                                                                |
| `tests/model-session.test.ts`           | the model session's ordering rules against fake ports: showing a model, choosing and stepping a revision, what a rebuilt IFC does, and rebuilds held during startup                                                                                                                                                                                        |
| `tests/sequencing.test.ts`              | the serial task queue and the frame hold the session and the view changes share                                                                                                                                                                                                                                                                            |
| `tests/view-style.test.ts`              | the four styles' ids and labels, `?style=` parsing in both modes, which styles are post-processed, which draw the ground                                                                                                                                                                                                                                   |
| `tests/style-effects.test.ts`           | the effect registry, an effect's contract, that plan to ifc to plan restores every patch, that the effects' own geometry passes are cut by the storey sweep, that no effect has a reversed `smoothstep` edge, that blueprint's hidden-line dashes run along the edge, and that sketch inks a faded surface as a ghost and leaves out one faded nearly away |
| `tests/viewer-styles.test.ts`           | the Style selector: a runtime switch keeps the view, plan and ifc stay direct, quick choices draw only the last, the keyboard shortcuts work after a choice, an effect follows a resize and the pixel ratio                                                                                                                                                |
| `tests/viewer-style-features.test.ts`   | an effect style with the rest of the viewer: a switch with Transparency on draws what a load draws, and labels, constraints and a measurement stay crisp over an effect                                                                                                                                                                                    |
| `tests/viewer-style-blueprint.test.ts`  | the blueprint look: blue paper and grid (on elevations too), fills by class, line-work width and anti-aliasing, Transparency's hidden lines on and off and their G-buffer given back, the disabled Ground switch, a wide canvas, Diff hues, a runtime switch drawing what a load draws                                                                     |
| `tests/viewer-style-sketch.test.ts`     | the sketch look: paper, ink outlines that waver, hatching in the shade, no speckle, muted roofs, pale floors and ground, Transparency's ink, the same picture on every load                                                                                                                                                                                |
| `tests/viewer-sketch-behaviour.test.ts` | the sketch in the viewer: Diff colours, labels over the picture, a runtime switch that leaves nothing behind, a resize, a 2x display                                                                                                                                                                                                                       |
| `tests/switches.test.ts`                | what `?labels=`, `?furniture=`, `?ids=`, `?measure=`, `?walk=` and `?roof=` ask for, and what a snapshot ignores                                                                                                                                                                                                                                           |
| `tests/frontend-boundaries.test.ts`     | the import boundary: shared stays browser-safe, and browser frontend code imports no Node or backend modules                                                                                                                                                                                                                                               |
| `tests/viewer-plugin.test.ts`           | the dev and preview routes: model list, IFCs, WASM, 404s and request confinement                                                                                                                                                                                                                                                                           |
| `tests/viewer-identify.test.ts`         | the Ids toggle, hover tooltip content, drag/view/walk/storey composition, the `?ids` lifecycle, room-id labels and the snapshot exemption in headless Chromium                                                                                                                                                                                             |
| `tests/viewer-measure.test.ts`          | snapped picks, drag/tap handling, Clear/Escape, model changes and the snapshot exemption in headless Chromium                                                                                                                                                                                                                                              |
| `tests/snapshot.test.ts`                | a viewer failure is an ERROR and the server closes; switching snapshot cameras in one page matches fresh loads pixel for pixel                                                                                                                                                                                                                             |
| `tests/toolchain.test.ts`               | web-ifc and uv/IfcOpenShell are available                                                                                                                                                                                                                                                                                                                  |

The viewer files above share Chromium, the viewer's server and the pixel helpers through
`tests/support/viewer-page.ts` (call `useViewer()` at the top of the file). Their tests run one
after another on one page, so a file is the unit CI can run in parallel: keep a new viewer file
to about two minutes on CI, and split it when it grows past that. A group of several files runs
them one after another too, and software WebGL makes them fight over the cores, so give each heavy
file its own group (the five viewer style files are five groups). To keep a viewer file cheap:

- Load a picture once. `pictureOf` (`tests/support/viewer-page.ts`) loads a query once per file,
  remembers it and parks the page; a test that goes on to use the live page loads it with `viewOf`
  instead. A test of determinism still loads the query a second time, with `viewOf`.
- Park the shared page (`park()`) before opening another page or analysing pixels. An effect style
  redraws every frame, and a page left on one slowed a second page's load from 1.3 s to 19 s.
- Draw small. A test that only compares two pictures from one renderer, or a pixel ratio, takes
  `SMALL_VIEWPORT` (400 × 300): `withViewport` for the shared page and `viewOnNewPage` for a page
  of its own at a pixel ratio. An effect style's cost follows the pixels.
- Wait on the viewer's own counters, never a sleep or a fixed timeout.

Software WebGL draws every pixel on the CPU, so the viewer pages in these tests turn antialiasing off
(`withoutAntialiasing` in `tests/support/cheap-rendering.ts`) and the shared page is 800 × 600.
The CLI's 3D PNGs keep antialiasing. A file that needs a bigger picture passes its own size, as
`useViewer(DETAILED_VIEWPORT)` does in the two `plan-vs-3d` files, whose door-gap control cannot see
its defect at 800 × 600; `useDiffMode(size)` and `newViewerPage(browser, size)` take one too.
Tests that count pixels of a colour should use a tolerance, not an exact edge, and one that
needs a count should scale it with the canvas, not fix a number of pixels.

The `plan-vs-3d` files build each model into a temporary folder, serves it with the viewer
(`ELMSTEAD_OUT_DIR`), reads the WebGL canvas back and compares it with the plan's pixels
(`tests/support/plan-vs-3d.ts`):

- Pixels are classified as wall, room fill or paper by colour. Text, lines and antialiasing are
  neither and are ignored, so the test is about geometry, not styling.
- The images are aligned by the walls' extent and compared in overlapping 500 mm tiles. A tile
  fails above 10% mismatch. A wrong door gap changes about 0.1% of the whole image, but about 17%
  of its tile.
- A failure lists the tiles in metres from the outer walls' south-west corner, so you can find the
  spot on the plan.
- Some storeys are skipped. A storey with a pitched wall is skipped because a sloped top's cut
  differs from its top view. A storey whose walls span less than 2 m in either direction, such as a
  half landing framed by a narrow extension or by one wall, is skipped because the alignment counts
  only rows and columns with a whole floor's worth of wall, and those walls don't have enough.

If you change the plan renderer on purpose, review the new SVG and update the snapshot with
`npx vitest run -u`.

### Measuring the viewer

Two scripts measure a viewer change against another checkout, for example a worktree of `main`.
They are not tests: timings and antialiasing vary too much between machines and runs to assert
on, so compare two runs on the same machine.

```sh
git worktree add --detach ../elmstead-main origin/main && ln -s "$PWD/node_modules" ../elmstead-main/
npx tsx scripts/bench-viewer.ts elmstead --root ../elmstead-main   # before
npx tsx scripts/bench-viewer.ts elmstead                           # after; --gpu for the real GPU
npx tsx scripts/compare-viewer.ts --before ../elmstead-main elmstead
```

- `bench-viewer.ts` prints JSON with the load time, the textures uploaded (count, largest and
  total), and the median and 90th-percentile frame and GPU times while the camera orbits. It
  defaults to SwiftShader, which is slow but steady between runs.
- `compare-viewer.ts` captures plan-style views from both checkouts: the top view and two
  corners, each storey alone, and close-ups of a window, a door swing and a dimension figure. It
  writes before | after | difference images, each view's mismatch ratio, and an `index.html` to
  `out/compare-src/frontend/`.

Both serve this checkout's `out/`, so build the model first.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main` (a branch with a pull
request runs once, not once for the push and once for the PR). A new push to a pull request
cancels its stale run. Four kinds of job, all started together:

- **scope**: decides whether the heavy groups are needed. A pull request that only changes
  `docs/`, `openspec/`, `.agents/` or `*.md` skips them; pushes to `main` always run them. It
  needs no checkout, so it finishes in seconds.
- **checks**: `npm ci`, `npm run typecheck`, `npm run format:check`, a schema freshness check
  (`npm run schema && git diff --exit-code schema/`) and `npm run viewer:build`. No tests.
- **unit**: `npm ci` and `npm run test:unit`, which is `vitest run --project unit`. It runs every
  test file no group names, with no uv, Chromium or subprocess, so a new test file is a unit test
  until you give it a group. It always runs, including on a docs-only pull request, which is how
  `openspec.test.ts` still checks the specs there.
- **one job per heavy group**, named for what its files need: `browser-*` (the viewer and
  3D-versus-plan tests, in headless Chromium), `subprocess-cli` (the CLI run under `tsx`) and
  `ifc-validation` (web-ifc and uv/IfcOpenShell). Each installs uv and runs `npm test` for its
  project, one runner each, because the browser and CLI tests fight over the cores of a single
  runner. The groups are defined once, in `vitest.config.ts`'s `GROUPS` table, each a vitest
  project. When you add a heavy file, give it a group in the table and a `- group:` line in the
  matrix; `tests/ci-config.test.ts` fails until the names agree and the groups partition the files.
  Keep a group to about two minutes on CI: a file's tests run one after another, so split a longer
  file (the viewer and CLI files share `tests/support/viewer-page.ts`, `diff-mode-page.ts` and
  `cli.ts` for this).

The actions are pinned by commit SHA, matching the repo's exact-version rule.

## Generated files

| File                          | Regenerate with                          | Notes                                                                                                |
| ----------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `out/**`                      | `npm run build` / `npm run render`       | git-ignored; never edit                                                                              |
| `out/<name>.constraints.json` | `npm run build`                          | resolved constraints for the viewer's red labels; written only when the model has a constraints file |
| `dist/**`                     | `npm run viewer:build`                   | git-ignored; the built viewer bundle                                                                 |
| `schema/building.schema.json` | `npm run schema`                         | committed; `tests/schema.test.ts` fails if it is stale                                               |
| `validator/validate.py.lock`  | `uv lock --script validator/validate.py` | run after changing the script's dependencies                                                         |
| `tests/__snapshots__/*.svg`   | `npx vitest run -u`                      | review the diff before committing                                                                    |

## Conventions

- **TypeScript:** strict, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and
  `verbatimModuleSyntax`. ES modules, with `.js` extensions on relative imports.
- **Code style:** one-line arrow consts for small helpers, function declarations for larger bodies,
  JSDoc on exports. Prettier formats the repo; run `npm run format` before committing, and
  `npm run format:check` runs in CI.
- **Lengths:** always `Mm`. Convert to metres (`toMetres`) only for display.
- **Determinism:** no `Date.now()`, no random numbers, and no iteration over unordered sources in
  anything that ends up in `out/`.
- **Messages:** report problems as an `Issue` (`src/backend/checks/issue.ts`) against an element id.
- **Versions:** pin dependencies exactly. Check the current release before adding or upgrading a
  dependency.
- **Commits:** keep each change small and runnable. Run `npm run test:changed`, `npm run typecheck`
  and `npm run format` before committing.

## Adding a new element type

Keep the schema small. Add a type only when a real model needs it, and agree the shape first. An
existing type, a new optional field on one, or a modelling pattern (as the external and half-landing
storeys are) often does the job.

The plan SVG, the IFC and the viewer are three separate renderings of one model. A type that is
right in two and wrong in the third passes every unit test, so decide how it looks in each, and its
colours, before you write code. The [`add-support-for-new-element-types`](../.agents/skills/add-support-for-new-element-types/SKILL.md)
skill walks through that. Then work through this list in order. The railing (`src/shared/geometry/railing.ts`
and every file that mentions `railing`) is the most recent example.

**The model**

1. **Schema:** add a strict zod object with `.meta({ id })` in `src/shared/schema/schema.ts`, put it on
   the storey (or wherever it belongs), and export its inferred type. Use `Mm` for every length
   and give it an `id`.
2. **Element-kind table:** add its collection and schema to `STOREY_KINDS` (or `COMPONENT_KINDS`) in
   `src/shared/schema/kinds.ts`, give it a `kind` (and `children`, for nested elements such as a
   stair's segments), and add its kind to the `IdNode` union in `src/shared/schema/ids.ts`. The table
   drives the id walk, revisions, the diff and the viewer's storey ownership; a storey array without
   an entry fails typecheck.
3. **JSON Schema:** run `npm run schema` and commit `schema/building.schema.json`.
4. **Helpers** (optional): add authoring helpers to `src/backend/model/helpers.ts`.
5. **Checks:** add model-level rules for it to `src/backend/checks/`. Constraints can point at a kind
   only if `src/backend/constraints/` looks it up; add it there only when a measurement needs it.
6. **Geometry** (when the IFC, the round-trip and the plan share it): put it in
   `src/shared/geometry/<kind>.ts`, as the railing and stair do, so the three cannot disagree.

**The IFC**

7. **Writer:** map it to an IFC4 entity in `src/backend/ifc/writer.ts`:
   - GlobalId from `ifcGuid(id)`, and `Tag` set to the id (the viewer finds elements by `Tag`)
   - spatial containment
   - geometry and a style
8. **IFC colour:** add its entry to `STYLES` in `src/shared/ifc/styles.ts`. It must be far from every
   other entry (see [IFC output](ifc.md#colours)).
9. **Round-trip:** add a volume (or other geometric) check to `src/backend/ifc/roundtrip.ts`.

**The plan**

10. **Draw it** in `src/shared/render/plan.ts` with `class` and `data-id` attributes. Say whether it
    widens the drawing's extent (`makeView`) and where it falls in the draw order.
11. **Plan colour:** add it to `C` in `src/shared/render/style.ts`. It must stay clear of wall, room and
    paper unless the element should take part in the plan-versus-3D comparison (see
    [Rendering](rendering.md#colours)).

**The viewer**

12. **Bounds:** add its points to `shownBox`, and its height to `setView`'s vertical extent, if
    either can reach beyond the walls, slabs and rooms.
13. **Presentation:** if it needs a recolour in plan style or a shader patch, add it to
    `patchMaterial`. The viewer recognises it by its IFC colour (`src/frontend/scene/style-of.ts`), so step 8
    decides whether this is possible.
14. **Plan-versus-3D:** the comparison either compares the element or ignores it. A plan colour
    that matches none of wall, room or paper is ignored (`isIgnoredColour` in
    `tests/support/plan-vs-3d.ts`); a storey with pitched walls or walls under 2 m across is
    skipped (`comparable` in `tests/support/plan-compare.ts`). Make that a decision, and write
    down why. ELM-11 and ELM-17 each had to extend the skip rule.

**Tests, example and docs**

15. **Tests:** cover the schema, the ids (`tests/ids.test.ts`), the revision and the diff
    (`tests/revise.test.ts`, `tests/diff.test.ts`), the checks, the writer (GlobalIds and
    validation), the round-trip, the renderer with its SVG snapshot, and the viewer's
    presentation (`tests/viewer-presentation.test.ts`). `tests/railing.test.ts` is a model for a
    geometry module's own test.
16. **Example:** use it in a model, then run the pipeline and look at the plan PNG, the 3D PNGs
    and the viewer, with the element's storey shown alone and in a Diff view of a revision that
    adds it.
17. **Docs:** update [modelling.md](modelling.md), [ifc.md](ifc.md) and [rendering.md](rendering.md).
