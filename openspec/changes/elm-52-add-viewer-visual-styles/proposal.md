# Proposal

## Why

The viewer has two presentations, `plan` and `ifc`, fixed when the page loads from `?style=` or from
snapshot mode. There is no way to try another look without editing the URL and reloading the model,
which loses the camera, the shown storeys and any revision or Diff. It also has no room for a look
that needs more than recolouring materials: a hand-drawn sketch needs
screen-space post-processing, and the viewer renders straight to the canvas.

This change is an end-to-end proof of concept of alternative visual styles: a **Style** selector in
the toolbar, a runtime-switchable style system, and two new looks — **blueprint** (blue paper,
white line-work) and **sketch** (hand-drawn ink outlines, paper grain, hatched shading) — both visible in the real viewer.

A third look, **tilt-shift** (a blurred miniature), was built and then parked on the branch
`elm-52-tiltshift-parked`: it did not achieve the intended look and is not part of this change
(see _Parked_ in `design.md`).

## What Changes

- The viewer gains four styles: `plan`, `ifc`, `blueprint` and `sketch`. `plan` and
  `ifc` look exactly as they do now.
- A **Style** selector in the toolbar chooses between them at any time. Choosing a style does not
  reload the model or change the camera, the shown storeys, the revision, Diff, Transparency or any
  switch. `?style=<id>` sets the style at startup in the interactive viewer and in snapshots, an
  unknown value falls back to the default, and the URL follows the selector the way it follows the
  other view state.
- Defaults do not change: `plan` interactively and `ifc` in snapshots (`?snapshot=1`). 3D snapshot
  PNGs taken by `npm run render` are byte-for-byte what they are today.
- The existing two presentations become runtime-switchable: switching `plan` to `ifc` and back
  restores exactly the old look, including materials Fragments creates after the model loads.
- A small post-processing pipeline draws a style's screen-space effect. It is used only by styles
  that ask for it; for `plan` and `ifc` the render path is today's direct render.
- Labels, constraint billboards, measure markers and the other sprite overlays are drawn crisply
  after the effect, never through it.
- Each new style is one self-contained effect file in a registry, so a style can be improved without
  touching the pipeline, the selector or any other style. The two ship as finished looks, each
  with its own shaders, palette and tests.
- Styles are deterministic: every effect is a pure function of position and screen coordinates,
  never of time, so a snapshot is reproducible.
- Not changed: the schema, the models, the IFC, the plan drawings, the checks, and the stair, ground
  and storey behaviour in `plan` and `ifc`. No new dependency is added.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a **Style selector** and `?style=` choose among four styles at runtime without
  reloading; the **Blueprint** and **Sketch** looks are specified; overlays stay
  crisp; snapshots keep their default style. The **Plan style** and **Ground in the viewer**
  requirements stop saying "both styles".

## Impact

- New: `src/frontend/lib/view-style.ts`, `src/frontend/scene/post.ts`,
  `src/frontend/scene/overlay-mark.ts` (which objects are overlays, drawn after the effect) and
  `src/frontend/scene/effects/`: `types`, `index`, `patch` and, per style, `blueprint`,
  `blueprint-pass`, `blueprint-palette`, `sketch`, `sketch-pass` and `sketch-shaders`.
- Changed: `src/frontend/scene/style.ts` (runtime switching, per-style patching),
  `src/frontend/scene/engine.ts` (`chooseStyle`, store and URL sync, the post-processing renderer),
  `src/frontend/scene/context.ts` (the renderer type), `src/frontend/state/store.ts` and
  `src/frontend/components/Toolbar.tsx` (the selector, and the Ground switch in blueprint).
- Tests: unit tests for `view-style.ts` and the effect registry and shaders
  (`tests/view-style.test.ts`, `tests/style-effects.test.ts`), and browser tests for the selector,
  a runtime switch that keeps the camera, crisp overlays and unchanged `plan`/`ifc` pixels
  (`tests/viewer-styles.test.ts`), for Transparency and overlays over an effect
  (`tests/viewer-style-features.test.ts`), and per look
  (`tests/viewer-style-{blueprint,sketch}.test.ts`, `tests/viewer-sketch-behaviour.test.ts`).
- `docs/rendering.md`, `docs/architecture.md`, `docs/development.md` and the
  `inspect-the-rendered-output` skill (the viewer's styles, selector and `?style=` values), and the
  CI matrix (the `browser-styles`, `browser-style-features`, `browser-style-blueprint`, `browser-style-sketch` and `browser-sketch-behaviour` test groups, one per heavy file).
- `three/examples/jsm/postprocessing` ships with the pinned `three` already installed.
