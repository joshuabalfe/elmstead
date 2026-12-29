# Architecture

## The pipeline

```mermaid
flowchart LR
  TS["models/*.ts<br/>TypeScript authoring"] -->|import + zod parse| JSON["out/name.building.json<br/>validated model"]
  JSON -->|web-ifc| IFC["out/name.ifc<br/>IFC4"]
  IFC -->|web-ifc re-mesh| RT["geometry round-trip<br/>volumes vs model"]
  IFC -->|uv + IfcOpenShell| VAL["schema + EXPRESS<br/>validation"]
  JSON -->|SVG + resvg| PLAN["plan SVG / PNG<br/>per storey"]
  IFC -->|ThatOpen viewer<br/>+ headless Chromium| SNAP["3D PNGs"]
```

1. **Authoring.** A model is a TypeScript file in `models/` whose default export is a
   `BuildingModel`. TypeScript is used for authoring only, so models can use named variables,
   arithmetic and helpers ("every window is `windowW` wide"). Changing one variable changes every
   element derived from it.
2. **The JSON contract.** The CLI imports the model, round-trips it through JSON and parses it with
   the zod schema in `src/shared/schema/schema.ts`. The result is written to `out/<name>.building.json`.
   This file sits between authoring and everything downstream, so it can be diffed, and a model
   could be written in another language as long as it produces the same JSON.
   `schema/building.schema.json` is the same schema exported as JSON Schema (draft 2020-12).
   Before anything is written, the model checks and the model's constraints (real measurements in
   a file beside the model; see [Modelling](modelling.md#constraints)) must pass.
3. **IFC.** `build` writes IFC4 from the validated model with
   [web-ifc](https://github.com/ThatOpen/engine_web-ifc). IFC is only ever produced by this
   writer, never by hand.
4. **Verification.**
   - The IFC is re-opened in web-ifc and every element is meshed. Volumes must match the model,
     which proves the openings really cut the walls.
   - The file is validated by IfcOpenShell (schema, types, inverse attributes and EXPRESS
     where-rules) through a single `uv run` Python script, kept running for the whole build; a
     result that passed is cached by the IFC's hash, so an unchanged IFC is not validated again.
5. **Rendering.**
   - Plans are drawn as SVG straight from the model (not from the IFC), and rasterised to PNG with
     resvg using bundled fonts.
   - 3D snapshots render the IFC itself in the browser viewer, so they show what other IFC tools
     will see.

## Design principles

- **Deterministic.** The same model always gives byte-identical JSON, IFC, SVG and PNG output:
  - GlobalIds are derived from element ids.
  - The IFC header timestamp is fixed.
  - Number formatting is fixed.
  - Fonts are bundled rather than taken from the system.

  This is what makes diffs small and meaningful.

- **Stable identity.** Every element has a kebab-case id that is stable across edits. Ids are used
  for GlobalIds, IFC `Tag`s, SVG `data-id`s and every message the tools print.
- **Integer millimetres.** Lengths are branded `Mm` integers, so a fractional or unit-less number is
  a type error in the model file and a schema error at runtime.
- **Small schema.** Only Project/Site/Building/Storey, Wall, Opening (door/window), Slab, Room and
  Stair (flights, landings and winders) exist. New element types are added deliberately (see
  [Development](development.md)), not invented to fit a model.
- **Errors point at the model.** Every issue is reported against an element id, never only a JSON
  path or an IFC `#123` line.
- **Generated files are never edited.** `out/` and `schema/building.schema.json` are outputs.

## Source layout

```
models/              building models (the only files you normally edit)
schema/              generated JSON Schema (committed; a test fails if it is stale)
src/
  shared/            browser-safe code, imported by the pipeline and the viewer
    schema/          units (Mm, mm(), m(), deg()), the zod schema, the element-kind table (kinds.ts), and the id walk (ids.ts)
    geometry/        2D vector, wall, opening and polygon maths
    render/          plan drawing primitives and SVG, style, and view names
    diff/            model diff computation
    constraints/     constraint group schema and the resolved-constraint contract
    ifc/styles.ts    the IFC presentation colours
  backend/           Node-only pipeline
    model/           authoring helpers: wall, rectWalls, face, rectRoom, door, window, centredOn; revise
    checks/          Issue type, formatting and schema-error mapping; model-level checks
    constraints/     constraint loading, point resolution and checking
    cli/             command entry point (index.ts) and the commands (run.ts), model loading, JSON formatting
    paths.ts         a model's name, entry point and constraints file; a revision's base
    ifc/             IFC writer, GUIDs, round-trip geometry checks, validator bridge
    render/          PNG rasterising and the 3D snapshot driver
    io.ts            atomic file writes
    root.ts          project root and the default output directory
  frontend/          React + Vite browser viewer, also used for 3D snapshots
validator/           validate.py (PEP 723 script for uv) and its lockfile
scripts/             one-off generators (JSON Schema export) and viewer measurement (benchmark, before/after)
tests/               vitest suites, fixtures and the plan SVG snapshot
```

### The viewer's scene

`src/frontend/scene/engine.ts` owns the world and camera, the URL state, loading and residency,
storey selection, view framing and the `ViewerApi`. Which model and revision is shown, and what a
rebuilt IFC does to it, is `src/frontend/lib/model-session.ts`, with no three.js in it: the engine
gives it the scene work as ports (load, dispose, leave walk mode), so its ordering rules are unit
tested with fakes (`tests/model-session.test.ts`). Rebuilds run on the serial queue in
`lib/sequencing.ts`, one after another and after any view change ahead of them; a model or revision
choice does not wait on the queue, so a rebuild checks the shown name again before it swaps a model
in. The rules the engine applies to the storey selection and the framing are pure functions with no
three.js, unit tested without a browser: `?storeys=` and the selector's notches in `lib/storeys.ts`,
what the camera frames in `lib/framing.ts`, and the camera spec, fit factor and view labels in
`lib/view.ts`. The Changes panel's counts and lists are `changesState` in `lib/changes.ts`, and the
revision tree's rules (which rows reopen, what Diff compares against, the tooltips) are in
`lib/revision-tree.ts`, both unit tested. The section sweep's rules (which units a floor change shows,
how high its plane reaches, which fade in or out, how an ease advances) are `lib/sweep.ts`, unit
tested; `scene/storey-motion.ts` keeps the plane, the opacities and the frame loop. The viewer styles'
rules with no three.js are `lib/view-style.ts` (the four style ids, their labels and descriptions,
`parseStyle` and which styles are post-processed) and `lib/ground-plane.ts` (the height of the grids, the
model's ground level), unit tested too. Revision choices,
rebuilds and view changes share the frame hold there, so the renderer draws only when none is in
flight. Each tool or mode is a module beside the engine,
created with the `SceneContext` (`context.ts`, types plus the shared `FADE` constant), which reads engine-owned state through
accessors so a module never holds a stale load-time value:

- `measure.ts` — the measurement tool, its layer, pick queue and pointer listeners.
- `walk.ts` — first-person mode, pointer lock, keys and the walk loop.
- `identify.ts` — the hover label, its pick queue and the per-item id map.
- `dress.ts` — Diff highlights, outlines, ghosts and the plan fade.
- `storey-motion.ts` — the section sweep, its plane and the retarget chain.
- `labels.ts` — room and dimension labels, plan layers and constraint labels.
- `diff-mode.ts` — the revision diff, its status map and the changes panel.
- `style.ts` — the switchable style (plan, ifc, blueprint, drawing-wash, drawing-shade): plan-style shader
  patches, stair banding, the background and grid (which lies at the model's ground level,
  `lib/ground-plane.ts`, ranked among coplanar surfaces by `grid-depth.ts`), and the current style's effect.
- `sun.ts` — the opt-in sun for the `ifc` style: its directional light, the shadow camera fitted to
  the model and ground, the per-tile caster and receiver flags, and the section plane mirrored into
  the shadow pass.
- `post.ts` — `StyledRenderer`, the renderer that draws an effect's frame in two stages (the
  building through the composer, then the overlays over the result); `effects/` holds one
  `StyleEffect` per post-processed style and their passes and shaders.
- `overlay-mark.ts` — marks the scene children (labels, constraints, measure layer, billboards) that
  an effect never touches and that are drawn after it.

A module adds its DOM listeners with `{ signal: ctx.signal }`, so `ViewerApi.dispose()` removes them
all when React cleans up the effect that made the viewer (a Fast Refresh or a remount); the engine
undoes its camera-controls and OBC subscriptions there too, waits for queued work, loads and a floor
sweep to stop, then disposes the models and the components. Once dispose starts, `ctx.store` drops
writes and the engine stops writing the URL and the test counters, so a late task cannot change what
the next viewer shares. The `window.__elmstead*` hooks that the snapshot driver and the browser
tests read are declared once, in `src/shared/viewer-hooks.ts`.

### Dependencies between modules

```mermaid
flowchart TD
  subgraph shared["src/shared (browser-safe)"]
    schema
    geometry
    plan
    diff
    constraints
    styles
  end
  subgraph backend["src/backend (Node)"]
    cli
    checks
    backendConstraints["constraints"]
    ifc
    model
    render
    paths
  end
  subgraph frontend["src/frontend (browser)"]
    viewer
  end

  viewer --> schema & geometry & plan & diff & constraints & styles
  cli --> checks & backendConstraints & ifc & render & paths & diff
  backendConstraints --> schema & geometry & checks & paths & constraints
  model --> schema & geometry
  ifc --> schema & geometry & checks & styles
  render --> schema & geometry & plan & checks
  plan --> schema & geometry
  geometry --> schema
  diff --> schema
  constraints --> schema & geometry
```

`schema` depends on nothing in the project. `geometry` depends only on schema types. `plan`,
`diff` and the shared constraint contract depend only on shared modules. `src/backend` may import
`src/shared`; `src/shared` imports neither `src/backend` nor `src/frontend`, and
`tests/frontend-boundaries.test.ts` enforces that direction. The CLI is the only module that
touches the filesystem layout of `out/`.

## Key technology choices

| Concern        | Choice                                                             | Why                                                                                                                        |
| -------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Schema         | zod 4                                                              | one definition gives the TypeScript types, runtime validation and the JSON Schema export                                   |
| IFC writing    | web-ifc (ThatOpen)                                                 | typed IFC4 entity classes and a mesher in the same library, so the writer's output can be checked straight away            |
| IFC validation | IfcOpenShell via `uv run`                                          | the reference open-source validator, including EXPRESS rules; uv keeps it to one locked script with no manual Python setup |
| Plan rendering | hand-written SVG + resvg                                           | deterministic, no browser needed, and the SVG can be read and snapshot-tested                                              |
| 3D viewing     | @thatopen/components + three.js, Playwright for headless snapshots | renders the real IFC; the same page works interactively and headless                                                       |
| Viewer UI      | React 19 + Vite + Blueprint                                        | component state for the controls; the scene stays imperative on ThatOpen                                                   |
| Running TS     | tsx, with `tsc` used only for type-checking                        | no build step; models are imported directly                                                                                |

All dependency versions are pinned exactly in `package.json` and `validator/validate.py`.
