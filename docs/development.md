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
npm run mcp:viewer     # MCP server for the running viewer, over stdio (see mcp.md)
npm run viewer:build   # production viewer bundle in dist/
npm run viewer:preview # serve the built viewer
npm run check         # model checks only, writing nothing
npm run all           # build, then render if the build succeeded
npm run watch         # rebuild a model on save, beside npm run view
npm run schema        # regenerate schema/building.schema.json from the zod schema
```

`tests/ifc-validator.test.ts` and the CLI tests call the real validator, so `uv` must be
installed. The first run downloads IfcOpenShell into uv's cache. The 3D-versus-plan test runs the
viewer in Chromium, which `npm install` downloads (see
[Getting started](getting-started.md#prerequisites)).

## Building revisions

`build` and `all` build a model's revisions after the model: each file or folder under its
`revisions/`, then the revisions of those, to any depth. A revision that fails is reported and the others
still build, so one broken scratch revision turns the run red without hiding the rest; a model that fails
to build builds none. `all` renders only the model you named, as it does for context models. Pass
`--no-revisions` to build the model alone. `render` and `check` leave revisions out, and so does the build of a context
model. `watch` runs `build`, so it builds them too.

## How long a build takes

Nearly all of a build's time is IfcOpenShell. A model's context models are built concurrently, once
their references are checked for cycles, and so are its revisions once the model has built, at most
as many at once as there are cores; each one's lines are held back and printed in the order building
them one at a time would print them, so the output does not depend on which finishes first. The
build keeps up to four validators running for all its IFCs (see
[IfcOpenShell validation](ifc.md#2-ifcopenshell-validation)), and an IFC whose bytes and validator
have not changed since a build that passed is not validated again: its `valid` line ends `cached`.

On an 18-core laptop, `npm run build models/elmstead` (16 IFCs) took 25 s on a quiet machine before
ELM-99. Run side by side on a busy one, the old build took 33 to 46 s, the new one 6 to 18 s with an
empty cache and 3 to 4 s when nothing had changed; Williamson Street (4 IFCs) took 7 to 12 s, against
4 to 7 s and 1 to 2 s. To validate everything
afresh, pass `--no-validate-cache` (`npm run build models/elmstead -- --no-validate-cache`) or set
`ELMSTEAD_NO_VALIDATE_CACHE=1`, as CI does; deleting `out/.validate-cache/` does the same once.

## Watching models

Run `npm run view` and `npm run watch` in two terminals. With no path the watcher rebuilds any
model or revision under `models/` whose TypeScript sources change; give paths to watch only those:

```sh
npm run watch models/elmstead
npm run watch models/examples/example-cottage/revisions/rear-extension.ts
```

Each save runs `build` for its model, with the checks, JSON, IFC, round-trip and IfcOpenShell
validation, debounced and one build at a time. The validation cache means a save revalidates only
the IFCs whose bytes changed: the context models' and untouched revisions' lines say `cached`. A save in a model also builds its revisions, as `build`
does, so a base edit never leaves them stale; a save in a revision builds that revision and its nested
ones. It writes no plan or 3D snapshot. A model that fails
to load or check writes nothing, so the previous outputs stay; a model that fails IFC verification
leaves the files it wrote, and the watcher reports the failure and keeps running. A shared helper
folder under `revisions/` without its own `index.ts` belongs to the revisions that import it, so
saving it alone builds nothing. A path that does not resolve to a model or revision prints the usage
and exits 2. The viewer reloads the rebuilt model in place. Stop the watcher with Ctrl-C.

A model that refers to others as [context](modelling.md#context-models) is watched with them: watching
`models/elmstead` also watches the models it refers to, once Elmstead has been built (the watcher reads
which models it refers to from its built JSON). Elmstead's own, in `models/elmstead/context/`, are inside
its folder, so a save in one is a save in Elmstead. A save in a neighbour elsewhere rebuilds Elmstead instead of the
neighbour alone, because building a model builds the models it refers to first; a neighbour that nothing
built refers to rebuilds by itself. Each of those rebuilds builds the model's revisions after it, but a
context model's own revisions are left out: build one when you want it.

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
- a stair names a storey above, never passes over a storey whose slab or room floor lies beneath
  its footprint, alternates flight and landing starting with a flight, runs somewhere on every
  flight, and each landing meets the flight before it and, when present, the flight after it within
  1 mm; a stair may end with a top landing one riser below its target storey
- a winder is the first segment of its stair and is followed by a flight; its outline is strictly
  convex with its pivot and entry beside each other on it; and the flight after it starts on its exit
  edge, no wider than the edge, running away from it

Add new rules to the matching `check*` function, keep them pure (no writes or exits), and report
them as an `Issue` against the element id. Add a fixture test to the matching test file (each test file's header comment says what it covers;
see [Tests](#tests)).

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

Each test file in `tests/` is named for what it covers, and most open with a comment that says
what that is. Read those rather than a list here, which would drift. Some files have no such
comment yet: give one to each new test file, and to an old one when you change it. `GROUPS` in
`vitest.config.ts` says which group runs each file: a file no group names is a `unit` test, and
the groups it names are the heavy ones (see
[Running the tests that a change can affect](#running-the-tests-that-a-change-can-affect)).
Fixtures, small models that each carry the cases one set of tests needs, are in `tests/fixtures/`,
and the helpers the test files share are in `tests/support/`.

The `browser-*` groups' files share Chromium, the viewer's server and the pixel helpers through
`tests/support/viewer-page.ts` (call `useViewer()` at the top of the file). Their tests run one
after another on one page, so a file is the unit CI can run in parallel: keep a new viewer file
to about two minutes on CI, and split it when it grows past that. A group of several files runs
them one after another too, and software WebGL makes them fight over the cores, so give each heavy
file its own group (the viewer style tests are one file and one group, `browser-styles`). To keep a viewer file cheap:

- Park the shared page (`park()`) before opening another page or analysing pixels. An effect style
  redraws every frame, and a page left on one slowed a second page's load from 1.3 s to 19 s.
- Draw small. A test that only compares two pictures from one renderer takes `SMALL_VIEWPORT`
  (400 × 300) with `withViewport` on the shared page; a page of its own that needs a pixel ratio
  takes a small size of its own (`viewer-styles.test.ts` draws at 320 × 240). An effect style's cost
  follows the pixels.
- Reuse one page. A page load, and an effect style's first frames on a new page, cost more than the
  assertions after them: `viewer-styles.test.ts` runs its tests as steps on one page (the Diff of a
  revision, at a pixel ratio of its own), each choosing the style and view it needs at its start and
  restoring what it changed, so one failure does not fail the steps after it, and reads
  `__elmsteadRenderInfo`, `__elmsteadGridY` and `__elmsteadGround` where a hook proves what a picture would.
- Wait on the viewer's own counters, never a sleep or a fixed timeout.

Software WebGL draws every pixel on the CPU, so the viewer pages in these tests turn antialiasing off
(`withoutAntialiasing` in `tests/support/cheap-rendering.ts`) and the shared page is 800 × 600. The same
call turns off the renderer's safety nets (the once-a-second redraw and the draw windows after input and
calls, see _the viewer draws only when the picture can have changed_ in `docs/rendering.md`), so a change the
renderer fails to notice stays stale and fails a test. A viewer at rest draws no frames: wait on a counter,
or on `__elmsteadRenderInfo().framesDrawn`, never on the next frame. To check that a picture is not stale,
`staleness(page)` in `tests/support/viewer-page.ts` draws a frame afresh and counts the pixels that
differ; `ELMSTEAD_STALE_CHECK=1 npm test` applies it to every pixel read in the suite (slower, for
hunting a miss).
The CLI's 3D PNGs keep antialiasing. A file that needs a bigger picture passes its own size, as
`useViewer(DETAILED_VIEWPORT)` does in `plan-vs-3d.test.ts` and `plan-vs-3d-elmstead.test.ts`, whose door-gap control cannot see
its defect at 800 × 600; `useDiffMode(size)` and `newViewerPage(browser, size)` take one too.
Tests that count pixels of a colour should use a tolerance, not an exact edge, and one that
needs a count should scale it with the canvas, not fix a number of pixels.

The `browser-plan-vs-3d` files build each model into a temporary folder, serves it with the viewer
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

Three scripts measure a viewer change against another checkout, for example a worktree of `main`.
They are not tests: timings and antialiasing vary too much between machines and runs to assert
on, so compare two runs on the same machine.

```sh
git worktree add --detach ../elmstead-main origin/main && ln -s "$PWD/node_modules" ../elmstead-main/
npx tsx scripts/bench-viewer.ts elmstead --root ../elmstead-main   # before
npx tsx scripts/bench-viewer.ts elmstead                           # after; --gpu for the real GPU
npx tsx scripts/compare-viewer.ts --before ../elmstead-main elmstead
npx tsx scripts/bench-toggles.ts --root ../elmstead-main              # toggles before; again without --root
```

- `bench-viewer.ts` prints JSON with the load time, the textures uploaded (count, largest and
  total), and the median and 90th-percentile frame and GPU times while the camera orbits. It
  defaults to SwiftShader, which is slow but steady between runs.
- `bench-toggles.ts` opens a revision (`elmstead@stairwell-extension` by default), turns Diff,
  Transparency and Furniture on and off and switches style, and prints JSON with each change's
  time and the WebGL programs linked and deleted, shaders compiled and buffers created for it.
  It emulates reduced motion, so the crossfade does not count.
- `compare-viewer.ts` captures plan-style views from both checkouts: the top view and two
  corners, each storey alone, and close-ups of a window, a door swing and a dimension figure. It
  writes before | after | difference images, each view's mismatch ratio, and an `index.html` to
  `out/compare-src/frontend/`.

All three serve this checkout's `out/`, so build the model first.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main` (a branch with a pull
request runs once, not once for the push and once for the PR). A new push to a pull request
cancels its stale run. The workflow sets `ELMSTEAD_NO_VALIDATE_CACHE=1` for every job, so CI never
reads or writes the validation cache and validates every IFC. Four kinds of job, all started together:

- **scope**: decides whether the heavy groups are needed. A pull request that only changes
  `docs/`, `openspec/`, `.agents/` or `*.md` skips them; pushes to `main` always run them. It
  needs no checkout, so it finishes in seconds.
- **checks**: `npm ci`, `npm run typecheck`, `npm run format:check`, a schema freshness check
  (`npm run schema && git diff --exit-code schema/`), `npm run viewer:build` and
  `npx openspec validate --all`. No tests.
- **unit**: `npm ci` and `npm run test:unit`, which is `vitest run --project unit`. It runs every
  test file no group names, with no uv, Chromium or subprocess, so a new test file is a unit test
  until you give it a group. A heavy file left there fails on what the job lacks. The unit project
  points Playwright at no browsers (`UNIT_NO_BROWSER` in `vitest.config.ts`), so a file that
  launches Chromium, by whatever route, fails; through `tests/support/chromium.ts` it says to give
  the file a browser group. The job has no uv, so a file that runs IfcOpenShell fails there (on
  your machine, where uv is installed, it passes, so CI is what catches it). A CLI subprocess works,
  only slowly, so `tests/unit-isolation.test.ts` fails, naming the file, when a unit file imports
  `run` or `CLI` from `tests/support/cli.ts`; use `runHere`, which runs the CLI in this process
  with the IfcOpenShell check and the browser stubbed. It always runs,
  including on a docs-only pull request, which is how `openspec.test.ts` still checks the specs
  there.
- **one job per heavy group**, named for what its files need: `browser-*` (the viewer and
  3D-versus-plan tests, in headless Chromium), `subprocess-cli` (the CLI run under `tsx`) and
  `ifc-validation` (web-ifc and uv/IfcOpenShell). Each runs `npm test -- --project <group>` for
  its own group, one runner each, because the browser and CLI tests fight over the cores of a
  single runner. Only the non-browser jobs install uv: the browser tests write IFC with web-ifc and
  never validate it or run the CLI; a browser file that did would fail in its job. The groups are
  defined once, in `vitest.config.ts`'s `GROUPS` table, each a vitest project. When you add a heavy
  file, give it a group in the table and a `- group:` line in the matrix; `tests/ci-config.test.ts`
  fails until the names agree and the groups partition the files. Keep a group to about two
  minutes on CI: a file's tests run one after another, so split a longer file (the viewer and CLI
  files share `tests/support/viewer-page.ts`, `diff-mode-page.ts` and `cli.ts` for this).

The actions are pinned by commit SHA, matching the repo's exact-version rule.

## Generated files

| File                          | Regenerate with                          | Notes                                                                                                |
| ----------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `out/**`                      | `npm run build` / `npm run render`       | git-ignored; never edit                                                                              |
| `out/<name>.constraints.json` | `npm run build`                          | resolved constraints for the viewer's red labels; written only when the model has a constraints file |
| `out/.validate-cache/`        | `npm run build`                          | IfcOpenShell results that passed, by IFC hash; safe to delete                                        |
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
skill walks through that. Then work through this list in order. Gutters and downpipes (ELM-48:
`src/shared/geometry/gutter.ts`, `src/shared/geometry/downpipe.ts` and every file that mentions
`gutter` or `downpipe`) are the most recent example of a new type; wall recesses (ELM-46,
`recess`) came just before.

**The model**

1. **Schema:** add a strict zod object with `.meta({ id })` in `src/shared/schema/schema.ts`, put it on
   the storey (or wherever it belongs), and export its inferred type. Use `Mm` for every length
   and give it an `id`.
2. **Element-kind table:** add its collection and schema to `STOREY_KINDS` (or `COMPONENT_KINDS`) in
   `src/shared/schema/kinds.ts`, give it a `kind` (and `children`, for nested elements such as a
   stair's segments) and a `host`: the wall or roof plane it is placed on and whether it is cut from
   it, part of its body or drawn apart, or `null` when it is placed on its own. The diff reads `host`
   to mark the element changed when its host moves. Then add its kind to the `IdNode` union in
   `src/shared/schema/ids.ts`. The table drives the id walk, revisions, the diff and the viewer's
   storey ownership; a storey array without an entry fails typecheck. So does every stage that lists storey collections, until it decides
   what to do with the new one: `STOREY_WRITES` (writer), `EXPECTED_VOLUMES` and, for the new node
   kind, `IFC_TREATMENT` (round-trip), `CHECKS_BY_COLLECTION` (checks), `PLAN_COLLECTIONS` (plan),
   `STOREY_EXTENTS` (in `src/shared/geometry/extent.ts`: the footprint, top and underside that the
   ground, a storey's top and the viewer's camera all measure) and `ROOF_PARTS` (viewer). In
   `EXPECTED_VOLUMES`, `STOREY_EXTENTS` and `ROOF_PARTS` the entry is the function the stage runs,
   or `none:` and why. Fix those type errors as you reach each step below.
3. **JSON Schema:** run `npm run schema` and commit `schema/building.schema.json`.
4. **Helpers** (optional): add authoring helpers to `src/backend/model/helpers.ts`.
5. **Checks:** add model-level rules for it to `src/backend/checks/`. Constraints can point at a kind
   only if `src/backend/constraints/` looks it up; add it there only when a measurement needs it.
6. **Geometry** (when the IFC, the round-trip and the plan share it): put it in
   `src/shared/geometry/<kind>.ts`, as the gutter, railing and stair do, so the three cannot disagree.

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

12. **Bounds:** nothing to add: the camera frames the collection by its `STOREY_EXTENTS` row (step
    2), as the ground does. Only a rule of the viewer's own, like counting a storey's roofs only
    while they are drawn, goes in `src/frontend/lib/framing.ts`.
13. **Presentation:** if it needs a recolour in plan style or a shader patch, add it to
    `patchMaterial`. The viewer recognises it by its IFC colour
    (`src/frontend/scene/style-of.ts`), so step 8 decides whether this is possible.
14. **Plan-versus-3D:** the comparison either compares the element or ignores it. A plan colour
    that matches none of wall, room or paper is ignored (`isIgnoredColour` in
    `tests/support/plan-vs-3d.ts`); a storey with pitched walls or walls under 2 m across is
    skipped (`comparable` in `tests/support/plan-compare.ts`). Make that a decision, and write
    down why. ELM-11 and ELM-17 each had to extend the skip rule.

**Tests, example and docs**

15. **Tests:** add one to `tests/fixtures/every-kind.ts`. `tests/every-kind.test.ts` fails until the
    fixture has one, then checks that it reaches the IFC with geometry, the round-trip's expected
    volumes and, as its `PLAN_DRAWS` row says, the plan. Cover the schema, the ids
    (`tests/ids.test.ts`), the revision and the diff (`tests/revise.test.ts`, `tests/diff.test.ts`),
    the checks, the writer (GlobalIds and validation), the round-trip, the renderer with its SVG
    snapshot, and the viewer's presentation (`tests/viewer-presentation.test.ts`).
    `tests/railing.test.ts` is a model for a geometry module's own test.
16. **Fixture and example:** give the type its own small fixture in `tests/fixtures/`, carrying
    every case its tests need, and test against it, as `tests/fixtures/rainwater.ts` (with
    `tests/rainwater.test.ts`) and `tests/fixtures/structural.ts` (with `tests/structural.test.ts`)
    do. Add it to the example cottage only when authors should see it there as a demo, and say so
    in the change: every cottage change rewrites its snapshots and the tests that measure it. Then
    run the pipeline on the fixture (`npm run all tests/fixtures/<kind>.ts`) and look at the plan
    PNG, the 3D PNGs and the viewer, with the element's storey shown alone. A single-file fixture
    cannot have revisions, so for the Diff view write a scratch revision that adds the element to a
    folder model, such as `models/examples/example-cottage/revisions/<scratch>.ts`, look at it, and
    delete it without committing.
17. **Docs:** update [modelling.md](modelling.md), [ifc.md](ifc.md) and [rendering.md](rendering.md).
