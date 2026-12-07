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
- Three looks that are each one file, so they can be developed independently.
- Deterministic output, so a snapshot can be reproduced.

**Non-Goals:**

- A style that changes geometry, adds lights, or textures the model.
- Styles in the plan SVG/PNG drawings, which are not the viewer.
- User-defined styles at runtime, or a settings screen. The registry is a source-level extension point.
- Animated effects.
- New dependencies.

## Decisions

### The style list is a pure module

`lib/view-style.ts` holds the five ids, a label and one-line description for each, `parseStyle`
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
  readonly scene: THREE.Scene; // the building, overlays hidden
  readonly camera: THREE.Camera; // another object after a perspective/orthographic switch
  readonly width: number; // device pixels
  readonly height: number;
  readonly pixelRatio: number;
}
```

`effects/patch.ts` has `chainShaderPatch`, which an effect's `patchMaterial` uses to add to the viewer's
own patch on a material rather than replace it. `effects/index.ts` maps an id to a factory (`createBlueprintEffect`, `createSketchEffect`,
`createTiltshiftEffect`), and `plan` and `ifc` are not effects: they stay in `style.ts`. The
foundation fixes this interface and registry so that the three effects are later developed by
editing only their own file and test. The stubs, a flat tint through a `ShaderPass`, exist to prove
that the whole chain (selector, store, URL, material patching, composer, overlays, resize, dispose)
works before the looks are made good.

_Alternative:_ one big switch in `style.ts` — rejected because three looks edited in parallel would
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
tone mapping), with half-float targets that are multisampled when the canvas is antialiased. The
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

`viewState.style` is set, mirrored into the store, written to `?style=` with `replaceState` (as
`toggleGround` does for `ground=0`; the default style is removed from the URL), and applied on the
view-change queue with the frame held, so a switch lands complete and a second request cannot
interleave, then dissolved in with the same 60 ms crossfade Diff and Transparency use. It does not go
through `applyViewChange`, which also rebuilds the labels, Diff and dressing: a style changes how the
scene is drawn, not what is in it, so those are left as they are. The style is applied to the scene
(materials, background, grid, effect); the model, camera and every other flag are not touched, so a
switch is cheap and keeps the view. Choosing the style in use returns before anything changes.

### The selector is a Blueprint.js `HTMLSelect`

A `Style` nav group, with a short label and one `HTMLSelect` (id `style`) of five options, beside the
other nav groups. A select, not a segmented control, because five options with labels and a longer
tooltip fit a single row and will take more later without reflow. Its options come from
`view-style.ts`.

### Determinism

An effect is a pure function of the render target's contents, the camera, the size and the screen
position: no `performance.now`, `Math.random` or frame counter. Noise (the sketch's wobble and
grain) is a hash of the screen position or world position. Snapshots are therefore reproducible, and
a test can render twice and compare bytes.

## Risks / Trade-offs

- **A material keeps the old look after a switch.** `onBeforeCompile` is silent until recompile. →
  the distinct cache keys and `needsUpdate`, and a test that plan to ifc to plan restores the
  original patches, so a stale program is a test failure rather than a visual surprise.
- **Materials created after the switch miss the patch.** Fragments creates xray copies and stair
  materials late. → the material hook patches by the style current at creation, and Transparency and
  stairs are in the switch tests.
- **Sprites distorted or hidden by an effect.** → the two-stage render; a test compares a label's
  pixels with and without an effect.
- **Resize and pixel ratio.** A composer's targets are sized once. → the renderer subclass resizes
  the composer with the canvas and takes the pixel ratio from the renderer; a test resizes the
  container with an effect on and checks the frame fills it.
- **Snapshot determinism.** `preserveDrawingBuffer` and antialiasing interact with a composer
  (multisampling is off in the composer unless asked for). → effects are pure of time; a post style
  keeps the snapshots' own `antialias` option; `plan` and `ifc` never enter the composer, so their
  PNGs are unchanged.
- **Software WebGL cost.** Headless Chromium renders with SwiftShader, and a composer adds full-screen
  passes (the sketch and blueprint ones sample the depth/normal buffers). → effects use few passes,
  prefer one multi-tap pass to several, and the effect tests render small viewports; the
  post-processed styles are not used by existing tests.
- **Tone mapping and colour space.** A composer renders in linear and needs `OutputPass` to match the
  direct path. → the stubs prove the chain; the effects' colour tests are in each effect's test.
- **Static `?style=` links and tests that pin a style.** Existing tests keep passing `?style=plan` or
  `?style=ifc`; the parser still accepts both. A bad value used to behave as the default and still
  does.

## Open Questions

- Whether the **Style** selector belongs with **Camera**, or as its own group. The proposal puts it
  in its own group; moving it is a styling change only.
- Whether `blueprint` should hide the ground, which has its own colour. The effect decides, using
  its `background` and `grid` hooks; revisit when the look is made.
- Whether a post-processed style should be allowed in `npm run render`'s default snapshot set. It is
  not: the snapshots stay `ifc`, and a snapshot of another style is requested with `?style=`.
