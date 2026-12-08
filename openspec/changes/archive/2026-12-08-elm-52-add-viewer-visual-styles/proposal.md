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
- Defaults do not change: `plan` interactively and `ifc` in snapshots (`?snapshot=1`).
- The grids lie at the model's **ground level**. The `ifc` style's grey grid, and the blueprint's
  drafting grid, lie at `building.groundLevel` (0 when omitted), the level of the IFC's ground slab,
  whichever storeys are shown, instead of at the lowest point of the model (`ifc`) or of the meshes
  shown (`blueprint`, per frame). For a model with a basement that is the street, not far below it.
  The `ifc` grid is one-sided (seen from above), and ranked in the depth buffer between the floors and
  the ground so it reads as lines on the ground and is not drawn over floors.
- The blueprint's drafting grid is the ground plane's, at every camera height and zoom: it is seen
  from above only, its lines converge to the horizon, and each level fades as its cells approach the
  size of a pixel. It is not cross-faded onto an upright plane behind an elevation, so a flat
  elevation shows plain paper.
- Because snapshots are `ifc` and draw that grid, the 3D snapshot PNGs taken by `npm run render` are
  **not** byte-for-byte what they were before this change: the grid plane moved, so the grid's lines
  are drawn in other places in every `ifc` 3D PNG (five views, and Diff views). What does not change:
  the plan drawings and the `plan` picture (the plan has no grid; it was hashed against `main` when this
  change was made, and no test compares anything with `main`), the `sketch` picture (it draws no grid, so
  the grid moving cannot change it), and, in an `ifc` picture, every pixel the grid does not touch (the
  building, the ground, the labels).
  Nothing here changes the IFC or any file `build` writes.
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
  and storey behaviour in `plan` and `ifc`. No new dependency is added. The one look that does
  change in `ifc` is where its grid plane lies (above).
- The Ground in the viewer is still a slab at the ground level; the `ifc` style gives it a deeper
  depth bias than the other elements (and only in that style) so the grid on the same level is drawn
  over it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a **Style selector** and `?style=` choose among four styles at runtime without
  reloading; the **Blueprint** and **Sketch** looks are specified; overlays stay
  crisp; snapshots keep their default style. The **Plan style** and **Ground in the viewer**
  requirements stop saying "both styles". A **Grids lie at the ground level** requirement
  says where the `ifc` and `blueprint` grids lie, and **Switching revisions keeps the view** says
  the grid follows the new revision's ground level.

## Impact

- New: `src/frontend/lib/view-style.ts`, `src/frontend/lib/ground-plane.ts` (the ground level in scene
  metres: the one height both grids use), `src/frontend/scene/grid-depth.ts` (the depth ranking of the
  `ifc` grid among the surfaces at the ground level), `src/frontend/scene/post.ts`,
  `src/frontend/scene/overlay-mark.ts` (which objects are overlays, drawn after the effect) and
  `src/frontend/scene/effects/`: `types`, `index`, `patch` and, per style, `blueprint`,
  `blueprint-pass`, `blueprint-palette`, `sketch`, `sketch-pass` and `sketch-shaders`.
- Changed: `src/frontend/scene/style.ts` (runtime switching, per-style patching),
  `src/frontend/scene/engine.ts` (`chooseStyle`, store and URL sync, the post-processing renderer),
  `src/frontend/scene/context.ts` (the renderer type), `src/frontend/state/store.ts` and
  `src/frontend/components/Toolbar.tsx` (the selector, and the Ground switch in blueprint).
- Tests: unit tests for `view-style.ts` and the effect registry and shaders
  (`tests/view-style.test.ts`, `tests/style-effects.test.ts`), and one browser file,
  `tests/viewer-styles.test.ts`, for the core only: the selector, a runtime switch that keeps the
  camera, storeys, revision and Diff, no composer for `plan` and `ifc`, an effect following the window and
  the pixel ratio, the grids at the ground level, crisp labels over an effect and each effect's paper.
  The looks in detail (fills, line width, hatching, speckle, Diff hues) are judged by looking, not tested.
- `docs/rendering.md`, `docs/architecture.md`, `docs/development.md` and the
  `inspect-the-rendered-output` skill (the viewer's styles, selector and `?style=` values), and the
  CI matrix (the `browser-styles` test group).
- `three/examples/jsm/postprocessing` ships with the pinned `three` already installed.
