# Design

## Context

See proposal.md for the motivation and specs/ifc-viewer/spec.md for the required behaviour.

`src/frontend/scene/style.ts` picks a `Presentation` of `"ifc"` or `"plan"` once, from `?style=` or
snapshot mode, when `createStyle` runs. Plan style is a set of patches to
`THREE.MeshLambertMaterial`s through `onBeforeCompile` (tops in the wall colour, slab undersides,
sills, the terrain fade, the stair banding), plus a white background and no grid. `engine.ts` calls
`style.patchMaterial` from the Fragments material hook for every material Fragments creates, and
`style.apply()` after a model loads. Nothing can change the style afterwards.

The renderer is an `OBC.SimpleRenderer`, drawn directly to the canvas. Labels, constraint
billboards and measure markers are `THREE.Sprite`s (and overlay meshes) in the same scene, so a
screen-space effect applied to the whole frame would blur or tint them.

View state elsewhere in the engine is mirrored three ways: a `viewState` flag, the zustand store the
React toolbar reads, and the URL by `history.replaceState`; a change goes through `applyViewChange`,
which holds the frame so no half-styled frame is drawn.

## Goals / Non-Goals

**Goals:**

- Switch style at runtime, with no reload and no change to camera, storeys, revision or Diff.
- Make `plan` and `ifc` switchable and exactly as they look today.
- A post-processing seam that costs nothing for `plan` and `ifc`.
- Looks that are each one file, so they can be developed independently.
- Deterministic output, so a snapshot can be reproduced.

**Non-Goals:**

- A style that changes geometry, adds lights, or textures the model.
- Styles in the plan SVG/PNG drawings, which are not the viewer.
- User-defined styles at runtime, or a settings screen. The registry is a source-level extension point.
- Animated effects.
- New dependencies.

## Decisions

### The style list is a pure module

`lib/view-style.ts` holds the four ids, a label and one-line description for each, `parseStyle`
(an unknown value, or none, gives `plan` interactively and `ifc` in a snapshot) and
`isPostProcessed(id)`. It has no three.js or DOM import, so it is a unit test, and both the toolbar
and the engine read the same list.

_Alternative:_ keeping the id list in `style.ts` — rejected because the toolbar would then import
scene code, which the frontend boundary test forbids.

### One `StyleEffect` per new style, in a registry

```ts
interface StyleEffect {
  readonly id: StyleId;
  readonly background?: THREE.ColorRepresentation; // scene background while active (the IFC grey when omitted)
  readonly grid?: boolean; // grid visibility while active (true when omitted)
  // optional per-material shader patch, by the IFC colour the material carries; compose with chainShaderPatch
  patchMaterial?(m: THREE.MeshLambertMaterial, kind: MaterialKind | undefined): void;
  createPasses?(ctx: EffectContext): Pass[]; // post-processing passes, in order; having them makes the style post-processed
  update?(ctx: EffectContext): void; // per-frame uniforms, before each frame
  dispose(): void; // what the passes do not own; the renderer disposes the passes
}

interface EffectContext {
  // updated in place before each frame: read, never keep
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene; // update() runs with the overlays visible; the passes draw without them
  readonly camera: THREE.Camera; // another object after a perspective/orthographic switch
  readonly width: number; // device pixels
  readonly height: number;
  readonly pixelRatio: number;
  readonly xray: boolean; // the Transparency switch, from the viewer's state, never inferred from materials
}
```

`xray` is in the context because the first blueprint build inferred Transparency from the walls'
material opacity, and Fragments keeps faded copies of materials after Transparency is off (and a
hidden storey's copies rest a little above 4 percent opacity), so hidden lines stayed on. The
renderer's `xray()` provider is pointed at `viewState.xray` by the engine, and `StyledRenderer`
copies it into the context each frame.

`effects/patch.ts` has `chainShaderPatch`, which an effect's `patchMaterial` uses to add to the viewer's
own patch on a material rather than replace it. `effects/index.ts` maps an id to a factory (`createBlueprintEffect`, `createSketchEffect`), and `plan` and `ifc` are not effects: they stay in `style.ts`. The
foundation fixed this interface and registry so that the effects could be developed by
editing only their own files and tests. Each look is one effect file (`blueprint.ts`, `sketch.ts`)
with its passes, shaders and palette beside it (`blueprint-pass.ts` and `blueprint-palette.ts`,
`sketch-pass.ts` and `sketch-shaders.ts`). Blueprint and sketch draw the scene a second time with an override material
into a G-buffer of normals and depth (cut by the same clipping plane as the colour pass, so a
storey sweep cuts both), and read it to find their line-work. Blueprint replaces the background with
paper and the ground with a drafting grid.

### The G-buffer pass for blueprint and sketch

An edge detector on the colour picture would find the fills' hatching, the sketch's wash and every
light change, so both line-drawing styles draw the scene a second time with an override material
(`scene.overrideMaterial`, with the background and clear state saved and put back) into a half-float
target: the face normal from screen derivatives (so faceted whatever the mesh's own normals say), the
distance from the camera and, for blueprint, the element class. The class is looked up from the
material the mesh had before the override, in `onBeforeRender`, because three.js gives the override
no other way to know it. The override material is `clipping: true` with the clipping chunks, so the
storey sweep (a global clipping plane) cuts the G-buffer with the colour picture. Lines, points and
materials with opacity below a limit (`GONE_OPACITY` 0.1, shared by blueprint and sketch, which is above the 0.0408 Fragments
leaves a hidden storey at) are not drawn into it.

Blueprint's G-buffer is two texels per CSS pixel and never fewer than one per device pixel, held to
12 million texels (so a 4K canvas at a pixel ratio of 1 does not get a 33-megatexel buffer), clamped
to the smaller of the GPU's texture and renderbuffer limits (an over-wide canvas used to give an
incomplete framebuffer and no building). Four sub-pixel taps per output pixel anti-alias the lines.
Under Transparency a second G-buffer draws only the classes in `BEHIND`, which gives the dashed
hidden lines. Sketch's buffers are cleaned of specks (morphological opening and closing plus a
slope-aware despeck pass) before ink is found, because a hairline crack in the geometry or a speck of
it otherwise becomes a dash of ink.

Blueprint's hidden-line G-buffer is made the first frame Transparency is on and disposed when it goes
off (the viewer reports its texture count in `__elmsteadRenderInfo().textures`; no test follows it
across solid, Transparency and back, so that is judged by looking), and
the dashes' phase is measured along the edge using the perpendicular of the first of the four
detection directions that fires, so they follow diagonal edges too (a phase taken from x + y smeared
into bands). Sketch draws its second buffer only while something is faded (the targets are allocated
regardless), and both geometry buffers are multisampled when the canvas is, at full resolution.

### Transparency and hidden storeys in the effects

Fragments hides a storey by fading its materials to nothing and leaves them resting a little above 4
percent opacity, and a storey sweeping in or out passes every opacity on the way. A line-drawing
effect would ink those, so blueprint and sketch leave out any material below `GONE_OPACITY` (0.1,
in `effects/types.ts`, one value for both). Sketch treats a `transparent` material below
`GHOST_OPACITY` (0.97) as faded, which is Transparency and glazing, and inks it in its own buffer as
a lighter ghost. Blueprint reads Transparency from the viewer's switch (see `xray` above) and draws
the edges of what stands behind the shell as dashes.

### The grids lie at the ground level

The `ifc` style's grid sat 1 cm under the lowest point of the model's bounding box, and the blueprint's
1 cm under the lowest visible mesh (found each frame, so it moved when a storey was hidden). For a
model with a basement that is far under the street, and with the Ground slab on it was hidden under the
ground. The user asked for it at floor level, which is the model's **ground level** (`building.groundLevel`
mm, 0 when omitted), the level the IFC writer and the viewer already put the ground slab's top face at.

- **One source.** `groundPlaneY(model)` in `lib/ground-plane.ts` is `groundLevel / 1000` (the scene is the
  IFC's coordinates in metres, Y up, no offset) and 0 for a viewer with no model JSON. `Style.setModel`
  (called by `load()` with the model JSON on every model or revision load) moves the `ifc` grid there and
  keeps it as `groundY()`; the renderer gives it to an effect as `EffectContext.groundY`, which is the
  blueprint's grid height too. Neither style traverses the scene to find a height.
- **Coplanar surfaces.** The grid is at exactly the ground's top face, which in most models is also the
  ground floor's slab top. A lift of a few millimetres would put the grid over the floors inside the
  building, so the grid is not lifted and a polygon offset ranks the three coplanar surfaces
  (`scene/grid-depth.ts`): elements 1 (Fragments' own), the grid 2, the ground 3 (furthest). The grid is
  drawn after the ground (`renderOrder` 1, because the ground is solid beside the building), writes no
  depth and is one-sided (`BackSide`: the plane is OBC's XY plane flipped to XZ), so from below the
  ground it is not drawn through the walls and floors above. The ground's deeper bias is applied only in
  the `ifc` style, the only one whose scene has the grid, so the other styles' pictures are as they were.
  Checked with a negative control for each: a grid with the floors' rank draws over the floor; a ground
  with the grid's rank hides the grid; a double-sided grid shows from below.
- **Blueprint** draws its grid on the paper, only where no building was drawn, so it needs none of that
  and lies exactly on the ground level, on that plane only (see _The blueprint grid is the ground
  plane's_).

### The blueprint grid is the ground plane's

The `ifc` grid is OBC's `SimpleGrid`: a plane mesh following the camera, drawn by a shader that
computes its lines with `fwidth` and fades them by distance, so it always reads as lines on the ground.
The blueprint instead ray-casts the ground plane per pixel in its composite shader and draws the
drafting grid there. That is the right place for it — the paper exists only where no geometry was
drawn, so a mesh would need a G-buffer class, a copy of the paper shading inside it and exclusions in
the edge detector to draw the same picture — but three parts of the first version misbehaved at low
angles and close zooms, and a fourth was invented to compensate for them:

- **No angle gate.** The grid is drawn whenever the ray points down (`dir.y < 0`) and meets the plane
  ahead (`t > 0`). The first version faded it out below a minimum grazing angle, which switched the
  floor grid off exactly when the camera was standing on the floor. This condition is exactly "seen
  from above", so a camera below the plane draws no grid either.
- **Each line family fades by its own screen spacing.** For each axis, the shader finds the pixels to
  the nearest line and the pixels per cell, and fades that axis's coverage as the cells approach the
  pixel size (`smoothstep(4·pixelRatio, 12·pixelRatio, pixels per cell)`); the larger of the two axes
  wins. The first version culled a whole level by the worst axis, so an oblique view lost the level
  even where one family was still well spaced and the grid stopped short of the horizon. _Alternative:_
  OBC's `1 - min(line, 1)` with no cull — rejected because it leaves a bright band where the cells
  become sub-pixel, visible at the horizon in the `ifc` style's grazing pictures.
- **No focus fade.** The grid is drawn wherever the ground is visible. The first version faded it over
  a radius set by where the camera looked, which cut it off partway across the picture when zoomed in.
- **No upright grid.** The first version cross-faded a second grid onto a vertical plane through the
  building, facing the camera's heading, so a flat elevation had graph paper behind it. The plane was
  screen-parallel and unrelated to the floor: at grazing angles and from below it filled the frame and
  made the building float in front of a backdrop. The user chose to drop it; a flat elevation now
  shows plain paper. With it went `uWallP`, `uWallN`, `uWallR`, the camera heading that set them, and
  the scene traversal in `FrameTracker` that found the building's centre. The effect keeps a two-field
  state (`gridY`, `xray`) fed straight from `EffectContext`.

The four metre levels (0.2, 1, 5, 25 m) and their widths (1, 1, 1.5, 1.5 CSS px) stay: the per-level
fade is now what selects them at a given zoom.

- **What changes in a picture.** The `ifc` snapshots: the grid's lines are elsewhere (and now visible on
  the ground, which used to cover a grid that lay below it). `plan` has no grid and `sketch` draws none, so
  moving the grid does not change either. The plan pictures were hashed against a `git archive` of
  `origin/main` when the change was made and matched; no test compares anything with `main`, and `sketch` is
  not on `main`.
  The IFC and every file `build` writes are unchanged.
- **Not done.** A grid at the ground level of a revision's _base_ model for Diff ghosts (a ghost is drawn
  where it was; the grid follows the model shown). A bottom view (the grid is one-sided).

### Blueprint hides the terrain, and the Ground switch follows

The viewer's ground fades to transparent at its edge, which on blue paper is a pale halo, and it
would cover the drafting grid. Blueprint therefore makes the terrain's materials invisible (restoring
them in `dispose()`) and the effect draws a grid on the ground plane in its place. The **Ground**
switch would then do nothing, so it is disabled in blueprint and shown off (`state.ground &&
groundDrawn`, so it returns to its old value when another style is chosen), with a visible note
(`aria-describedby`) and a tooltip saying why, and `__elmsteadGround` reports no ground there
(`drawsGround` in `lib/view-style.ts`, one place for both). The first version showed it on while
disabled, with the reason only in a tooltip.
Sketch keeps the ground as a ragged wash (a patch makes it flat grey, marked so the pass leaves it out
of the ink buffers, and the shader turns its fade into the wash edge).

### Overlays keep the plan's colours

A first version of blueprint recoloured the labels and dimension lines (pale text, pale lines) so
they read on the blue paper. It was behind a switch that was always off, because the shared viewer
test requires every overlay to be identical to `ifc` style, and it was deleted with its constants
rather than shipped dead (`blueprint-overlay.ts` is gone). The overlays are therefore never recoloured, in any style, and in
blueprint a room label is dark ink on a white halo, a pale chip on the paper. That is a known
limitation, not a decision about what looks good: recolouring would need a change to the overlay
contract (and its test) that this change does not make.

### Where an effect cannot run

`StyledRenderer` falls back to a plain direct render, the style's material look with the building
visible, with one console warning, when the context has neither `EXT_color_buffer_float` nor
`EXT_color_buffer_half_float`, since the effects render to half-float targets and an incomplete
framebuffer would otherwise leave an empty frame. After a lost WebGL context the base renderer swaps
in a new `WebGLRenderer`, so the composer is released and rebuilt (and with it the effect's passes)
when it was made on another renderer. In that fallback the effect's per-frame `update` still runs
(the blueprint's pixel-ratio uniform and grid height are read from it), and the renderer's
`postProcessing` reports whether frames go through a composer _now_, so it reads false there. A
renderer with no size (its container is hidden) also draws straight and keeps its composer at its
last size, since a render target of 0 x 0 is an invalid framebuffer and GL logs an error each frame.

A lost context is only half recoverable: the composer is rebuilt, but the viewer is then blank in
every style, with `byteLength` errors in the console (reproduced with `?style=ifc`, so it is not a
style's doing and the change does not make it worse). Fragments releases the model's CPU-side
geometry once it has uploaded it, so there is nothing to upload to the new context, and the
lost-context rebuild above cannot bring the model back from this side. That needs a change in
Fragments or OBC and is not part of this change. With no model JSON beside the IFC the grids use the
datum, 0 (documented under _The grids lie at the ground level_).

_Alternative:_ one big switch in `style.ts` — rejected because several looks edited in parallel would
conflict, and the post-processing code would be tangled with the material patches.

### Runtime switching of the material patches

`onBeforeCompile` runs only when a program compiles, so a patch applied to a material that has
already been drawn does nothing until the program is rebuilt. Each patch therefore sets a distinct
`customProgramCacheKey` (the existing ones already do; the unpatched look gets its own) and
`needsUpdate = true`. `createStyle` remembers every material it has been asked to patch, so a switch
re-walks them. Fragments also creates materials after load: faded xray copies when Transparency is
used and the stair materials, so the Fragments material hook patches or unpatches each new material
by the style current at that moment, and `setStyle` re-applies to the existing set. Unpatching deletes the
material's own `onBeforeCompile` and `customProgramCacheKey`, so three.js's defaults apply again, and
plan to ifc to plan restores exactly the old shaders.

A distinct key is not enough on its own. three.js keeps a material's `uniforms` from the last program
it compiled, and for a key it has already built for that material it reuses the program without
running `onBeforeCompile` again, so a material switched back to an old key would draw with the other
program's uniforms (the plan's wall-top colour would be missing). Each re-patch therefore also calls
`renderer.properties.remove(material)`, so the next draw takes the material through the compile path
afresh; the GL program itself is still shared by key, so nothing compiled before is compiled again.
A material is re-patched only when its patch (the viewer's patch for its colour and style, and
whether the effect patches) changes, so a switch touches the wall, slab and sill materials and no
others, and a material that was never patched and still is not is left alone.

The viewer's one `SceneContext` is read by name for the style, so no module caches it.

### The render seam: a SimpleRenderer subclass

`post.ts` subclasses `OBC.SimpleRenderer` (`StyledRenderer`) and overrides `update()`. When the active style has no
passes it calls `this.three.render(scene, camera)` exactly as the base class does, so `plan` and
`ifc` produce the same frames, byte for byte, as before. When it has passes it renders through a
three `EffectComposer` (`RenderPass`, the effect's passes, then `OutputPass` for colour space and
tone mapping), with half-float targets. Only the target the render pass draws the scene into is given
depth and, when the canvas is antialiased, 4 samples; the composer's other target only receives
full-screen passes and has neither (the first version gave both the same, which doubled the
multisampled memory for nothing). The
composer is created lazily on the first post-processed frame and follows the renderer's size and
pixel ratio, checked at the start of each post frame (`setSize`, `setPixelRatio`), since the base
class's `resize` is an instance field that a subclass cannot wrap. It is disposed, with its render targets and the effect's passes, when the style leaves a
post-processed one and when the viewer is torn down.

_Alternative:_ replacing the render loop in `engine.ts` — rejected: the base class already owns
resize, the frame hold (`renderer.enabled`) and the world loop, and the subclass keeps all three.

### Sprites are drawn after the effect

The overlay objects are not part of the building and must stay legible, so the post pipeline renders
in two stages: the scene with every overlay hidden goes through the effect passes (all of them, so an
effect that renders the scene itself, for depth or normals, never sees a label); the composer's
result is written to the canvas; then the overlays are rendered over it with `autoClear` off, the
background dropped and the depth buffer cleared, so they are drawn in front of the effect and are not
occluded by building depth (a constraint label, which depth-tests in the direct render, is therefore
never hidden by a wall under an effect). The overlays are the direct children of the scene marked
with `markOverlay` (`scene/overlay-mark.ts`): the room and furnishing label groups, the constraints
group, the measure layer, and every billboard sprite, so the hover label is one too. The renderer
reads only the scene's children, so a new overlay group is hidden in the effect passes by marking it
with one line. The scene's other direct children are hidden for the second stage, except lights.

### `chooseStyle` follows the other view toggles

The store's `style` is set at once, so the selector shows the choice before the queue reaches it (a
controlled select otherwise snaps back to the old style, and the next key press starts from there,
losing presses). A `latestStyle` guard then skips any queued choice that is no longer the last, so
several quick choices draw only the final one. When the choice is reached, `viewState.style` is set,
mirrored into the store, written to `?style=` with `replaceState` (as `toggleGround` does for
`ground=0`; the default style is removed from the URL), and applied on the view-change queue with
the frame held, so a switch lands complete and a second request cannot interleave, then dissolved
in with the same crossfade Diff and Transparency use. It does not go
through `applyViewChange`, which also rebuilds the labels, Diff and dressing: a style changes how the
scene is drawn, not what is in it, so those are left as they are. The style is applied to the scene
(materials, background, grid, effect); the model, camera and every other flag are not touched, so a
switch is cheap and keeps the view. Choosing the style in use returns before anything changes.

### The selector is a Blueprint.js `HTMLSelect`

One `HTMLSelect` (id `style`) of four options, in the Model group directly below the Levels slider and
above the Room Labels switch, in a `nav-field` with a visible **Style** label (`htmlFor`) and the current style's
description beneath it (the select is `aria-describedby` it), and each option's description as its
tooltip. The first version had a tooltip only; it was the one control in the bar with no visible
name. The select is disabled until a model is shown. A select, not a segmented control, because four
options with labels and a description fit a single row and will take more later without reflow. Its
options come from `view-style.ts`.

A native select keeps keyboard focus after a pointer choice, which would leave the viewer's keyboard
shortcuts (Up and Down for the storeys) dead. `useReleaseFocusAfterPick` in `Toolbar.tsx` blurs the
select after a pointer or scripted change, and the model select likewise, but keeps focus while the
user steps through the options with the keys, so arrow stepping still works. Such a user's shortcuts
stay dead until they leave the select, as before.

### Determinism

An effect is a pure function of the render target's contents, the camera, the size and the screen
position: no `performance.now`, `Math.random` or frame counter. Noise (the sketch's wobble and
grain) is a hash of the screen position or world position. Snapshots are therefore reproducible, and
a picture drawn twice is the same picture. No test renders a style twice and compares bytes now
(they were cut, task 6.11), so this is judged by looking.

## Risks / Trade-offs

- **A material keeps the old look after a switch.** `onBeforeCompile` is silent until recompile. →
  the distinct cache keys and `needsUpdate`, a unit test that plan to ifc to plan restores the
  original patches (`tests/style-effects.test.ts`) and a viewer test that plan to ifc to plan gives
  the plan's pixels back (`tests/viewer-styles.test.ts`), so a stale program is a test failure rather
  than a visual surprise.
- **Materials created after the switch miss the patch.** Fragments creates xray copies and stair
  materials late. → the material hook patches by the style current at creation. Transparency and
  stairs are not covered by any test now (the switch tests were cut to the core, task 6.11) and are judged
  by looking.
- **Sprites distorted or hidden by an effect.** → the two-stage render; a viewer test compares the
  strongly drawn label pixels in `ifc` and under blueprint, for room and furnishing labels on a
  furnished copy of the cottage that the test publishes; constraint labels, spans, measurements and the hover label are judged by looking.
- **The drafting grid reaching the horizon.** Drawn to the horizon at eye level, the grid could leave
  a bright band or moiré where its cells become sub-pixel. → each axis's lines fade as their cells
  approach the pixel size (_The blueprint grid is the ground plane's_); validate at pixel ratios 1
  and 2, at eye level and at a grazing angle, on the cottage and on elmstead. If a band remains, add a
  distance fade keyed to the camera's distance from the ground point.
- **Resize and pixel ratio.** A composer's targets are sized once. → the renderer subclass resizes
  the composer with the canvas and takes the pixel ratio from the renderer; a viewer test resizes the
  window with an effect on and checks the composer and the frame follow it.
- **Snapshot determinism.** `preserveDrawingBuffer` and antialiasing interact with a composer
  (multisampling is off in the composer unless asked for). → effects are pure of time; a post style
  keeps the snapshots' own `antialias` option and multisamples only the scene's target; `plan` and
  `ifc` never enter the composer, so the composer does not change their pictures (checked with `cmp`
  on the example cottage's five 3D PNGs against `main` when the styles landed). The grid plane's move to
  the ground level (_The grids lie at the ground level_) later changed the `ifc` pictures, and only
  where the grid is drawn; `plan` and `sketch` draw no grid, so they are not changed by it (the plan's pictures matched `main` when
  hashed, no test compares with `main`).
- **Software WebGL cost.** Headless Chromium renders with SwiftShader, and a composer adds full-screen
  passes (the sketch and blueprint ones sample the depth/normal buffers). → effects use few passes,
  prefer one multi-tap pass to several, and the style tests render small viewports on one shared page
  (task 6.11). The existing viewer tests pin `?style=plan` or `?style=ifc`, so they never enter an effect.
- **Tone mapping and colour space.** A composer renders in linear and needs `OutputPass` to match the
  direct path. → `OutputPass` closes every chain. The effects' colours are not tested (the colour tests were cut,
  task 6.11): each effect's paper is checked in `tests/viewer-styles.test.ts`, and the rest is judged by looking.
- **Static `?style=` links and tests that pin a style.** Existing tests keep passing `?style=plan` or
  `?style=ifc`; the parser still accepts both. A bad value used to behave as the default and still
  does.

## Known limitations

These shipped on purpose or were judged not worth the risk, and are documented for a follow-up:

- **Every effect redraws every frame, even idle.** Skipping frames needs reliable dirty tracking of
  the camera, the scene, Fragments' asynchronous material and visibility changes, the fades, resize
  and view state; a mistake there shows stale frames, which is worse than the cost. The plan style
  redraws every frame too. A follow-up could add an invalidation mechanism.
- **Memory.** An effect's targets are half-float, and the one the scene is drawn into is
  MSAA-sampled and has depth when the canvas is antialiased. Blueprint adds a G-buffer (two texels per
  CSS pixel, held to 12 million texels) and a second under Transparency; sketch adds six
  targets at full resolution (a geometry buffer, a cleaned copy and, for faded surfaces, the same
  again, and two scratch targets for the speck filter). Capping the pixel ratio or a
  lower buffer scale are the levers, and are a look and performance trade for the owners.
- **Switching into an effect compiles its shader programs afresh** (a new effect per switch). The
  switch holds the frame and cross-fades, so it shows no half-drawn frame, but a real GPU may hitch.
- **Constraint labels and spans are never hidden by a wall under an effect** (see Sprites are drawn
  after the effect): the second stage clears depth so overlays stay in front.
- **Blueprint's overlays are not recoloured**, its hidden lines cover the nearest hidden object only
  (nothing behind another hidden object, and no walls or slabs inside a wall), its G-buffer is
  double-sided so a back face the
  colour pass culls can add a line, and very thin, dense detail can merge into a white mass because
  line width is fixed in CSS pixels. The line pass is about 68 texel fetches per pixel at a pixel ratio
  of 1, doubled under Transparency, and slow in software GL. Its grid's height was once found each frame
  from the visible meshes, so hiding a basement raised it; it is now the ground level, which hiding a
  storey does not change (_The grids lie at the ground level_), and no part of the scene is traversed
  each frame.
- **Sketch** can lose silhouette ink on features under about 4 CSS px wide with little depth relief,
  has a regular sawtooth on near-vertical creases, can leave faint dashes along a near-coplanar roof
  seam at pixel ratio 2, and its ground wash turns blotchy under Transparency. Its ink near a Diff
  wash is tinted only where the wash is pale and chromatic. Its hatching thresholds were tuned to the
  viewer's lights, and the shade on the ground leans a fixed screen direction, not the light's. It
  needs `patchMaterial` to mark every terrain material, or the ground gets an outline. It is the
  slowest style in software GL.
- **The lost-context rebuild has no test, and cannot restore the model.** The skip for a GPU without
  float render targets and the draw-straight path for a hidden container are tested
  (`tests/viewer-styles.test.ts`); the composer's rebuild after a lost context is in `post.ts` and no
  test forces it, so the spec does not require it. The viewer is blank after a restore whatever the
  style (see _Where an effect cannot run_).
- The effects render at the display's pixel ratio with no cap, and are checked only in headless
  Chromium's software GL.

## Open Questions

- ~~Whether the **Style** selector belongs with **Camera**, or as its own group.~~ Decided: it sits
  in the Model group, below the Levels slider and above the labels switches, with no group of its own, to
  keep the sidebar's height. (It first sat under the model select, above the Model group; it moved next to
  the controls that change what is drawn.)
- ~~Whether `blueprint` should hide the ground.~~ Decided: it does, because its drafting grid stands
  in for it. The Ground switch is disabled in that style, with a tooltip saying why (`drawsGround`
  in `lib/view-style.ts`).
- Whether a post-processed style should be allowed in `npm run render`'s default snapshot set. It is
  not: the snapshots stay `ifc`, and a snapshot of another style is requested with `?style=`.

## Parked

**Tilt-shift** was built, tested and documented in this change as a fifth style, then dropped: it
did not achieve the intended look, so the viewer ships four styles. The complete implementation (the
effect, its grade and lawn, `tests/viewer-style-tiltshift.test.ts`, the docs and the spec
requirement) is kept on the local branch `elm-52-tiltshift-parked` (commit `f0450ba`). `?style=tiltshift`
is now an unknown value and gives the mode's default. No shared code was left behind for it: the
viewer's `uGroundBox` and `uGroundFade` terrain uniforms, the effect seam and the renderer were all
there for other styles before it.

What was learned, for anyone who picks it up:

- A screen-space band (sharp middle, blur growing with the row's distance from it) looks flat from
  the top and in elevations, where the band cuts across the building instead of following depth. A
  real tilt-shift blurs by distance from the focal plane, so it wants a ground and a horizon, which
  the `StyleEffect` contract cannot give an effect (it has the picture, the camera and the size, not
  the depth of the model).
- Overlays (labels, dimensions, constraints) are drawn crisp over the result by design, so over the
  blurred bands they look like a screen overlay and break the illusion; blurring them would break
  the guarantee that overlays are never changed by an effect.
- The band and the vignette are relative to the whole canvas, which the sidebar partly covers, so the
  building could look off-centre, and the blur has no per-object depth, so a sharp object just
  outside the band was a little blurred.
